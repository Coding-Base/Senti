import logging
import uuid
from datetime import timedelta, timezone as dt_timezone
from celery import shared_task
from django.conf import settings
from django.db.models import Q
from django.utils import timezone
from apps.influencers.models import Influencer
from apps.campaigns.models import TrackedPost
from apps.influencers.services.profile_fetcher import ProfileFetcher
from apps.campaigns.services.polling_scheduler import update_post_polling_schedule
from apps.integrations.apify.client import ApifyClient
from apps.integrations.socialdata.client import SocialDataClient
from apps.integrations.router import IntegrationRouter

logger = logging.getLogger(__name__)

_RELEASE_LOCK_LUA = """
if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("del", KEYS[1])
else
    return 0
end
"""


_LOCK_REDIS_CLIENTS: dict[str, object] = {}


def _get_lock_redis_client():
    """Return a cached short-timeout Redis client for distributed task locks, or None if unavailable."""
    try:
        import redis
        url = getattr(settings, 'REDIS_URL', None) or getattr(settings, 'CELERY_BROKER_URL', None)
        if not url:
            return None
        client = _LOCK_REDIS_CLIENTS.get(url)
        if client is None:
            client = redis.Redis.from_url(url, socket_connect_timeout=0.5, socket_timeout=0.5)
            _LOCK_REDIS_CLIENTS[url] = client
        return client
    except Exception:
        return None


def _acquire_redis_lock(key: str, ttl_seconds: int = 300):
    """
    Attempt to acquire a Redis distributed lock via SET NX EX.
    Returns:
      - (True, token) if lock acquired
      - (True, None) if Redis is unavailable (fail-open so polling/tests still run)
      - (False, None) if lock is already held by another worker
    """
    client = _get_lock_redis_client()
    if client is None:
        return True, None
    token = uuid.uuid4().hex
    try:
        acquired = client.set(key, token, nx=True, ex=ttl_seconds)
        if acquired:
            return True, token
        return False, None
    except Exception:
        return True, None


def _release_redis_lock(key: str, token):
    """Release a Redis distributed lock only if we still own `token`."""
    if not token:
        return
    client = _get_lock_redis_client()
    if client is None:
        return
    try:
        client.eval(_RELEASE_LOCK_LUA, 1, key, token)
    except Exception:
        pass


def _is_redis_lock_held(key: str) -> bool:
    """Return True if a Redis lock key currently exists; fail-open (False) on Redis errors."""
    client = _get_lock_redis_client()
    if client is None:
        return False
    try:
        return bool(client.exists(key))
    except Exception:
        return False


def _safe_int(val):
    """Coerce an API metric value to a non-negative integer, returning 0 on invalid/missing input."""
    if val is None or isinstance(val, bool):
        return 0
    try:
        return max(0, int(val))
    except (ValueError, TypeError, OverflowError):
        return 0


def _parse_pub_date(pub_date_str):
    """Parse a Unix timestamp or ISO/RFC2822 date string into a timezone-aware datetime."""
    if not pub_date_str:
        return None
    try:
        from datetime import datetime, timezone as dt_tz
        from dateutil import parser as date_parser
        from django.utils import timezone as dj_tz
        if isinstance(pub_date_str, (int, float)):
            return datetime.fromtimestamp(pub_date_str, tz=dt_tz.utc)
        dt = date_parser.parse(str(pub_date_str))
        if dt is not None and dj_tz.is_naive(dt):
            dt = dj_tz.make_aware(dt, dt_tz.utc)
        return dt
    except Exception:
        return None


