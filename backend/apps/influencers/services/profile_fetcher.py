import logging
import re
from datetime import datetime, timezone as dt_timezone
from django.utils import timezone
from dateutil import parser as date_parser

from apps.influencers.models import (
    GlobalInfluencer,
    Influencer,
    PlatformMetrics,
    OrganicBenchmark,
    FetchJob,
    ApiCostLog,
)
from apps.influencers.services.avatar_storage import is_stored_avatar_ref, persist_global_avatar
from apps.integrations.sociavault.client import sociavault_client
from apps.scoring.services.calculator import SentiScoreCalculator
from apps.sentiment.services.llm_service import LLMService

logger = logging.getLogger(__name__)


def _safe_int(val, default=0):
    """Safely coerces any value (int, float, string with commas/whitespace) to integer."""
    if val is None or val == '':
        return default
    try:
        if isinstance(val, (int, float)):
            return int(val)
        if isinstance(val, str):
            cleaned = val.replace(',', '').strip()
            return int(float(cleaned))
    except (ValueError, TypeError):
        pass
    return default


_UNSAFE_DISPLAY_NAME_RE = re.compile(r'[\x00-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2066-\u2069]')


def _normalize_display_name(raw_name):
    """Returns a cleaned, control-char-free, length-bounded display name or None if empty."""
    if not isinstance(raw_name, str):
        return None
    sanitized = _UNSAFE_DISPLAY_NAME_RE.sub('', raw_name)
    cleaned = ' '.join(sanitized.split()).strip()
    if not cleaned:
        return None
    return cleaned[:255]


def _apply_official_display_name(global_inf: GlobalInfluencer, raw_name) -> bool:
    """Persists the creator's official social account name onto GlobalInfluencer."""
    cleaned = _normalize_display_name(raw_name)
    if not cleaned:
        return False
    if global_inf.display_name != cleaned:
        global_inf.display_name = cleaned
        global_inf.save(update_fields=['display_name'])
    return True


def _extract_items(container):
    """Safely extracts a list of dictionary items from either a dict of string indices or a list."""
    if isinstance(container, dict):
        return [v for v in container.values() if isinstance(v, dict)]
    if isinstance(container, list):
        return [v for v in container if isinstance(v, dict)]
    return []


def _parse_aware_datetime(val):
    """Parses a unix timestamp (s or ms) or date string into a timezone-aware UTC datetime."""
    if val is None or val == '' or isinstance(val, bool):
        return None
    try:
        num = None
        if isinstance(val, (int, float)):
            num = float(val)
        elif isinstance(val, str):
            stripped = val.strip()
            try:
                num = float(stripped)
            except ValueError:
                num = None
        if num is not None:
            if num > 1e11:  # Millisecond epoch timestamp
                num = num / 1000.0
            return datetime.fromtimestamp(num, tz=dt_timezone.utc)
        dt = date_parser.parse(str(val))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=dt_timezone.utc)
        return dt
    except Exception:
        return None


def _sort_newest_first(items, date_getter):
    """Returns items sorted newest-first; items without a parseable date are placed last."""
    epoch_min = datetime.min.replace(tzinfo=dt_timezone.utc)
    return sorted(
        items,
        key=lambda item: (
            (dt := date_getter(item)) is not None,
            dt if dt is not None else epoch_min,
        ),
        reverse=True,
    )


def _extract_twitter_rest_id(profile_data, expected_handle=None):
    """Extracts the numeric Twitter/X user rest_id from a SociaVault profile payload."""
    if not isinstance(profile_data, dict):
        return None
    d = profile_data.get('data') if isinstance(profile_data.get('data'), dict) else profile_data
    if not isinstance(d, dict):
        return None
    user_results = d.get('user_results') if isinstance(d.get('user_results'), dict) else {}
    user_res = user_results.get('result') if isinstance(user_results.get('result'), dict) else {}
    user_obj = d.get('user') if isinstance(d.get('user'), dict) else {}
    leg = d.get('legacy') if isinstance(d.get('legacy'), dict) else {}

    if expected_handle:
        cached_handle = (
            leg.get('screen_name')
            or d.get('screen_name')
            or d.get('username')
            or user_obj.get('screen_name')
            or user_obj.get('username')
        )
        if cached_handle and str(cached_handle).lstrip('@').strip().lower() != expected_handle.lstrip('@').strip().lower():
            return None

    for candidate in (
        d.get('rest_id'),
        d.get('id_str'),
        user_res.get('rest_id'),
        user_obj.get('rest_id'),
        user_obj.get('id_str'),
        leg.get('id_str'),
        d.get('id'),
    ):
        if candidate is not None and not isinstance(candidate, bool) and str(candidate).strip().isdigit():
            return str(candidate).strip()
    return None


def _unwrap_tweet_result(node):
    """Unwraps Twitter GraphQL tweet_results / TweetWithVisibilityResults wrappers into a tweet dict."""
    if not isinstance(node, dict):
        return None
    if isinstance(node.get('tweet_results'), dict):
        node = node['tweet_results'].get('result')
    if isinstance(node, dict) and node.get('__typename') == 'TweetWithVisibilityResults' and isinstance(node.get('tweet'), dict):
        node = node['tweet']
    if isinstance(node, dict) and isinstance(node.get('tweet'), dict) and 'legacy' not in node:
        node = node['tweet']
    return node if isinstance(node, dict) else None


def _is_valid_tweet_dict(t):
    if not isinstance(t, dict):
        return False
    leg = t.get('legacy') if isinstance(t.get('legacy'), dict) else t
    return bool(
        leg.get('id_str') or leg.get('id') or t.get('id_str')
        or t.get('id') or t.get('rest_id') or leg.get('full_text') or leg.get('text')
    )


