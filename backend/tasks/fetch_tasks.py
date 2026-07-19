import logging
from celery import shared_task
from django.utils import timezone
from apps.influencers.models import Influencer
from apps.campaigns.models import TrackedPost
from apps.influencers.services.profile_fetcher import ProfileFetcher
from apps.campaigns.services.polling_scheduler import update_post_polling_schedule
from apps.integrations.apify.client import ApifyClient
from apps.integrations.socialdata.client import SocialDataClient
from apps.integrations.router import IntegrationRouter

logger = logging.getLogger(__name__)


@shared_task(queue='fetch')
def fetch_influencer_profile_task(influencer_id):
    """Celery task to fetch influencer profile and build organic benchmarks."""
    fetcher = ProfileFetcher()
    success = fetcher.fetch_and_benchmark_influencer(influencer_id)
    if success:
        # Trigger initial Centi Score calculation
        from tasks.scoring_tasks import calculate_centi_score_task
        calculate_centi_score_task.delay(influencer_id)
    return success


@shared_task(queue='fetch')
def fetch_tracked_post_metrics_task(tracked_post_id):
    """
    Fetches the latest metrics (likes, views, comments, shares) for a tracked post.
    Then triggers comments sentiment analysis and updates scheduling.
    """
    try:
        post = TrackedPost.objects.get(pk=tracked_post_id)
    except TrackedPost.DoesNotExist:
        logger.error(f"TrackedPost {tracked_post_id} not found.")
        return False

    logger.info(f"Ingesting metrics for tracked post: {post.post_url}")
    
    # Simple regex url parse to find target ids
    parsed = IntegrationRouter.parse_url(post.post_url)
    if not parsed:
        logger.error(f"Unable to parse URL {post.post_url}")
        return False

    platform = parsed['platform']
    
    # Check key configuration to load actual or mock responses
    apify = ApifyClient()
    socialdata = SocialDataClient()

    try:
        if platform == 'IG':
            # Run Apify instagram post details
            # For simplicity, we trigger the post scraper actor with post URL
            results = apify.run_actor_and_get_dataset(
                "apify/instagram-post-scraper",
                {"directUrls": [post.post_url]}
            )
            if results:
                data = results[0]
                post.likes = data.get('likesCount', 0)
                post.comments_count = data.get('commentsCount', 0)
                post.views = data.get('videoViewCount', 0) or 0
                post.raw_api_response = data
            
        elif platform == 'TT':
            # Run Apify tiktok post details
            results = apify.run_actor_and_get_dataset(
                "apify/tiktok-url-scraper",
                {"postURLs": [post.post_url]}
            )
            if results:
                data = results[0]
                post.likes = data.get('diggCount', 0)
                post.comments_count = data.get('commentCount', 0)
                post.views = data.get('playCount', 0)
                post.shares = data.get('shareCount', 0)
                post.raw_api_response = data

        elif platform == 'X':
            # Get Tweet Details from SocialData
            tweet_id = parsed['id']
            tweets = socialdata.get_tweets_by_username(post.campaign_inf.influencer.x_handle, limit=1)
            if not tweets:
                logger.warning(f"No tweets returned for {post.campaign_inf.influencer.x_handle}")
            else:
                tweet = tweets[0]
                post.likes = tweet.get('favorite_count', 0)
                post.comments_count = tweet.get('reply_count', 0)
                post.shares = tweet.get('retweet_count', 0)
                post.raw_api_response = tweet

        post.last_fetched_at = timezone.now()
        post.save()

        # Trigger Sentiment analysis task for this post comments
        from tasks.sentiment_tasks import analyze_post_comments_task
        analyze_post_comments_task.delay(post.id)

        # Decay polling schedule
        update_post_polling_schedule(post)
        return True

    except Exception as e:
        logger.error(f"Error fetching post metrics: {str(e)}")
        return False


@shared_task(queue='scheduled')
def poll_active_posts_scheduled():
    """
    Scheduled cron task (runs every 1-2 hours via Celery Beat).
    Finds all active monitored posts due for polling.
    """
    now = timezone.now()
    active_posts = TrackedPost.objects.filter(
        status=TrackedPost.Statuses.MONITORING,
        next_poll_at__lte=now
    )
    logger.info(f"Scheduled polling found {active_posts.count()} post(s) to fetch.")
    for post in active_posts:
        fetch_tracked_post_metrics_task.delay(post.id)
    return active_posts.count()