def extract_published_at_from_raw(raw, platform):
    """Best-effort extraction of original post publish date from a SociaVault raw_api_response."""
    if not isinstance(raw, dict):
        return None
    if platform == 'IG':
        extracted = _extract_ig_post_metrics(raw)
        return _parse_pub_date(extracted.get('pub_date_str')) if extracted else None
    if platform == 'TT':
        cur = raw.get('data') if isinstance(raw.get('data'), dict) else raw
        aweme = cur.get('aweme_detail') if isinstance(cur, dict) else None
        pub_date_str = None
        if isinstance(aweme, dict):
            pub_date_str = aweme.get('create_time') or aweme.get('createTime')
        if not pub_date_str and isinstance(cur, dict):
            pub_date_str = cur.get('createTimeISO') or cur.get('createTime') or cur.get('created_at')
        return _parse_pub_date(pub_date_str)
    if platform == 'X':
        cur = raw.get('data') if isinstance(raw.get('data'), dict) else raw
        if isinstance(cur, dict) and isinstance(cur.get('tweet_results'), dict):
            res = cur['tweet_results'].get('result')
            if isinstance(res, dict):
                cur = res
        legacy = cur.get('legacy') if isinstance(cur, dict) and isinstance(cur.get('legacy'), dict) else cur
        pub_date_str = None
        if isinstance(legacy, dict):
            pub_date_str = legacy.get('created_at')
        if not pub_date_str and isinstance(cur, dict):
            pub_date_str = cur.get('tweet_created_at') or cur.get('created_at')
        return _parse_pub_date(pub_date_str)
    return None


def _extract_ig_post_metrics(data):
    """Extract normalized likes, comments, shares, saves, views, and publish timestamp from SociaVault IG payload."""
    cur = data
    if isinstance(cur, dict) and isinstance(cur.get('data'), dict):
        cur = cur['data']
    if isinstance(cur, dict) and isinstance(cur.get('data'), dict):
        cur = cur['data']

    media = None
    if isinstance(cur, dict):
        for key in ('xdt_shortcode_media', 'shortcode_media', 'media'):
            candidate = cur.get(key)
            if isinstance(candidate, dict):
                media = candidate
                break
        if media is None and isinstance(cur.get('items'), list) and cur['items']:
            if isinstance(cur['items'][0], dict):
                media = cur['items'][0]
        if media is None:
            media = cur
    elif isinstance(cur, list) and cur and isinstance(cur[0], dict):
        media = cur[0]

    if not isinstance(media, dict):
        return None
    if media.get('error') and not any(
        k in media for k in ('edge_media_preview_like', 'edge_liked_by', 'like_count', 'likes', 'video_play_count', 'ig_play_count')
    ):
        return None

    edge_likes = media.get('edge_media_preview_like') or media.get('edge_liked_by')
    if isinstance(edge_likes, dict) and 'count' in edge_likes:
        likes = _safe_int(edge_likes.get('count'))
    else:
        likes = _safe_int(media.get('like_count') or media.get('likes') or media.get('likesCount'))

    edge_comments = media.get('edge_media_to_parent_comment') or media.get('edge_media_to_comment')
    if isinstance(edge_comments, dict) and 'count' in edge_comments:
        comments_count = _safe_int(edge_comments.get('count'))
    else:
        comments_count = _safe_int(media.get('comment_count') or media.get('comments') or media.get('commentsCount'))

    shares = _safe_int(
        media.get('reshare_count')
        or media.get('share_count')
        or media.get('shares')
        or media.get('sharesCount')
    )
    saves = _safe_int(
        media.get('saved_count')
        or media.get('save_count')
        or media.get('saves')
        or media.get('savesCount')
    )

    views = _safe_int(
        media.get('video_play_count')
        or media.get('video_view_count')
        or media.get('ig_play_count')
        or media.get('fb_play_count')
        or media.get('play_count')
        or media.get('views')
        or media.get('view_count')
        or media.get('viewsCount')
    )
    # Instagram photo/carousel posts omit play counts; mirror ProfileFetcher's reach estimate
    if views == 0 and (likes + comments_count) > 0:
        views = int((likes + comments_count) * 5)

    pub_date_str = (
        media.get('taken_at_timestamp')
        or media.get('taken_at')
        or media.get('timestamp')
        or media.get('created_at')
    )
    return {
        'likes': likes,
        'comments_count': comments_count,
        'shares': shares,
        'saves': saves,
        'views': views,
        'pub_date_str': pub_date_str,
    }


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


