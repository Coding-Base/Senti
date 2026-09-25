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
        # Trigger initial Centi Score calculation synchronously
        from tasks.scoring_tasks import calculate_centi_score_task
        calculate_centi_score_task(influencer_id)
        
        # Trigger comment scraping tasks for top 15 benchmark posts per platform (up to 45 posts total)
        from apps.influencers.models import OrganicBenchmark
        from tasks.sentiment_tasks import analyze_organic_post_comments_task
        
        for platform in ['IG', 'TT', 'X']:
            benchmarks = OrganicBenchmark.objects.filter(
                influencer_id=influencer_id, platform=platform
            ).order_by('-post_created_at', '-id')[:15]
            for post in benchmarks:
                analyze_organic_post_comments_task.delay(post.id)
                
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
    now = timezone.now()
    post.last_fetch_attempt_at = now
    post.save(update_fields=['last_fetch_attempt_at'])
    
    # Simple regex url parse to find target ids
    parsed = IntegrationRouter.parse_url(post.post_url)
    if not parsed:
        err_msg = f"Unable to parse URL {post.post_url}"
        logger.error(err_msg)
        post.last_fetch_error = err_msg
        post.consecutive_fetch_failures += 1
        if post.consecutive_fetch_failures >= 5:
            post.status = TrackedPost.Statuses.ERROR
        post.save()
        return False

    platform = parsed['platform']
    
    # Check key configuration to load actual or mock responses
    apify = ApifyClient()
    socialdata = SocialDataClient()

    try:
        if platform == 'IG':
            results = apify.run_actor_and_get_dataset(
                "apify/instagram-scraper",
                {"directUrls": [post.post_url]}
            )
            if results:
                data = results[0]
                post.likes = data.get('likesCount', 0)
                post.comments_count = data.get('commentsCount', 0)
                post.views = data.get('videoViewCount', 0) or data.get('videoPlayCount', 0) or 0
                post.raw_api_response = data
                
                pub_date_str = data.get('timestamp') or data.get('datetime')
                if pub_date_str:
                    try:
                        from dateutil import parser as date_parser
                        post.published_at = date_parser.parse(pub_date_str)
                    except Exception:
                        pass
            else:
                raise Exception("Apify Instagram scraper returned no dataset results")
            
        elif platform == 'TT':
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
                
                pub_date_str = data.get('createTimeISO') or data.get('createTime')
                if pub_date_str:
                    try:
                        from dateutil import parser as date_parser
                        post.published_at = date_parser.parse(pub_date_str)
                    except Exception:
                        pass
            else:
                raise Exception("Apify TikTok scraper returned no dataset results")

        elif platform == 'X':
            tweet_id = parsed['id']
            tweet = socialdata.get_tweet(tweet_id)
            if not tweet:
                raise Exception(f"SocialData returned no tweet payload for ID {tweet_id}")
            else:
                post.likes = tweet.get('favorite_count', 0)
                post.comments_count = tweet.get('reply_count', 0)
                post.shares = tweet.get('retweet_count', 0)
                post.views = tweet.get('views_count', 0) or 0
                post.raw_api_response = tweet
                
                pub_date_str = tweet.get('tweet_created_at') or tweet.get('created_at')
                if pub_date_str:
                    try:
                        from dateutil import parser as date_parser
                        post.published_at = date_parser.parse(pub_date_str)
                    except Exception:
                        pass

        success_now = timezone.now()
        post.last_fetched_at = success_now
        post.last_successful_fetch_at = success_now
        post.last_fetch_error = None
        post.consecutive_fetch_failures = 0
        if post.status == TrackedPost.Statuses.ERROR:
            post.status = TrackedPost.Statuses.MONITORING
        post.save()

        # Trigger Sentiment analysis task for this post comments
        from tasks.sentiment_tasks import analyze_post_comments_task
        analyze_post_comments_task.delay(post.id)

        # Decay polling schedule
        update_post_polling_schedule(post)
        return True

    except Exception as e:
        err_msg = str(e)
        logger.error(f"Error fetching post metrics for {post.post_url}: {err_msg}")
        try:
            from apps.admin_panel.utils.diagnostics import format_error_summary
            provider = 'SOCIALDATA' if platform == 'X' else 'APIFY'
            formatted_err = format_error_summary(err_msg, provider=provider, entity_type='POST')
        except Exception:
            formatted_err = err_msg
        post.last_fetch_error = formatted_err
        post.consecutive_fetch_failures += 1
        if post.consecutive_fetch_failures >= 5:
            post.status = TrackedPost.Statuses.ERROR
        post.save()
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