def _extract_twitter_items(tweets_resp):
    """
    Extracts valid tweet dicts from either:
      - SociaVault /twitter/user-tweets-all (GraphQL data.result.timeline.instructions)
      - SociaVault /twitter/user-tweets (flat tweets/timeline/items list or dict)
    """
    if not tweets_resp:
        return []
    t_data = tweets_resp.get('data') if isinstance(tweets_resp, dict) else tweets_resp

    # 1. GraphQL timeline instructions (user-tweets-all)
    instructions = None
    if isinstance(t_data, dict):
        result_obj = t_data.get('result') if isinstance(t_data.get('result'), dict) else {}
        timeline_obj = (
            result_obj.get('timeline')
            if isinstance(result_obj.get('timeline'), dict)
            else (t_data.get('timeline') if isinstance(t_data.get('timeline'), dict) else {})
        )
        if isinstance(timeline_obj.get('instructions'), list):
            instructions = timeline_obj['instructions']
        elif isinstance(t_data.get('instructions'), list):
            instructions = t_data['instructions']

    if instructions is not None:
        tweets = []
        seen_ids = set()
        for ins in instructions:
            if not isinstance(ins, dict):
                continue
            entries = []
            if isinstance(ins.get('entries'), list):
                entries.extend(ins['entries'])
            if isinstance(ins.get('entry'), dict):
                entries.append(ins['entry'])

            for entry in entries:
                if not isinstance(entry, dict):
                    continue
                entry_id = str(entry.get('entryId') or '')
                if entry_id.startswith(('cursor-', 'promoted-tweet-', 'who-to-follow-')):
                    continue
                content = entry.get('content') if isinstance(entry.get('content'), dict) else {}
                item_contents = []
                if isinstance(content.get('itemContent'), dict):
                    item_contents.append(content['itemContent'])
                if isinstance(content.get('items'), list):
                    for sub in content['items']:
                        if isinstance(sub, dict):
                            sub_item = sub.get('item') if isinstance(sub.get('item'), dict) else sub
                            if isinstance(sub_item.get('itemContent'), dict):
                                item_contents.append(sub_item['itemContent'])

                for ic in item_contents:
                    t = _unwrap_tweet_result(ic)
                    if t and _is_valid_tweet_dict(t):
                        leg = t.get('legacy') if isinstance(t.get('legacy'), dict) else t
                        tid = str(leg.get('id_str') or t.get('rest_id') or leg.get('id') or '')
                        if tid and tid in seen_ids:
                            continue
                        if tid:
                            seen_ids.add(tid)
                        tweets.append(t)
        if tweets:
            return tweets

    # 2. Flat tweets / timeline / items list or dict (user-tweets fallback)
    raw_items = None
    if isinstance(t_data, dict):
        raw_items = t_data.get('tweets') or t_data.get('timeline') or t_data.get('items')
        if raw_items is None and isinstance(t_data.get('data'), (dict, list)):
            raw_items = t_data['data']
    elif isinstance(t_data, list):
        raw_items = t_data

    tweets = []
    for item in (_extract_items(raw_items) if raw_items else []):
        entry_id = str(item.get('entryId') or '')
        if item.get('cursorType') or entry_id.startswith('cursor-'):
            continue
        t = _unwrap_tweet_result(item) or item
        if _is_valid_tweet_dict(t):
            tweets.append(t)
    return tweets