@shared_task(queue='fetch', acks_late=True, soft_time_limit=120, time_limit=180)
def fetch_tracked_post_metrics_task(tracked_post_id, charge_credits: bool = True, acting_user_id=None):
    """
    Fetches the latest metrics (likes, views, comments, shares) for a tracked post.
    Then triggers comments sentiment analysis and updates scheduling.
    """
    post_lock_key = f"lock:fetch_tracked_post:{tracked_post_id}"
    acquired, lock_token = _acquire_redis_lock(post_lock_key, ttl_seconds=300)
    if not acquired:
        logger.info("Skipping overlapping fetch_tracked_post_metrics_task for post %s (lock held).", tracked_post_id)
        return False

    try:
        return _run_fetch_tracked_post_metrics(
            tracked_post_id,
            charge_credits=charge_credits,
            acting_user_id=acting_user_id,
        )
    finally:
        _release_redis_lock(post_lock_key, lock_token)


def _run_fetch_tracked_post_metrics(tracked_post_id, charge_credits: bool = True, acting_user_id=None):
    try:
        post = TrackedPost.objects.select_related(
            'campaign_inf', 'campaign_inf__campaign', 'campaign_inf__campaign__workspace',
            'campaign_inf__campaign__workspace__owner', 'campaign_inf__influencer'
        ).get(pk=tracked_post_id)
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
            post.next_poll_at = None
        else:
            post.next_poll_at = now + timedelta(minutes=15 * post.consecutive_fetch_failures)
        post.save()
        return False

    platform = parsed['platform']
    
    from apps.integrations.sociavault.client import sociavault_client
    from apps.influencers.models import ApiCostLog, FetchJob

    campaign = post.campaign_inf.campaign if post.campaign_inf else None
    workspace = campaign.workspace if campaign else None

    from apps.billing.models import CreditLedger
    from apps.billing.services import wallet
    from apps.billing.services.enforcement import (
        CREDITS_PER_POST_COMMENTS_POLL,
        CREDITS_PER_POST_METRICS_POLL,
        check_and_deduct_for_workspace,
        deduct_for_workspace_tracked,
        make_ledger_ref,
        pause_post_for_insufficient_credits,
        refund_workspace_deduction,
    )

    prev_comments_count = post.comments_count or 0
    had_successful_fetch = post.last_successful_fetch_at is not None

    acting_user = None
    if acting_user_id is not None:
        from django.contrib.auth import get_user_model
        acting_user = get_user_model().objects.filter(pk=acting_user_id).first()

    poll_ref = make_ledger_ref('post_poll', post.id)
    credited_deducted = False
    deduction_receipt = None
    if charge_credits:
        ok, _avail, deduction_receipt = deduct_for_workspace_tracked(
            workspace=workspace,
            required_credits=CREDITS_PER_POST_METRICS_POLL,
            entry_type=CreditLedger.EntryType.CAMPAIGN_POLL,
            description=f"Scheduled metrics poll for tracked post #{post.id}",
            reference=poll_ref,
            acting_user=acting_user,
            use_personal_credits=acting_user is not None,
        )
        if not ok:
            logger.warning("Pausing tracked post %s due to zero credits or missing billing owner.", post.id)
            pause_post_for_insufficient_credits(post)
            return False
        credited_deducted = True

    cost_kwargs = {
        'campaign': campaign,
        'workspace': workspace,
        'pipeline_stage': ApiCostLog.PipelineStages.MONITORING,
        'cost_category': ApiCostLog.CostCategories.SOCIAVAULT_POSTS,
    }

    fetch_job = FetchJob.objects.create(
        entity_type='POST',
        entity_id=post.id,
        provider=FetchJob.Providers.SOCIAVAULT,
        status=FetchJob.Statuses.RUNNING,
        cost_credits=0.0,
    )

    try:
        if platform == 'IG':
            data = sociavault_client.get_instagram_post_info(post.post_url, **cost_kwargs)
            if data:
                post.raw_api_response = data
                extracted = _extract_ig_post_metrics(data)
                if extracted:
                    post.likes = extracted['likes']
                    post.comments_count = extracted['comments_count']
                    post.shares = extracted['shares']
                    post.saves = extracted['saves']
                    post.views = extracted['views']

                    pub_date_str = extracted['pub_date_str']
                    if pub_date_str:
                        try:
                            from dateutil import parser as date_parser
                            if isinstance(pub_date_str, (int, float)):
                                from datetime import datetime, timezone as dt_tz
                                post.published_at = datetime.fromtimestamp(pub_date_str, tz=dt_tz.utc)
                            else:
                                post.published_at = date_parser.parse(str(pub_date_str))
                        except Exception:
                            pass
            else:
                raise Exception("SociaVault Instagram post-info returned no data")
            
        elif platform == 'TT':
            data = sociavault_client.get_tiktok_video_info(post.post_url, **cost_kwargs)
            if data:
                post.raw_api_response = data
                cur = data
                if isinstance(cur, dict) and 'data' in cur and isinstance(cur['data'], dict):
                    cur = cur['data']
                aweme = cur.get('aweme_detail') if isinstance(cur, dict) else None
                stats = {}
                if isinstance(aweme, dict) and 'statistics' in aweme:
                    stats = aweme['statistics']
                elif isinstance(cur, dict) and 'statistics' in cur:
                    stats = cur['statistics']
                elif isinstance(cur, dict):
                    stats = cur

                post.views = stats.get('play_count') or stats.get('playCount') or stats.get('views') or 0
                post.likes = stats.get('digg_count') or stats.get('diggCount') or stats.get('likes') or 0
                post.comments_count = stats.get('comment_count') or stats.get('commentCount') or stats.get('comments') or 0
                post.shares = stats.get('share_count') or stats.get('shareCount') or stats.get('shares') or 0
                post.saves = stats.get('collect_count') or stats.get('collectCount') or stats.get('saves') or 0

                pub_date_str = None
                if isinstance(aweme, dict):
                    pub_date_str = aweme.get('create_time') or aweme.get('createTime')
                if not pub_date_str and isinstance(cur, dict):
                    pub_date_str = cur.get('createTimeISO') or cur.get('createTime') or cur.get('created_at')

                if pub_date_str:
                    try:
                        from dateutil import parser as date_parser
                        if isinstance(pub_date_str, (int, float)):
                            from datetime import datetime, timezone as dt_tz
                            post.published_at = datetime.fromtimestamp(pub_date_str, tz=dt_tz.utc)
                        else:
                            post.published_at = date_parser.parse(str(pub_date_str))
                    except Exception:
                        pass
            else:
                raise Exception("SociaVault TikTok video-info returned no data")

        elif platform == 'X':
            tweet = sociavault_client.get_twitter_tweet(post.post_url, **cost_kwargs)
            if not tweet:
                raise Exception(f"SociaVault returned no tweet payload for URL {post.post_url}")
            else:
                post.raw_api_response = tweet
                cur = tweet
                if isinstance(cur, dict) and 'data' in cur and isinstance(cur['data'], dict):
                    cur = cur['data']
                legacy = cur.get('legacy') if isinstance(cur, dict) else None
                if not legacy and isinstance(cur, dict):
                    legacy = cur

                views_obj = cur.get('views') if isinstance(cur, dict) else None
                if isinstance(views_obj, dict):
                    try:
                        post.views = int(views_obj.get('count', 0) or 0)
                    except (ValueError, TypeError):
                        post.views = 0
                elif isinstance(views_obj, (int, float)):
                    post.views = int(views_obj)
                elif 'views_count' in cur:
                    try:
                        post.views = int(cur.get('views_count', 0) or 0)
                    except (ValueError, TypeError):
                        post.views = 0
                else:
                    post.views = tweet.get('views_count') or tweet.get('views') or 0

                post.likes = legacy.get('favorite_count') or legacy.get('likes') or legacy.get('like_count') or 0
                post.comments_count = legacy.get('reply_count') or legacy.get('replies') or legacy.get('replyCount') or 0
                post.shares = legacy.get('retweet_count') or legacy.get('retweets') or legacy.get('retweetCount') or 0
                post.retweets = post.shares
                post.saves = legacy.get('bookmark_count') or legacy.get('bookmarks') or legacy.get('bookmarkCount') or 0

                pub_date_str = legacy.get('created_at') or cur.get('tweet_created_at') or cur.get('created_at')
                if pub_date_str:
                    try:
                        from dateutil import parser as date_parser
                        post.published_at = date_parser.parse(str(pub_date_str))
                    except Exception:
                        pass

        if post.published_at is not None and timezone.is_naive(post.published_at):
            post.published_at = timezone.make_aware(post.published_at, dt_timezone.utc)

        success_now = timezone.now()
        post.last_fetched_at = success_now
        post.last_successful_fetch_at = success_now
        post.last_fetch_error = None
        post.consecutive_fetch_failures = 0
        if post.status == TrackedPost.Statuses.ERROR:
            post.status = TrackedPost.Statuses.MONITORING
        post.save()

        total_poll_credits = CREDITS_PER_POST_METRICS_POLL if credited_deducted else 0
        new_comments_count = post.comments_count or 0
        should_fetch_comments = new_comments_count > 0 and (
            not had_successful_fetch or new_comments_count != prev_comments_count
        )

        if should_fetch_comments:
            comments_ok = True
            comment_receipt = None
            if charge_credits:
                comments_ok, _avail, comment_receipt = deduct_for_workspace_tracked(
                    workspace=workspace,
                    required_credits=CREDITS_PER_POST_COMMENTS_POLL,
                    entry_type=CreditLedger.EntryType.CAMPAIGN_POLL,
                    description=f"Comment sentiment poll for tracked post #{post.id}",
                    reference=f"{poll_ref}_comments",
                    acting_user=acting_user,
                    use_personal_credits=acting_user is not None,
                )
                if comments_ok:
                    total_poll_credits += CREDITS_PER_POST_COMMENTS_POLL
                else:
                    logger.warning(
                        "Skipping comment fetch for tracked post %s due to insufficient credits.",
                        post.id,
                    )
            if comments_ok:
                try:
                    from tasks.sentiment_tasks import analyze_post_comments_task
                    analyze_post_comments_task.delay(post.id)
                except Exception as comment_err:
                    logger.warning("Failed to enqueue comment analysis for post %s: %s", post.id, comment_err)
                    if comment_receipt:
                        try:
                            refund_workspace_deduction(
                                comment_receipt,
                                description=f"Refund failed comment dispatch for tracked post #{post.id}",
                                reference=f"refund_{poll_ref}_comments",
                            )
                            total_poll_credits = max(0, total_poll_credits - CREDITS_PER_POST_COMMENTS_POLL)
                        except Exception as refund_err:
                            logger.warning("Failed to refund comment credit for post %s: %s", post.id, refund_err)

        fetch_job.status = FetchJob.Statuses.DONE
        fetch_job.cost_credits = float(total_poll_credits)
        fetch_job.completed_at = success_now
        fetch_job.save(update_fields=['status', 'cost_credits', 'completed_at'])

        # Decay polling schedule
        update_post_polling_schedule(post)
        return True

    except Exception as e:
        err_msg = str(e)
        logger.error(f"Error fetching post metrics for {post.post_url}: {err_msg}")
        try:
            from apps.admin_panel.utils.diagnostics import format_error_summary
            formatted_err = format_error_summary(err_msg, provider='SOCIAVAULT', entity_type='POST')
        except Exception:
            formatted_err = err_msg
        post.last_fetch_error = formatted_err
        post.consecutive_fetch_failures += 1
        if post.consecutive_fetch_failures >= 5:
            post.status = TrackedPost.Statuses.ERROR
            post.next_poll_at = None
        else:
            # Schedule backoff retry so transient failures (including initial capture) are never orphaned
            post.next_poll_at = timezone.now() + timedelta(minutes=15 * post.consecutive_fetch_failures)
        post.save()

        if 'fetch_job' in locals():
            fetch_job.status = FetchJob.Statuses.FAIL
            fetch_job.error_message = formatted_err
            fetch_job.completed_at = timezone.now()
            fetch_job.save(update_fields=['status', 'error_message', 'completed_at'])

        if credited_deducted and deduction_receipt:
            try:
                refund_workspace_deduction(
                    deduction_receipt,
                    description=f"Refund failed poll for tracked post #{post.id}",
                    reference=f"refund_{poll_ref}",
                )
            except Exception as refund_err:
                logger.warning("Failed to refund credit for post %s: %s", post.id, refund_err)
        return False


