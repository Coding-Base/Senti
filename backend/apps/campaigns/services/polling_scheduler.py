from datetime import datetime, timedelta, timezone as dt_timezone
from django.db.utils import OperationalError, ProgrammingError
from django.utils import timezone


def get_platform_polling_defaults():
    """
    Lazy-load the PlatformPollingDefaults singleton from DB.
    Falls back to safe defaults if DB/migrations are not yet ready.
    """
    try:
        from apps.admin_panel.models import PlatformPollingDefaults
        return PlatformPollingDefaults.get()
    except (OperationalError, ProgrammingError):
        class _FallbackDefaults:
            active_campaign_poll_interval_hours = 2
            t1_max_age_hours = 24
            t1_interval_hours = 2
            t2_max_age_hours = 72
            t2_interval_hours = 6
            t3_max_age_hours = 168
            t3_interval_hours = 24
        return _FallbackDefaults()


def get_workspace_polling_tiers(workspace=None, defaults=None):
    if defaults is None:
        defaults = get_platform_polling_defaults()
    t1_max = defaults.t1_max_age_hours
    t1_int = defaults.t1_interval_hours
    t2_max = defaults.t2_max_age_hours
    t2_int = defaults.t2_interval_hours
    t3_max = defaults.t3_max_age_hours
    t3_int = defaults.t3_interval_hours

    return {
        'T1': {'max_age_hours': t1_max, 'interval': timedelta(hours=t1_int)},
        'T2': {'max_age_hours': t2_max, 'interval': timedelta(hours=t2_int)},
        'T3': {'max_age_hours': t3_max, 'interval': timedelta(hours=t3_int)},
        'T4': {'max_age_hours': None, 'interval': None},
    }


def get_polling_tier_for_post(post_created_at: datetime, workspace=None, campaign=None, defaults=None) -> str:
    if timezone.is_naive(post_created_at):
        post_created_at = timezone.make_aware(post_created_at, dt_timezone.utc)
    age_hours = (timezone.now() - post_created_at).total_seconds() / 3600
    if defaults is None:
        defaults = get_platform_polling_defaults()
    t1_max = defaults.t1_max_age_hours
    t2_max = defaults.t2_max_age_hours
    t3_max = defaults.t3_max_age_hours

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


def _compute_post_schedule(tracked_post, defaults, now, preserve_due=False):
    """
    Compute (polling_tier, next_poll_at, status) for a tracked post without saving.
    Returns None if the post is PAUSED or ERROR and must not be altered.
    """
    if tracked_post.status in ('PAUSED', 'ERROR'):
        return None

    try:
        campaign = tracked_post.campaign_inf.campaign
        workspace = campaign.workspace
    except Exception:
        campaign = None
        workspace = None

    ref_time = tracked_post.created_at or tracked_post.published_at or now
    tier = get_polling_tier_for_post(ref_time, workspace, campaign=campaign, defaults=defaults)

    config = get_workspace_polling_tiers(workspace, defaults=defaults)
    tier_config = config.get(tier, {})
    interval = tier_config.get('interval')

    # Active campaigns poll at the admin-configured active_campaign_poll_interval_hours (default 2h)
    if campaign and getattr(campaign, 'status', None) == 'ACTIVE':
        interval = timedelta(hours=defaults.active_campaign_poll_interval_hours)

    if interval:
        if preserve_due and tracked_post.next_poll_at is not None and tracked_post.next_poll_at <= now:
            next_poll = tracked_post.next_poll_at
        elif preserve_due and tracked_post.last_fetched_at is not None:
            candidate = tracked_post.last_fetched_at + interval
            next_poll = candidate if candidate > now else now
        else:
            next_poll = now + interval
        return tier, next_poll, 'MONITORING'

    return tier, None, 'ARCHIVED'


def update_post_polling_schedule(tracked_post, defaults=None):
    """
    Updates the polling tier and sets the next poll timestamp for a tracked post
    based on the post creation date and platform-wide polling defaults.
    """
    if tracked_post.status == 'PAUSED':
        tracked_post.next_poll_at = None
        tracked_post.save(update_fields=['next_poll_at'])
        return tracked_post

    if tracked_post.status == 'ERROR':
        return tracked_post

    if defaults is None:
        defaults = get_platform_polling_defaults()

    now = timezone.now()
    computed = _compute_post_schedule(tracked_post, defaults, now, preserve_due=False)
    if computed is None:
        return tracked_post

    tier, next_poll, new_status = computed
    tracked_post.polling_tier = tier
    tracked_post.next_poll_at = next_poll
    tracked_post.status = new_status
    tracked_post.save(update_fields=['polling_tier', 'next_poll_at', 'status'])
    return tracked_post


def recalculate_workspace_polling_schedules(workspace, defaults=None):
    """
    Recalculates polling tiers and next_poll_at for all non-paused/non-error deliverables
    belonging to active campaigns in the given workspace using bulk_update.
    """
    from apps.campaigns.models import TrackedPost
    if defaults is None:
        defaults = get_platform_polling_defaults()

    now = timezone.now()
    posts = list(
        TrackedPost.objects.filter(
            campaign_inf__campaign__workspace=workspace,
            campaign_inf__campaign__status='ACTIVE',
        )
        .exclude(status__in=['PAUSED', 'ERROR'])
        .select_related('campaign_inf__campaign__workspace')
    )

    to_update = []
    for p in posts:
        computed = _compute_post_schedule(p, defaults, now, preserve_due=True)
        if computed is None:
            continue
        p.polling_tier, p.next_poll_at, p.status = computed
        to_update.append(p)

    if to_update:
        TrackedPost.objects.bulk_update(to_update, ['polling_tier', 'next_poll_at', 'status'])
    return len(to_update)


def recalculate_all_active_polling_schedules(defaults=None):
    """
    Recalculates polling tiers and next_poll_at for all non-paused/non-error deliverables
    belonging to ACTIVE campaigns across all workspaces using bulk_update.
    Called when platform-wide polling defaults are updated by an admin.
    """
    from apps.campaigns.models import TrackedPost
    if defaults is None:
        defaults = get_platform_polling_defaults()

    now = timezone.now()
    posts = list(
        TrackedPost.objects.filter(
            campaign_inf__campaign__status='ACTIVE',
        )
        .exclude(status__in=['PAUSED', 'ERROR'])
        .select_related('campaign_inf__campaign__workspace')
    )

    to_update = []
    for p in posts:
        computed = _compute_post_schedule(p, defaults, now, preserve_due=True)
        if computed is None:
            continue
        p.polling_tier, p.next_poll_at, p.status = computed
        to_update.append(p)

    if to_update:
        TrackedPost.objects.bulk_update(to_update, ['polling_tier', 'next_poll_at', 'status'])
    return len(to_update)


