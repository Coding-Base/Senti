from datetime import datetime, timedelta
from django.utils import timezone


def get_workspace_polling_tiers(workspace):
    t1_max = getattr(workspace, 't1_max_age_hours', 24)
    t1_int = getattr(workspace, 't1_interval_hours', 2)
    t2_max = getattr(workspace, 't2_max_age_hours', 72)
    t2_int = getattr(workspace, 't2_interval_hours', 6)
    t3_max = getattr(workspace, 't3_max_age_hours', 168)
    t3_int = getattr(workspace, 't3_interval_hours', 24)
    
    return {
        'T1': {'max_age_hours': t1_max, 'interval': timedelta(hours=t1_int)},
        'T2': {'max_age_hours': t2_max, 'interval': timedelta(hours=t2_int)},
        'T3': {'max_age_hours': t3_max, 'interval': timedelta(hours=t3_int)},
        'T4': {'max_age_hours': None, 'interval': None},
    }


def get_polling_tier_for_post(post_created_at: datetime, workspace, campaign=None) -> str:
    age_hours = (timezone.now() - post_created_at).total_seconds() / 3600
    t1_max = getattr(workspace, 't1_max_age_hours', 24)
    t2_max = getattr(workspace, 't2_max_age_hours', 72)
    t3_max = getattr(workspace, 't3_max_age_hours', 168)
    
    if age_hours <= t1_max:
        return 'T1'
    elif age_hours <= t2_max:
        return 'T2'
    elif age_hours <= t3_max:
        return 'T3'
    
    # If the deliverable belongs to an ACTIVE campaign, keep it in T3 so it continues to poll
    if campaign and getattr(campaign, 'status', None) == 'ACTIVE':
        return 'T3'
        
    return 'T4'


def update_post_polling_schedule(tracked_post):
    """
    Updates the polling tier and sets the next poll timestamp for a tracked post
    based on the post creation date and workspace-specific settings.
    For active campaigns, active monitored deliverables are preserved in monitoring (T1, T2, or T3).
    """
    try:
        campaign = tracked_post.campaign_inf.campaign
        workspace = campaign.workspace
    except Exception:
        campaign = None
        workspace = None

    # If post was explicitly paused, do not alter its status or schedule
    if tracked_post.status == 'PAUSED':
        tracked_post.next_poll_at = None
        tracked_post.save(update_fields=['next_poll_at'])
        return tracked_post

    # Base deliverable decay on when it was captured into the campaign (created_at)
    ref_time = tracked_post.created_at or tracked_post.published_at or timezone.now()
    tier = get_polling_tier_for_post(ref_time, workspace, campaign=campaign)
    
    config = get_workspace_polling_tiers(workspace)
    tier_config = config.get(tier, {})
    interval = tier_config.get('interval')
    
    # If campaign is active, ensure post is retained in MONITORING at least at T3 interval
    if campaign and getattr(campaign, 'status', None) == 'ACTIVE':
        if not interval or tier == 'T4':
            tier = 'T3'
            interval = config['T3']['interval']

    tracked_post.polling_tier = tier
    
    if interval:
        tracked_post.next_poll_at = timezone.now() + interval
        tracked_post.status = 'MONITORING'
    else:
        tracked_post.next_poll_at = None
        tracked_post.status = 'ARCHIVED'
        
    tracked_post.save(update_fields=['polling_tier', 'next_poll_at', 'status'])
    return tracked_post


def recalculate_workspace_polling_schedules(workspace):
    """
    Recalculates polling tiers and next_poll_at for all non-paused deliverables
    belonging to active campaigns in the given workspace.
    """
    from apps.campaigns.models import TrackedPost
    posts = TrackedPost.objects.filter(
        campaign_inf__campaign__workspace=workspace,
        campaign_inf__campaign__status='ACTIVE'
    ).exclude(status='PAUSED')
    
    for p in posts:
        update_post_polling_schedule(p)


