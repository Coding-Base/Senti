from datetime import datetime, timedelta
from django.utils import timezone

POLLING_TIERS = {
    'T1': {'max_age_hours': 24, 'interval': timedelta(hours=2)},
    'T2': {'max_age_hours': 72, 'interval': timedelta(hours=6)},
    'T3': {'max_age_hours': 168, 'interval': timedelta(hours=24)},
    'T4': {'max_age_hours': None, 'interval': None},  # Archived — no polling
}


def get_polling_tier(post_created_at: datetime) -> str:
    age_hours = (timezone.now() - post_created_at).total_seconds() / 3600
    if age_hours <= 24:
        return 'T1'
    elif age_hours <= 72:
        return 'T2'
    elif age_hours <= 168:
        return 'T3'
    return 'T4'


def update_post_polling_schedule(tracked_post):
    """
    Updates the polling tier and sets the next poll timestamp for a tracked post
    based on the post creation date.
    """
    tier = get_polling_tier(tracked_post.published_at or tracked_post.created_at)
    tracked_post.polling_tier = tier
    
    tier_config = POLLING_TIERS[tier]
    interval = tier_config['interval']
    
    if interval:
        tracked_post.next_poll_at = timezone.now() + interval
    else:
        tracked_post.next_poll_at = None
        tracked_post.status = 'ARCHIVED'
        
    tracked_post.save()
    return tracked_post