class ProfileFetcher:
    """
    Unified creator data ingestion service powered by SociaVault.
    Replaces Apify (Instagram, TikTok) and SocialData (X/Twitter).

    Flow:
      1. Fetches profiles and benchmark posts from SociaVault across IG, TikTok, and X.
      2. Computes audience reach, engagement rate, average views/likes/comments.
      3. Saves PlatformMetrics and OrganicBenchmark rows on GlobalInfluencer.
      4. Calculates the 4-component proprietary Senti Score.
      5. Runs DeepSeek creator intelligence analysis directly in Django and caches it.
      6. Resets 24-hour freshness tracking via mark_scraped().
    """

    def __init__(self):
        self._avatar_persisted_ids = set()

    def _persist_avatar_for_run(self, global_inf: GlobalInfluencer, avatar_url: str | None) -> None:
        if not avatar_url or global_inf.id in self._avatar_persisted_ids:
            return
        if persist_global_avatar(global_inf, avatar_url):
            self._avatar_persisted_ids.add(global_inf.id)

    def fetch_and_benchmark_global_influencer(self, global_influencer_id: int) -> bool:
        """
        Primary entry point for fetching and benchmarking a GlobalInfluencer.
        """
        self._avatar_persisted_ids.discard(global_influencer_id)
        try:
            global_inf = GlobalInfluencer.objects.get(pk=global_influencer_id)
        except GlobalInfluencer.DoesNotExist:
            logger.error(f"GlobalInfluencer {global_influencer_id} not found.")
            return False

        logger.info(f"Starting SociaVault fetch for GlobalInfluencer: {global_inf.display_name}")
        global_inf.last_fetch_attempt_at = timezone.now()
        global_inf.scrape_in_progress = True
        global_inf.last_fetch_error = None
        global_inf.save(update_fields=['last_fetch_attempt_at', 'scrape_in_progress', 'last_fetch_error'])

        fetch_job = FetchJob.objects.create(
            entity_type='GLOBAL_INFLUENCER',
            entity_id=global_inf.id,
            provider=FetchJob.Providers.SOCIAVAULT,
            status=FetchJob.Statuses.RUNNING,
            cost_credits=0.0,
        )

        try:
            name_resolved = False

            # 1. Instagram
            if global_inf.ig_handle:
                name_resolved = self._fetch_instagram(global_inf, update_display_name=not name_resolved) or name_resolved

            # 2. TikTok
            if global_inf.tiktok_handle:
                name_resolved = self._fetch_tiktok(global_inf, update_display_name=not name_resolved) or name_resolved

            # 3. Twitter / X
            if global_inf.x_handle:
                name_resolved = self._fetch_twitter(global_inf, update_display_name=not name_resolved) or name_resolved

            global_inf.refresh_from_db(fields=['last_fetch_error'])
            fresh_metrics_count = PlatformMetrics.objects.filter(
                global_influencer=global_inf,
                fetched_at__gte=fetch_job.created_at,
            ).count()
            if fresh_metrics_count == 0 and global_inf.last_fetch_error:
                raise RuntimeError(global_inf.last_fetch_error)

            # 4. Calculate Senti Score (also runs FakeFollowerDetector authenticity audit internally)
            SentiScoreCalculator.calculate_global_influencer_senti_score(global_inf.id)

            # 5. DeepSeek Creator Analysis & Cache
            try:
                LLMService.generate_global_influencer_analysis(global_inf)
            except Exception as llm_err:
                logger.warning(f"DeepSeek analysis error for GlobalInfluencer {global_inf.id}: {llm_err}")

            # 6. Mark data fresh (expires in 24h)
            global_inf.mark_scraped()
            global_inf.refresh_from_db()

            # 7. Mirror scores to linked legacy records if any exist
            Influencer.objects.filter(global_influencer=global_inf).update(
                display_name=global_inf.display_name,
                senti_score=global_inf.senti_score,
                senti_label=global_inf.senti_label,
                centi_score=global_inf.senti_score,
                fake_follower_score=global_inf.fake_follower_score,
                consistency_score=global_inf.consistency_score,
                reach_score=global_inf.reach_score,
                authenticity_confidence=global_inf.authenticity_confidence,
                authenticity_risk_flags=global_inf.authenticity_risk_flags,
                avatar_url=global_inf.avatar_url or '',
                last_successful_fetch_at=timezone.now(),
                consecutive_fetch_failures=0,
                last_fetch_error=None,
            )

            # Finalize FetchJob
            try:
                from django.db.models import Sum
                recent_cost = ApiCostLog.objects.filter(
                    global_influencer=global_inf,
                    created_at__gte=fetch_job.created_at
                ).aggregate(total=Sum('cost_usd'))['total'] or 0.0
                fetch_job.cost_credits = recent_cost
            except Exception:
                pass
            fetch_job.status = FetchJob.Statuses.DONE
            fetch_job.completed_at = timezone.now()
            fetch_job.save(update_fields=['status', 'cost_credits', 'completed_at'])

            logger.info(f"Successfully scraped & benchmarked GlobalInfluencer {global_inf.display_name}")
            return True

        except Exception as exc:
            err_msg = str(exc)
            logger.error(f"Error fetching GlobalInfluencer {global_inf.id}: {err_msg}")
            global_inf.last_fetch_error = err_msg
            global_inf.scrape_in_progress = False
            global_inf.consecutive_fetch_failures = (global_inf.consecutive_fetch_failures or 0) + 1
            global_inf.save(update_fields=['last_fetch_error', 'scrape_in_progress', 'consecutive_fetch_failures'])

            if 'fetch_job' in locals():
                fetch_job.status = FetchJob.Statuses.FAIL
                fetch_job.error_message = err_msg
                fetch_job.completed_at = timezone.now()
                fetch_job.save(update_fields=['status', 'error_message', 'completed_at'])
            return False

    def fetch_and_benchmark_influencer(self, influencer_id: int) -> bool:
        """
        Backwards-compatibility wrapper for legacy Influencer model calls.
        Routes to GlobalInfluencer.
        """
        try:
            inf = Influencer.objects.select_related('global_influencer').get(pk=influencer_id)
        except Influencer.DoesNotExist:
            logger.error(f"Legacy Influencer {influencer_id} not found.")
            return False

        if inf.global_influencer:
            success = self.fetch_and_benchmark_global_influencer(inf.global_influencer_id)
            inf.refresh_from_db()
            return success

        # Bridge if not linked to global influencer yet
        from apps.influencers.utils import find_global_influencer_by_handles
        global_inf = find_global_influencer_by_handles(
            inf.ig_handle or None,
            inf.tiktok_handle or None,
            inf.x_handle or None,
        )
        if not global_inf:
            global_inf = GlobalInfluencer.objects.create(
                ig_handle=inf.ig_handle or None,
                tiktok_handle=inf.tiktok_handle or None,
                x_handle=inf.x_handle or None,
                display_name=inf.display_name,
                niche=inf.niche,
                avatar_url=inf.avatar_url,
            )
        inf.global_influencer = global_inf
        inf.save(update_fields=['global_influencer'])

        success = self.fetch_and_benchmark_global_influencer(global_inf.id)
        inf.refresh_from_db()
        return success

    # ─────────────────────────────────────────────────────────────────────────
    # INSTAGRAM (SociaVault)
    # ─────────────────────────────────────────────────────────────────────────

    def _fetch_instagram(self, global_inf: GlobalInfluencer, update_display_name: bool = True) -> bool:
        from apps.influencers.utils import sanitize_social_handle
        raw_handle = global_inf.ig_handle or ''
        handle = sanitize_social_handle(raw_handle)
        if not handle:
            logger.warning(f"Skipping Instagram fetch: Invalid or empty handle '{raw_handle}'")
            return False
        name_updated = False
        used_cached_profile = False
        try:
            profile_data = None
            try:
                profile_data = sociavault_client.get_instagram_profile(
                    handle,
                    global_influencer=global_inf,
                    cost_category=ApiCostLog.CostCategories.SOCIAVAULT_PROFILE
                )
            except Exception as api_err:
                err_text = str(api_err)
                logger.warning(f"SociaVault IG live fetch failed for @{handle}: {api_err}")
                global_inf.last_fetch_error = f"Instagram (@{handle}): {err_text}"
                global_inf.save(update_fields=['last_fetch_error'])
                Influencer.objects.filter(global_influencer=global_inf).update(last_fetch_error=f"Instagram (@{handle}): {err_text}")
                existing_pm = PlatformMetrics.objects.filter(global_influencer=global_inf, platform='IG').first()
                if existing_pm and existing_pm.raw_api_response:
                    logger.info(f"Using stored raw_api_response for @{handle} Instagram")
                    profile_data = existing_pm.raw_api_response
                    used_cached_profile = True

            if not profile_data:
                logger.warning(f"No Instagram profile returned for @{handle}")
                return False

            # Robust extraction of user dictionary
            user = profile_data
            if isinstance(profile_data.get('data'), dict):
                sub = profile_data['data']
                if isinstance(sub.get('data'), dict) and 'user' in sub['data']:
                    user = sub['data']['user']
                elif 'user' in sub and isinstance(sub['user'], dict):
                    user = sub['user']
                else:
                    user = sub
            elif 'user' in profile_data and isinstance(profile_data['user'], dict):
                user = profile_data['user']

            # Extract followers count
            followers = (
                user.get('edge_followed_by', {}).get('count') or
                user.get('follower_count') or
                user.get('followers_count') or
                user.get('followers') or
                user.get('edge_follow', {}).get('count') or 0
            )

            # Extract and persist avatar to durable storage
            avatar = (
                user.get('profile_pic_url_hd') or
                user.get('profile_pic_url') or
                user.get('avatar')
            )
            if not (used_cached_profile and is_stored_avatar_ref(global_inf.avatar_url)):
                self._persist_avatar_for_run(global_inf, avatar)

            if update_display_name and not used_cached_profile:
                official_name = user.get('full_name') or user.get('name')
                name_updated = _apply_official_display_name(global_inf, official_name)

            # Extract posts from profile response
            posts = []
            timeline_media = user.get('edge_owner_to_timeline_media') or {}
            edges = timeline_media.get('edges') if isinstance(timeline_media, dict) else None
            if edges:
                for item in _extract_items(edges):
                    posts.append(item.get('node', item))

            if not posts:
                for item in _extract_items(user.get('posts') or user.get('recent_posts') or profile_data.get('posts')):
                    posts.append(item.get('node', item))

            # If still no posts, try calling get_instagram_posts
            if not posts:
                try:
                    posts_resp = sociavault_client.get_instagram_posts(
                        handle,
                        global_influencer=global_inf,
                        cost_category=ApiCostLog.CostCategories.SOCIAVAULT_POSTS
                    )
                    if posts_resp:
                        resp_data = posts_resp.get('data') if isinstance(posts_resp, dict) else posts_resp
                        raw_edges = (resp_data.get('edges') or resp_data.get('posts') or resp_data) if isinstance(resp_data, dict) else resp_data
                        for item in _extract_items(raw_edges):
                            posts.append(item.get('node', item))
                except Exception as p_err:
                    logger.warning(f"Could not fetch separate IG posts for @{handle}: {p_err}")

            posts_count = len(posts)
            likes_total = 0
            comments_total = 0
            shares_total = 0
            saves_total = 0
            views_total = 0

            for p in posts:
                likes_total += _safe_int(p.get('edge_media_preview_like', {}).get('count') or p.get('like_count') or p.get('likes'))
                comments_total += _safe_int(p.get('edge_media_to_comment', {}).get('count') or p.get('comment_count') or p.get('comments'))
                shares_total += _safe_int(p.get('shares') or p.get('share_count'))
                saves_total += _safe_int(p.get('saves') or p.get('saved_count'))
                p_views = _safe_int(p.get('video_play_count') or p.get('video_view_count') or p.get('views') or p.get('play_count'))
                if p_views == 0 and (likes_total + comments_total) > 0:
                    p_views = int((_safe_int(p.get('edge_media_preview_like', {}).get('count')) + _safe_int(p.get('edge_media_to_comment', {}).get('count'))) * 5)
                views_total += p_views

            avg_likes = int(likes_total / posts_count) if posts_count > 0 else 0
            avg_comments = int(comments_total / posts_count) if posts_count > 0 else 0
            avg_shares = int(shares_total / posts_count) if posts_count > 0 else 0
            avg_saves = int(saves_total / posts_count) if posts_count > 0 else 0
            avg_views = int(views_total / posts_count) if posts_count > 0 else 0

            total_avg_interactions = avg_likes + avg_comments + avg_shares + avg_saves
            if avg_views == 0 and total_avg_interactions > 0:
                avg_views = int(total_avg_interactions * 5)

            engagement_rate = (total_avg_interactions / followers * 100) if followers > 0 else 0.0

            # Calculate AAR, CR, RE using MetricsEngine
            from apps.scoring.services.metrics_engine import MetricsEngine
            c2_metrics = MetricsEngine.c2_resonance_efficiency(avg_views, followers, total_avg_interactions)

            # Save PlatformMetrics
            PlatformMetrics.objects.update_or_create(
                global_influencer=global_inf,
                platform='IG',
                defaults={
                    'followers': followers,
                    'engagement_rate': round(engagement_rate, 4),
                    'avg_views': avg_views,
                    'avg_likes': avg_likes,
                    'avg_comments': avg_comments,
                    'avg_shares': avg_shares,
                    'avg_saves': avg_saves,
                    'avg_reposts': 0,
                    'aar': c2_metrics['aar'],
                    'cr': c2_metrics['cr'],
                    'resonance_efficiency': c2_metrics['re'],
                    'raw_api_response': profile_data,
                    'fetched_at': timezone.now()
                }
            )

            # Store OrganicBenchmark (top 10 newest posts)
            OrganicBenchmark.objects.filter(global_influencer=global_inf, platform='IG').delete()
            created_benchmarks = []
            sorted_posts = _sort_newest_first(
                posts,
                lambda p: _parse_aware_datetime(
                    p.get('taken_at_timestamp') or p.get('taken_at') or p.get('timestamp') or p.get('created_at')
                ),
            )
            for p in sorted_posts[:10]:
                likes = p.get('edge_media_preview_like', {}).get('count') or p.get('like_count') or p.get('likes') or 0
                comments = p.get('edge_media_to_comment', {}).get('count') or p.get('comment_count') or p.get('comments') or 0
                shares = p.get('shares') or p.get('share_count') or 0
                saves = p.get('saves') or p.get('saved_count') or 0
                views = p.get('video_play_count') or p.get('video_view_count') or p.get('views') or 0
                if views == 0 and (likes + comments) > 0:
                    views = int((likes + comments) * 5)

                shortcode = p.get('shortcode')
                p_url = f"https://www.instagram.com/p/{shortcode}/" if shortcode else (p.get('url') or p.get('post_url') or f"https://www.instagram.com/{handle}/")
                p_date = _parse_aware_datetime(
                    p.get('taken_at_timestamp') or p.get('taken_at') or p.get('timestamp') or p.get('created_at')
                )

                # Extract caption text
                caption_edges = p.get('edge_media_to_caption')
                caption_text = ''
                if isinstance(caption_edges, dict):
                    edges_list = _extract_items(caption_edges.get('edges') or caption_edges)
                    if edges_list:
                        caption_text = edges_list[0].get('node', {}).get('text') or ''
                elif isinstance(caption_edges, list) and caption_edges:
                    caption_text = caption_edges[0].get('node', {}).get('text') or ''
                if not caption_text:
                    caption_text = p.get('caption') or p.get('text') or ''

                bench = OrganicBenchmark.objects.create(
                    global_influencer=global_inf,
                    platform='IG',
                    post_url=p_url,
                    views=views,
                    likes=likes,
                    comments_count=comments,
                    shares=shares,
                    saves=saves,
                    reposts=0,
                    engagement_total=likes + comments + shares + saves,
                    post_text=caption_text,
                    post_created_at=p_date
                )
                created_benchmarks.append(bench)

            if created_benchmarks:
                latest_with_comments = next((b for b in created_benchmarks if b.comments_count > 0), created_benchmarks[0])
                from tasks.sentiment_tasks import analyze_organic_post_comments_task
                analyze_organic_post_comments_task.delay(latest_with_comments.id)

        except Exception as e:
            logger.error(f"SociaVault IG error for @{handle}: {e}")
        return name_updated

    # ─────────────────────────────────────────────────────────────────────────
    # TIKTOK (SociaVault)
    # ─────────────────────────────────────────────────────────────────────────

    def _fetch_tiktok(self, global_inf: GlobalInfluencer, update_display_name: bool = True) -> bool:
        from apps.influencers.utils import sanitize_social_handle
        raw_handle = global_inf.tiktok_handle or ''
        handle = sanitize_social_handle(raw_handle)
        if not handle:
            logger.warning(f"Skipping TikTok fetch: Invalid or empty handle '{raw_handle}'")
            return False
        name_updated = False
        used_cached_profile = False
        try:
            profile_data = None
            try:
                profile_data = sociavault_client.get_tiktok_profile(
                    handle,
                    global_influencer=global_inf,
                    cost_category=ApiCostLog.CostCategories.SOCIAVAULT_PROFILE
                )
            except Exception as api_err:
                err_text = str(api_err)
                logger.warning(f"SociaVault TikTok live fetch failed for @{handle}: {api_err}")
                global_inf.last_fetch_error = f"TikTok (@{handle}): {err_text}"
                global_inf.save(update_fields=['last_fetch_error'])
                Influencer.objects.filter(global_influencer=global_inf).update(last_fetch_error=f"TikTok (@{handle}): {err_text}")
                existing_pm = PlatformMetrics.objects.filter(global_influencer=global_inf, platform='TT').first()
                if existing_pm and existing_pm.raw_api_response:
                    logger.info(f"Using stored raw_api_response for @{handle} TikTok")
                    profile_data = existing_pm.raw_api_response
                    used_cached_profile = True

            if not profile_data:
                logger.warning(f"No TikTok profile returned for @{handle}")
                return False

            d = profile_data.get('data') if isinstance(profile_data.get('data'), dict) else profile_data
            stats = d.get('stats') or d.get('statsV2') or {}
            followers = (
                stats.get('followerCount') or
                d.get('followerCount') or
                d.get('followers') or 0
            )

            avatar = (
                d.get('user', {}).get('avatarLarger') or
                d.get('user', {}).get('avatarThumb') or
                d.get('avatar') or
                d.get('avatarLarger') or
                d.get('avatarMedium')
            )
            if not (used_cached_profile and is_stored_avatar_ref(global_inf.avatar_url)):
                self._persist_avatar_for_run(global_inf, avatar)

            if update_display_name and not used_cached_profile:
                tt_user = d.get('user') if isinstance(d.get('user'), dict) else {}
                official_name = (
                    tt_user.get('nickname') or
                    d.get('nickname') or
                    tt_user.get('name') or
                    d.get('name')
                )
                name_updated = _apply_official_display_name(global_inf, official_name)

            # Fetch videos
            videos = []
            try:
                videos_resp = sociavault_client.get_tiktok_videos(
                    handle,
                    global_influencer=global_inf,
                    cost_category=ApiCostLog.CostCategories.SOCIAVAULT_POSTS
                )
                if videos_resp:
                    v_data = videos_resp.get('data') if isinstance(videos_resp, dict) else videos_resp
                    raw_vids = (v_data.get('aweme_list') or v_data.get('itemList') or v_data) if isinstance(v_data, dict) else v_data
                    videos = _extract_items(raw_vids)
            except Exception as v_err:
                logger.warning(f"Could not fetch TikTok videos for @{handle}: {v_err}")

            if not videos:
                raw_items = d.get('itemList') or d.get('aweme_list') or d.get('videos')
                videos = _extract_items(raw_items)

            posts_count = len(videos)
            likes_total = 0
            comments_total = 0
            views_total = 0
            shares_total = 0
            saves_total = 0

            for v in videos:
                st = v.get('statistics') or v.get('stats') or v
                likes_total += _safe_int(st.get('digg_count') or st.get('diggCount') or st.get('likes'))
                comments_total += _safe_int(st.get('comment_count') or st.get('commentCount') or st.get('comments'))
                views_total += _safe_int(st.get('play_count') or st.get('playCount') or st.get('views'))
                shares_total += _safe_int(st.get('share_count') or st.get('shareCount') or st.get('shares'))
                saves_total += _safe_int(st.get('collect_count') or st.get('collectCount') or st.get('saves'))

            avg_likes = int(likes_total / posts_count) if posts_count > 0 else 0
            avg_comments = int(comments_total / posts_count) if posts_count > 0 else 0
            avg_views = int(views_total / posts_count) if posts_count > 0 else 0
            avg_shares = int(shares_total / posts_count) if posts_count > 0 else 0
            avg_saves = int(saves_total / posts_count) if posts_count > 0 else 0

            total_avg_eng = avg_likes + avg_comments + avg_shares + avg_saves
            if avg_views == 0 and total_avg_eng > 0:
                avg_views = int(total_avg_eng * 4.5)

            engagement_rate = (total_avg_eng / followers * 100) if followers > 0 else 0.0

            from apps.scoring.services.metrics_engine import MetricsEngine
            c2_metrics = MetricsEngine.c2_resonance_efficiency(avg_views, followers, total_avg_eng)

            PlatformMetrics.objects.update_or_create(
                global_influencer=global_inf,
                platform='TT',
                defaults={
                    'followers': followers,
                    'engagement_rate': round(engagement_rate, 4),
                    'avg_views': avg_views,
                    'avg_likes': avg_likes,
                    'avg_comments': avg_comments,
                    'avg_shares': avg_shares,
                    'avg_saves': avg_saves,
                    'avg_reposts': 0,
                    'aar': c2_metrics['aar'],
                    'cr': c2_metrics['cr'],
                    'resonance_efficiency': c2_metrics['re'],
                    'raw_api_response': profile_data,
                    'fetched_at': timezone.now()
                }
            )

            OrganicBenchmark.objects.filter(global_influencer=global_inf, platform='TT').delete()
            created_benchmarks = []
            sorted_videos = _sort_newest_first(
                videos,
                lambda v: _parse_aware_datetime(
                    v.get('create_time') or v.get('createTimeISO') or v.get('createTime') or v.get('created_at')
                ),
            )
            for v in sorted_videos[:10]:
                st = v.get('statistics') or v.get('stats') or v
                likes = st.get('digg_count') or st.get('diggCount') or st.get('likes') or 0
                comments = st.get('comment_count') or st.get('commentCount') or st.get('comments') or 0
                shares = st.get('share_count') or st.get('shareCount') or st.get('shares') or 0
                saves = st.get('collect_count') or st.get('collectCount') or st.get('saves') or 0
                views = st.get('play_count') or st.get('playCount') or st.get('views') or 0
                if views == 0 and (likes + comments) > 0:
                    views = int((likes + comments) * 4.5)

                v_id = v.get('aweme_id') or v.get('id')
                v_url = v.get('share_url') or v.get('url') or (f"https://www.tiktok.com/@{handle}/video/{v_id}" if v_id else f"https://www.tiktok.com/@{handle}")
                v_date = _parse_aware_datetime(
                    v.get('create_time') or v.get('createTimeISO') or v.get('createTime') or v.get('created_at')
                )

                bench = OrganicBenchmark.objects.create(
                    global_influencer=global_inf,
                    platform='TT',
                    post_url=v_url,
                    views=views,
                    likes=likes,
                    comments_count=comments,
                    shares=shares,
                    saves=saves,
                    reposts=0,
                    engagement_total=likes + comments + shares + saves,
                    post_text=v.get('desc') or v.get('title') or v.get('text') or '',
                    post_created_at=v_date
                )
                created_benchmarks.append(bench)

            if created_benchmarks:
                latest_with_comments = next((b for b in created_benchmarks if b.comments_count > 0), created_benchmarks[0])
                from tasks.sentiment_tasks import analyze_organic_post_comments_task
                analyze_organic_post_comments_task.delay(latest_with_comments.id)

        except Exception as e:
            logger.error(f"SociaVault TikTok error for @{handle}: {e}")
        return name_updated

    # ─────────────────────────────────────────────────────────────────────────
    # TWITTER / X (SociaVault)
    # ─────────────────────────────────────────────────────────────────────────

    def _fetch_twitter(self, global_inf: GlobalInfluencer, update_display_name: bool = True) -> bool:
        from apps.influencers.utils import sanitize_social_handle
        raw_handle = global_inf.x_handle or ''
        handle = sanitize_social_handle(raw_handle)
        if not handle:
            logger.warning(f"Skipping Twitter fetch: Invalid or empty handle '{raw_handle}'")
            return False
        name_updated = False
        used_cached_profile = False
        try:
            profile_data = None
            existing_pm = PlatformMetrics.objects.filter(global_influencer=global_inf, platform='X').first()
            if existing_pm and existing_pm.raw_api_response:
                logger.info(f"Using stored raw_api_response for @{handle} Twitter")
                profile_data = existing_pm.raw_api_response
                used_cached_profile = True

            rest_id = _extract_twitter_rest_id(profile_data, expected_handle=handle)
            profile_fetch_attempted = False
            if not rest_id:
                profile_fetch_attempted = True
                try:
                    profile_data = sociavault_client.get_twitter_profile(
                        handle,
                        global_influencer=global_inf,
                        cost_category=ApiCostLog.CostCategories.SOCIAVAULT_PROFILE
                    )
                    used_cached_profile = False
                    rest_id = _extract_twitter_rest_id(profile_data, expected_handle=handle)
                except Exception as api_err:
                    err_text = str(api_err)
                    logger.warning(f"SociaVault Twitter profile fetch failed for @{handle}: {api_err}")
                    global_inf.last_fetch_error = f"Twitter Profile (@{handle}): {err_text}"
                    global_inf.save(update_fields=['last_fetch_error'])
                    Influencer.objects.filter(global_influencer=global_inf).update(last_fetch_error=f"Twitter Profile (@{handle}): {err_text}")

            # 1. Fetch chronological timeline via /twitter/user-tweets-all when rest_id is available,
            #    falling back to /twitter/user-tweets if needed.
            tweets = []
            if rest_id:
                try:
                    tweets_resp = sociavault_client.get_twitter_user_tweets_all(
                        rest_id,
                        global_influencer=global_inf,
                        cost_category=ApiCostLog.CostCategories.SOCIAVAULT_POSTS
                    )
                    tweets = _extract_twitter_items(tweets_resp)
                except Exception as t_err:
                    logger.warning(f"Twitter user-tweets-all failed for @{handle} (rest_id={rest_id}), falling back: {t_err}")

            if not tweets:
                try:
                    tweets_resp = sociavault_client.get_twitter_user_tweets(
                        handle,
                        global_influencer=global_inf,
                        cost_category=ApiCostLog.CostCategories.SOCIAVAULT_POSTS
                    )
                    tweets = _extract_twitter_items(tweets_resp)
                except Exception as t_err:
                    err_text = str(t_err)
                    logger.warning(f"Could not fetch Twitter tweets for @{handle}: {t_err}")
                    global_inf.last_fetch_error = f"Twitter (@{handle}): {err_text}"
                    global_inf.save(update_fields=['last_fetch_error'])
                    Influencer.objects.filter(global_influencer=global_inf).update(last_fetch_error=f"Twitter (@{handle}): {err_text}")

            # 2. Extract followers, avatar, and official name from tweets or profile endpoint fallback
            followers = 0
            avatar = None
            official_name = None

            if tweets:
                first_t = tweets[0]
                core = first_t.get('core') if isinstance(first_t.get('core'), dict) else {}
                user_results = core.get('user_results') if isinstance(core.get('user_results'), dict) else {}
                user_res = user_results.get('result') if isinstance(user_results.get('result'), dict) else {}
                user_leg = user_res.get('legacy') if isinstance(user_res.get('legacy'), dict) else (first_t.get('user') if isinstance(first_t.get('user'), dict) else {})
                user_core = user_res.get('core') if isinstance(user_res.get('core'), dict) else {}
                followers = _safe_int(user_leg.get('followers_count') or user_res.get('followers_count'))
                user_avatar_obj = user_res.get('avatar') if isinstance(user_res.get('avatar'), dict) else {}
                avatar = user_leg.get('profile_image_url_https') or user_avatar_obj.get('image_url')
                official_name = user_leg.get('name') or user_core.get('name') or user_res.get('name')

            # Only fallback to get_twitter_profile if no followers were extracted, no cached profile exists, and we haven't already tried
            if followers == 0 and not profile_data and not profile_fetch_attempted:
                try:
                    profile_data = sociavault_client.get_twitter_profile(
                        handle,
                        global_influencer=global_inf,
                        cost_category=ApiCostLog.CostCategories.SOCIAVAULT_PROFILE
                    )
                    used_cached_profile = False
                except Exception as api_err:
                    err_text = str(api_err)
                    logger.warning(f"SociaVault Twitter profile fetch failed for @{handle}: {api_err}")
                    global_inf.last_fetch_error = f"Twitter Profile (@{handle}): {err_text}"
                    global_inf.save(update_fields=['last_fetch_error'])
                    Influencer.objects.filter(global_influencer=global_inf).update(last_fetch_error=f"Twitter Profile (@{handle}): {err_text}")

            if profile_data:
                d = profile_data.get('data') if isinstance(profile_data.get('data'), dict) else profile_data
                if isinstance(d, dict):
                    leg = d.get('legacy') if isinstance(d.get('legacy'), dict) else {}
                    if followers == 0:
                        followers = _safe_int(
                            leg.get('followers_count') or
                            d.get('followers_count') or
                            d.get('followers') or
                            d.get('normal_followers_count') or 0
                        )
                    if not avatar:
                        d_avatar_obj = d.get('avatar') if isinstance(d.get('avatar'), dict) else {}
                        avatar = (
                            d_avatar_obj.get('image_url') or
                            leg.get('profile_image_url_https') or
                            d.get('profile_image_url_https') or
                            d.get('profile_image_url')
                        )
                    if not official_name and not used_cached_profile:
                        d_core = d.get('core') if isinstance(d.get('core'), dict) else {}
                        official_name = leg.get('name') or d_core.get('name') or d.get('name')

            if update_display_name and official_name:
                name_updated = _apply_official_display_name(global_inf, official_name)

            if avatar:
                avatar = re.sub(r'_normal(\.[a-zA-Z0-9]+)$', r'_400x400\1', avatar)
                if not (used_cached_profile and is_stored_avatar_ref(global_inf.avatar_url)):
                    self._persist_avatar_for_run(global_inf, avatar)

            tweets_count = len(tweets)
            likes_total = 0
            comments_total = 0
            retweets_total = 0
            saves_total = 0
            views_total = 0

            for t in tweets:
                leg = t.get('legacy') or t
                likes_total += _safe_int(leg.get('favorite_count') or leg.get('likes'))
                comments_total += _safe_int(leg.get('reply_count') or leg.get('replies'))
                retweets_total += _safe_int(leg.get('retweet_count') or leg.get('retweets'))
                saves_total += _safe_int(leg.get('bookmark_count') or leg.get('bookmarks'))
                views_val = leg.get('views_count') or (t.get('views', {}).get('count') if isinstance(t.get('views'), dict) else t.get('views'))
                views_total += _safe_int(views_val)

            avg_likes = int(likes_total / tweets_count) if tweets_count > 0 else 0
            avg_comments = int(comments_total / tweets_count) if tweets_count > 0 else 0
            avg_retweets = int(retweets_total / tweets_count) if tweets_count > 0 else 0
            avg_saves = int(saves_total / tweets_count) if tweets_count > 0 else 0
            avg_views = int(views_total / tweets_count) if tweets_count > 0 else 0

            avg_eng = avg_likes + avg_retweets + avg_comments + avg_saves
            if avg_views == 0 and avg_eng > 0:
                avg_views = int(avg_eng * 5)
            elif avg_views == 0 and followers > 0:
                avg_views = max(10, int(followers * 0.15))

            engagement_rate = (avg_eng / followers * 100) if followers > 0 else 0.0

            from apps.scoring.services.metrics_engine import MetricsEngine
            c2_metrics = MetricsEngine.c2_resonance_efficiency(avg_views, followers, avg_eng)

            PlatformMetrics.objects.update_or_create(
                global_influencer=global_inf,
                platform='X',
                defaults={
                    'followers': followers,
                    'engagement_rate': round(engagement_rate, 4),
                    'avg_views': avg_views,
                    'avg_likes': avg_likes,
                    'avg_comments': avg_comments,
                    'avg_shares': 0,
                    'avg_saves': avg_saves,
                    'avg_reposts': avg_retweets,
                    'aar': c2_metrics['aar'],
                    'cr': c2_metrics['cr'],
                    'resonance_efficiency': c2_metrics['re'],
                    'raw_api_response': profile_data,
                    'fetched_at': timezone.now()
                }
            )

            OrganicBenchmark.objects.filter(global_influencer=global_inf, platform='X').delete()
            created_benchmarks = []
            sorted_tweets = _sort_newest_first(
                tweets,
                lambda t: _parse_aware_datetime((t.get('legacy') or t).get('created_at') or t.get('created_at')),
            )
            for t in sorted_tweets[:10]:
                leg = t.get('legacy') or t
                t_id = leg.get('id_str') or leg.get('id') or t.get('id_str') or t.get('id') or t.get('rest_id')
                if not t_id:
                    continue

                likes = _safe_int(leg.get('favorite_count') or leg.get('likes'))
                replies = _safe_int(leg.get('reply_count') or leg.get('replies'))
                retweets = _safe_int(leg.get('retweet_count') or leg.get('retweets'))
                bookmarks = _safe_int(leg.get('bookmark_count') or leg.get('bookmarks'))
                views_val = leg.get('views_count') or (t.get('views', {}).get('count') if isinstance(t.get('views'), dict) else t.get('views'))
                views = _safe_int(views_val)
                if views == 0 and (likes + replies + retweets) > 0:
                    views = int((likes + replies + retweets) * 5)

                t_url = f"https://x.com/{handle}/status/{t_id}"
                t_date = _parse_aware_datetime(leg.get('created_at') or t.get('created_at'))

                bench = OrganicBenchmark.objects.create(
                    global_influencer=global_inf,
                    platform='X',
                    post_url=t_url,
                    views=views,
                    likes=likes,
                    comments_count=replies,
                    shares=0,
                    saves=bookmarks,
                    reposts=retweets,
                    engagement_total=likes + replies + retweets + bookmarks,
                    post_text=leg.get('full_text') or leg.get('text') or '',
                    post_created_at=t_date
                )
                created_benchmarks.append(bench)

            if created_benchmarks:
                latest_with_comments = next((b for b in created_benchmarks if b.comments_count > 0), created_benchmarks[0])
                from tasks.sentiment_tasks import analyze_organic_post_comments_task
                analyze_organic_post_comments_task.delay(latest_with_comments.id)

        except Exception as e:
            logger.error(f"SociaVault Twitter error for @{handle}: {e}")
        return name_updated