@shared_task(queue='fetch', acks_late=True, soft_time_limit=240, time_limit=300)
def poll_active_posts_scheduled():
    """
    Scheduled cron task (runs every 15 minutes via Celery Beat).
    Finds all active monitored posts due for polling (plus any orphaned MONITORING posts
    missing next_poll_at), enforces campaign lifecycle and per-owner credit budgets,
    and dispatches fetch_tracked_post_metrics_task without overlapping runs.
    """
    sched_lock_key = "lock:poll_active_posts_scheduled"
    acquired, lock_token = _acquire_redis_lock(sched_lock_key, ttl_seconds=300)
    if not acquired:
        logger.info("Skipping poll_active_posts_scheduled: previous run still holds lock.")
        return 0

    try:
        from apps.campaigns.models import Campaign
        from apps.campaigns.services.lifecycle import complete_expired_campaigns
        complete_expired_campaigns()

        now = timezone.now()
        today = timezone.localdate()
        orphan_cutoff = now - timedelta(minutes=5)
        active_posts = (
            TrackedPost.objects.filter(
                status=TrackedPost.Statuses.MONITORING,
            )
            .filter(
                Q(next_poll_at__lte=now)
                | Q(next_poll_at__isnull=True, created_at__lte=orphan_cutoff)
            )
            .select_related('campaign_inf__campaign__workspace__owner')
            .order_by('next_poll_at', 'id')
        )

        from apps.billing.services import wallet
        from apps.billing.services.enforcement import (
            CREDITS_PER_POST_METRICS_POLL,
            pause_post_for_insufficient_credits,
        )

        owner_remaining_credits = {}
        dispatched = 0
        lease_until = now + timedelta(minutes=15)

        for post in active_posts:
            campaign = post.campaign_inf.campaign if post.campaign_inf else None
            if (
                campaign is None
                or campaign.status != Campaign.Statuses.ACTIVE
                or (campaign.end_date and campaign.end_date < today)
            ):
                post.status = TrackedPost.Statuses.PAUSED
                post.next_poll_at = None
                post.save(update_fields=['status', 'next_poll_at'])
                continue

            workspace = campaign.workspace if campaign else None
            owner = workspace.owner if workspace else None
            if owner is None:
                pause_post_for_insufficient_credits(post)
                continue

            if owner.id not in owner_remaining_credits:
                owner_remaining_credits[owner.id] = wallet.get_balance(owner)

            if owner_remaining_credits[owner.id] < CREDITS_PER_POST_METRICS_POLL:
                pause_post_for_insufficient_credits(post)
                continue

            if _is_redis_lock_held(f"lock:fetch_tracked_post:{post.id}"):
                logger.info("Skipping post %s: fetch task already in flight.", post.id)
                continue

            # Atomically lease next_poll_at ahead of dispatch (compare-and-swap) so an overlapping
            # or concurrent beat tick cannot re-dispatch this post even if Redis locks fail open.
            leased = TrackedPost.objects.filter(
                pk=post.pk,
                status='MONITORING',
            ).filter(
                Q(next_poll_at__lte=now) | Q(next_poll_at__isnull=True)
            ).update(next_poll_at=lease_until)
            if leased != 1:
                continue

            owner_remaining_credits[owner.id] -= CREDITS_PER_POST_METRICS_POLL
            try:
                fetch_tracked_post_metrics_task.delay(post.id)
                dispatched += 1
            except Exception as dispatch_err:
                logger.error("Failed to enqueue fetch_tracked_post_metrics_task for post %s: %s", post.id, dispatch_err)
                # Restore credit budget and release lease so the next beat tick retries
                owner_remaining_credits[owner.id] += CREDITS_PER_POST_METRICS_POLL
                TrackedPost.objects.filter(pk=post.pk, next_poll_at=lease_until).update(next_poll_at=now)

        logger.info(f"Scheduled polling dispatched {dispatched} post(s).")
        return dispatched
    finally:
        _release_redis_lock(sched_lock_key, lock_token)
