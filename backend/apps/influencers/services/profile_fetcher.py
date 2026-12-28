import base64
import logging
import re
from datetime import datetime, timezone as dt_timezone
from django.db import transaction
from django.db.models import Q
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

LATEST_BENCHMARK_POSTS_LIMIT = 10


def _safe_dict(val):
    """Returns val if it is a dict, otherwise an empty dict."""
    return val if isinstance(val, dict) else {}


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


def _is_numeric_indexed_dict(container) -> bool:
    """Returns True if container is a non-empty dict whose keys are all numeric indices ('0', '1', ...)."""
    return isinstance(container, dict) and bool(container) and all(str(k).isdigit() for k in container.keys())


def _decode_relay_id(raw_val, expected_prefix: str):
    """Decodes a Base64 GraphQL Relay ID like 'VHdlZXQ6MTIz' ('Tweet:123') or 'VXNlcjoxMjM=' ('User:123')."""
    if not isinstance(raw_val, str):
        return None
    s = raw_val.strip()
    if not s:
        return None
    if s.startswith(f"{expected_prefix}:"):
        tail = s.split(":", 1)[1].strip()
        return tail if tail.isdigit() else None
    try:
        padded = s + ("=" * (-len(s) % 4))
        decoded = base64.b64decode(padded, validate=False).decode("utf-8", errors="ignore")
        if decoded.startswith(f"{expected_prefix}:"):
            tail = decoded.split(":", 1)[1].strip()
            if tail.isdigit():
                return tail
    except Exception:
        pass
    return None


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


def _dedupe_and_limit_latest(items, id_getter, date_getter, limit=LATEST_BENCHMARK_POSTS_LIMIT):
    """
    Deduplicates posts by canonical ID (preferring entries with a parseable timestamp),
    sorts newest-first, and limits to the latest `limit` posts.
    """
    deduped = []
    seen_index = {}
    for item in items:
        if not isinstance(item, dict):
            continue
        item_id = id_getter(item)
        key = str(item_id).strip() if item_id is not None and str(item_id).strip() else None
        if key:
            if key in seen_index:
                existing_idx = seen_index[key]
                if date_getter(deduped[existing_idx]) is None and date_getter(item) is not None:
                    deduped[existing_idx] = item
                continue
            seen_index[key] = len(deduped)
        deduped.append(item)

    sorted_items = _sort_newest_first(deduped, date_getter)
    return sorted_items[:limit]


def _unwrap_twitter_user(profile_data):
    """
    Unwraps SociaVault /twitter/profile payloads across flat and nested GraphQL shapes,
    returning a list of candidate user dicts (most specific first).
    """
    if not isinstance(profile_data, dict):
        return []
    candidates = []
    cur = profile_data
    for _ in range(2):
        if isinstance(cur.get('data'), dict):
            cur = cur['data']
            candidates.append(cur)
        else:
            break
    if not candidates:
        candidates.append(profile_data)

    expanded = []
    for node in list(candidates):
        if not isinstance(node, dict):
            continue
        for path in (
            ('user_results', 'result'),
            ('user', 'result'),
            ('result',),
            ('user',),
        ):
            sub = node
            for k in path:
                sub = sub.get(k) if isinstance(sub, dict) else None
            if isinstance(sub, dict):
                expanded.append(sub)
        expanded.append(node)
    return expanded


def _extract_twitter_rest_id(profile_data, expected_handle=None):
    """Extracts the numeric Twitter/X user rest_id from a SociaVault profile payload."""
    user_nodes = _unwrap_twitter_user(profile_data)
    if not user_nodes:
        return None

    if expected_handle:
        expected_clean = expected_handle.lstrip('@').strip().lower()
        for node in user_nodes:
            leg = _safe_dict(node.get('legacy'))
            core = _safe_dict(node.get('core'))
            cached_handle = (
                leg.get('screen_name')
                or core.get('screen_name')
                or node.get('screen_name')
                or node.get('username')
            )
            if cached_handle:
                if str(cached_handle).lstrip('@').strip().lower() != expected_clean:
                    return None
                break

    for node in user_nodes:
        leg = _safe_dict(node.get('legacy'))
        for candidate in (
            node.get('rest_id'),
            node.get('user_id'),
            node.get('id_str'),
            leg.get('id_str'),
            leg.get('user_id_str'),
            node.get('id'),
        ):
            if candidate is None or isinstance(candidate, bool):
                continue
            s = str(candidate).strip()
            if s.isdigit():
                return s
            decoded_uid = _decode_relay_id(s, "User")
            if decoded_uid:
                return decoded_uid
    return None


def _unwrap_tweet_result(node):
    """Unwraps Twitter GraphQL tweet_results / tweetResult / TweetWithVisibilityResults wrappers into a tweet dict."""
    for _ in range(6):
        if not isinstance(node, dict):
            return None
        unwrapped = False
        for wkey in ('tweet_results', 'tweetResult', 'tweet_result', 'tweetResults'):
            wrapper = node.get(wkey)
            if isinstance(wrapper, dict):
                inner = wrapper.get('result') if isinstance(wrapper.get('result'), dict) else wrapper
                if inner is not node:
                    node = inner
                    unwrapped = True
                    break
        if unwrapped:
            continue
        if isinstance(node.get('result'), dict) and 'legacy' not in node and 'rest_id' not in node and 'details' not in node:
            node = node['result']
            continue
        if node.get('__typename') == 'TweetWithVisibilityResults' and isinstance(node.get('tweet'), dict):
            node = node['tweet']
            continue
        if isinstance(node.get('tweet'), dict) and 'legacy' not in node and 'details' not in node:
            node = node['tweet']
            continue
        break
    return _normalize_tweet_shape(node) if isinstance(node, dict) else None


def _normalize_tweet_shape(t):
    """
    Normalizes X's newer GraphQL tweet shapes (e.g. 'ProfileBestProduct-Timeline' used by
    SociaVault /twitter/user-tweets-all) into the classic `legacy` layout. In newer shapes,
    text/dates can live under `details` / `core` / `content` / `note_tweet`, metrics under
    `counts` / `engagement` / `public_metrics`, views under `view_count_info` / `views`,
    and the ID may be a Base64 Relay ID (`VHdlZXQ6...` -> `Tweet:<id>`).
    """
    if not isinstance(t, dict):
        return t
    details = _safe_dict(t.get('details'))
    counts = (
        _safe_dict(t.get('counts'))
        or _safe_dict(t.get('engagement'))
        or _safe_dict(t.get('public_metrics'))
    )
    core = _safe_dict(t.get('core'))
    content_obj = _safe_dict(t.get('content'))
    note = _safe_dict(_safe_dict(_safe_dict(t.get('note_tweet')).get('note_tweet_results')).get('result'))
    view_info = _safe_dict(t.get('view_count_info')) or _safe_dict(t.get('views'))
    decoded_tid = _decode_relay_id(t.get('id'), "Tweet")

    if not (details or counts or note or view_info or decoded_tid or core.get('full_text') or core.get('text') or content_obj.get('text')):
        return t
    legacy = dict(_safe_dict(t.get('legacy')))

    def _set_default(key, *vals):
        if legacy.get(key) not in (None, ''):
            return
        for v in vals:
            if v not in (None, ''):
                legacy[key] = v
                return

    note_text = note.get('text') if note else None
    _set_default(
        'full_text',
        note_text,
        details.get('full_text'),
        details.get('text'),
        core.get('full_text'),
        core.get('text'),
        content_obj.get('full_text'),
        content_obj.get('text'),
        t.get('full_text'),
        t.get('text'),
    )
    _set_default(
        'created_at',
        details.get('created_at_ms'),
        details.get('created_at'),
        details.get('created_at_secs'),
        core.get('created_at_ms'),
        core.get('created_at'),
        t.get('created_at_ms'),
        t.get('created_at'),
    )
    _set_default('favorite_count', counts.get('favorite_count'), counts.get('like_count'), counts.get('likes'))
    _set_default('retweet_count', counts.get('retweet_count'), counts.get('retweets'))
    _set_default('reply_count', counts.get('reply_count'), counts.get('replies'))
    _set_default('quote_count', counts.get('quote_count'), counts.get('quotes'))
    _set_default('bookmark_count', counts.get('bookmark_count'), counts.get('bookmarks'))
    _set_default('views_count', view_info.get('count'), counts.get('view_count'), counts.get('views'), t.get('view_count'))
    _set_default('id_str', t.get('rest_id'), details.get('id_str'), decoded_tid)
    normalized = dict(t)
    if decoded_tid and not normalized.get('rest_id'):
        normalized['rest_id'] = decoded_tid
    normalized['legacy'] = legacy
    return normalized


_NON_TWEET_TYPENAMES = {
    'Timeline',
    'User',
    'TimelineCursor',
    'TimelineTimelineCursor',
    'TimelineTimelineModule',
    'TweetTombstone',
    'TweetUnavailable',
}

_TWEET_SIGNAL_KEYS = (
    'full_text',
    'text',
    'created_at',
    'favorite_count',
    'likes',
    'retweet_count',
    'retweets',
    'reply_count',
    'replies',
    'bookmark_count',
    'bookmarks',
    'views_count',
    'conversation_id_str',
)


def _extract_tweet_id_str(t):
    """Extracts a tweet's canonical ID string, decoding Relay `Tweet:<id>` IDs and rejecting Timeline/User IDs."""
    if not isinstance(t, dict):
        return None
    leg = _safe_dict(t.get('legacy'))
    details = _safe_dict(t.get('details'))
    for candidate in (
        leg.get('id_str'),
        t.get('rest_id'),
        t.get('id_str'),
        details.get('id_str'),
        leg.get('id'),
        t.get('id'),
    ):
        if candidate is None or isinstance(candidate, bool):
            continue
        s = str(candidate).strip()
        if not s:
            continue
        decoded_tid = _decode_relay_id(s, "Tweet")
        if decoded_tid:
            return decoded_tid
        # Reject base64 GraphQL container IDs like "VGltZWxpbmU6..." ("Timeline:...") or "VXNlcjo..." ("User:...")
        if s.startswith(('VGltZWxpbmU', 'VXNlcjo', 'Tm90ZVR3ZWV0')) or ':' in s or ' ' in s:
            continue
        return s
    return None


def _is_valid_tweet_dict(t):
    if not isinstance(t, dict):
        return False
    if t.get('__typename') in _NON_TWEET_TYPENAMES:
        return False
    if 'instructions' in t or 'entries' in t or 'cursorType' in t:
        return False
    tid = _extract_tweet_id_str(t)
    if not tid:
        return False
    leg = _safe_dict(t.get('legacy'))
    # Reject bare user profile objects that lack tweet content/metrics
    if not leg and 'followers_count' in t and not any(k in t for k in ('full_text', 'text', 'favorite_count', 'likes', 'retweet_count', 'reply_count')):
        return False
    # Require at least one real tweet field on legacy or top-level so GraphQL container objects are never treated as tweets
    if any(k in leg for k in _TWEET_SIGNAL_KEYS) or any(k in t for k in _TWEET_SIGNAL_KEYS):
        return True
    return False


def _extract_twitter_instructions(t_data):
    """
    Recursively locates GraphQL timeline `instructions` across any SociaVault
    /twitter/user-tweets-all nesting depth (lists or dict-indexed maps).
    """
    if not isinstance(t_data, (dict, list)):
        return None
    collected = []

    def _walk(node, depth=0):
        if depth > 12:
            return
        if isinstance(node, dict):
            ins = node.get('instructions')
            if isinstance(ins, (list, dict)) and ins:
                items = _extract_items(ins)
                if items:
                    collected.extend(items)
                    return
            for key, val in node.items():
                if key in ('quoted_status_result', 'retweeted_status_result', 'core', 'legacy', 'entities'):
                    continue
                if isinstance(val, (dict, list)):
                    _walk(val, depth + 1)
        elif isinstance(node, list):
            for val in node:
                if isinstance(val, (dict, list)):
                    _walk(val, depth + 1)

    _walk(t_data)
    return collected if collected else None


def _find_tweet_results_recursive(obj):
    """Fallback recursive scanner for tweet_results / tweetResult / Tweet nodes in unfamiliar GraphQL shapes."""
    found = []
    seen_ids = set()

    def _walk(node, depth=0):
        if depth > 16:
            return
        if isinstance(node, dict):
            entry_id = str(node.get('entryId') or node.get('entry_id') or '')
            if entry_id.startswith(('cursor-', 'promoted-tweet-', 'who-to-follow-', 'who-to-subscribe-')):
                return
            for wrapper_key in ('tweet_results', 'tweetResult', 'tweet_result', 'tweetResults'):
                if isinstance(node.get(wrapper_key), dict):
                    t = _unwrap_tweet_result(node[wrapper_key])
                    if t and _is_valid_tweet_dict(t):
                        tid = _extract_tweet_id_str(t)
                        if tid and tid not in seen_ids:
                            seen_ids.add(tid)
                            found.append(t)
                    return
            if node.get('__typename') in ('Tweet', 'TweetWithVisibilityResults'):
                t = _unwrap_tweet_result(node)
                if t and _is_valid_tweet_dict(t):
                    tid = _extract_tweet_id_str(t)
                    if tid and tid not in seen_ids:
                        seen_ids.add(tid)
                        found.append(t)
                return
            for key, val in node.items():
                if key in ('quoted_status_result', 'retweeted_status_result', 'core', 'legacy', 'entities', 'user_results', 'user_result'):
                    continue
                if isinstance(val, (dict, list)):
                    _walk(val, depth + 1)
        elif isinstance(node, list):
            for val in node:
                if isinstance(val, (dict, list)):
                    _walk(val, depth + 1)

    _walk(obj)
    return found


def _first_timeline_entry_preview(tweets_resp, limit=1500):
    """Returns a compact repr of the first non-cursor timeline entry (minus tracking noise) for diagnostics."""
    try:
        t_data = tweets_resp.get('data') if isinstance(tweets_resp, dict) else tweets_resp
        instructions = _extract_twitter_instructions(t_data) or []
        for ins in instructions:
            if not isinstance(ins, dict):
                continue
            candidates = _extract_items(ins.get('entries')) if ins.get('entries') else []
            if isinstance(ins.get('entry'), dict):
                candidates.append(ins['entry'])
            for entry in candidates:
                if str(entry.get('entryId') or entry.get('entry_id') or '').startswith('cursor-'):
                    continue

                def _strip(node, depth=0):
                    if depth > 8:
                        return '...'
                    if isinstance(node, dict):
                        return {
                            k: _strip(v, depth + 1)
                            for k, v in node.items()
                            if k not in ('client_event_info', 'feedbackInfo', 'controller_data', 'entities', 'extended_entities')
                        }
                    if isinstance(node, list):
                        return [_strip(v, depth + 1) for v in node[:3]]
                    return node

                return repr(_strip(entry))[:limit]
        return None
    except Exception as exc:  # pragma: no cover - diagnostics only
        return f'<preview failed: {exc}>'


def _extract_twitter_items(tweets_resp):
    """
    Extracts valid, deduplicated tweet dicts from either:
      - SociaVault /twitter/user-tweets-all (GraphQL timeline instructions; list or dict-indexed)
      - SociaVault /twitter/user-tweets (flat tweets/timeline/items list or dict)
    """
    if not tweets_resp:
        return []
    t_data = tweets_resp.get('data') if isinstance(tweets_resp, dict) else tweets_resp

    # 1. GraphQL timeline instructions (user-tweets-all, any nesting depth)
    instructions = _extract_twitter_instructions(t_data)
    if instructions is not None:
        tweets = []
        seen_ids = set()
        for ins in instructions:
            if not isinstance(ins, dict):
                continue
            entries = []
            if ins.get('entries'):
                entries.extend(_extract_items(ins.get('entries')))
            if isinstance(ins.get('entry'), dict):
                entries.append(ins['entry'])
            if ins.get('moduleItems'):
                entries.extend(_extract_items(ins.get('moduleItems')))
            if ins.get('module_items'):
                entries.extend(_extract_items(ins.get('module_items')))
            add_entries = _safe_dict(ins.get('addEntries')) or _safe_dict(ins.get('add_entries'))
            if add_entries.get('entries'):
                entries.extend(_extract_items(add_entries.get('entries')))

            for entry in entries:
                if not isinstance(entry, dict):
                    continue
                entry_id = str(entry.get('entryId') or entry.get('entry_id') or '')
                if entry_id.startswith(('cursor-', 'promoted-tweet-', 'who-to-follow-', 'who-to-subscribe-')):
                    continue
                entry_tweet_id_hint = None
                if entry_id.startswith('tweet-'):
                    suffix = entry_id.split('tweet-', 1)[1].strip()
                    if suffix.isdigit():
                        entry_tweet_id_hint = suffix
                content = _safe_dict(entry.get('content'))
                item_contents = []
                for ic_key in ('itemContent', 'item_content', 'content'):
                    if isinstance(content.get(ic_key), dict):
                        item_contents.append(content[ic_key])
                if isinstance(entry.get('item'), dict):
                    entry_item = entry['item']
                    for ic_key in ('itemContent', 'item_content', 'content'):
                        if isinstance(entry_item.get(ic_key), dict):
                            item_contents.append(entry_item[ic_key])
                    if entry_item.get('__typename') == 'TimelineTweet':
                        item_contents.append(entry_item)
                if content.get('__typename') == 'TimelineTweet':
                    item_contents.append(content)
                for items_key in ('items', 'module_items', 'moduleItems'):
                    if content.get(items_key):
                        for sub in _extract_items(content.get(items_key)):
                            sub_item = _safe_dict(sub.get('item')) or sub
                            for ic_key in ('itemContent', 'item_content', 'content'):
                                if isinstance(sub_item.get(ic_key), dict):
                                    item_contents.append(sub_item[ic_key])
                            if sub_item.get('__typename') == 'TimelineTweet':
                                item_contents.append(sub_item)

                for ic in item_contents:
                    t = _unwrap_tweet_result(ic)
                    if isinstance(t, dict) and entry_tweet_id_hint and not _extract_tweet_id_str(t):
                        t = dict(t)
                        t['rest_id'] = entry_tweet_id_hint
                        t = _normalize_tweet_shape(t)
                    if t and _is_valid_tweet_dict(t):
                        tid = _extract_tweet_id_str(t)
                        if tid and tid in seen_ids:
                            continue
                        if tid:
                            seen_ids.add(tid)
                        tweets.append(t)
        if tweets:
            return tweets

    # 2. Recursive GraphQL tweet_results / tweetResult scan (catches non-standard timeline wrappers)
    recursive_tweets = _find_tweet_results_recursive(t_data)
    if recursive_tweets:
        return recursive_tweets

    # 3. Flat tweets / timeline / items list or dict (user-tweets fallback)
    raw_items = None
    if isinstance(t_data, dict):
        raw_items = t_data.get('tweets') or t_data.get('timeline') or t_data.get('items')
        if raw_items is None and isinstance(t_data.get('data'), (dict, list)):
            raw_items = t_data['data']
        if raw_items is None:
            raw_items = t_data
    elif isinstance(t_data, list):
        raw_items = t_data

    tweets = []
    seen_ids = set()
    for item in (_extract_items(raw_items) if raw_items else []):
        entry_id = str(item.get('entryId') or '')
        if item.get('cursorType') or entry_id.startswith(('cursor-', 'promoted-tweet-', 'who-to-follow-', 'who-to-subscribe-')):
            continue
        t = _unwrap_tweet_result(item) or item
        if _is_valid_tweet_dict(t):
            tid = _extract_tweet_id_str(t)
            if tid and tid in seen_ids:
                continue
            if tid:
                seen_ids.add(tid)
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

    def _record_platform_error(self, global_inf: GlobalInfluencer, message: str) -> None:
        """Appends a sanitized platform-specific fetch error onto GlobalInfluencer and linked Influencers."""
        if not message:
            return
        # Strip internal URLs or env-var hints before exposing in user-facing last_fetch_error
        safe_msg = str(message).strip()
        if any(tok in safe_msg.lower() for tok in ('http://', 'https://', 'sociavault', '.env', 'api_key', 'traceback')):
            prefix = safe_msg.split(':', 1)[0].strip() if ':' in safe_msg else 'Platform'
            safe_msg = f"{prefix}: Unable to fetch public profile data. Please verify the handle is public and try again."
        safe_msg = safe_msg[:300]
        existing = (global_inf.last_fetch_error or '').strip()
        if existing and safe_msg not in existing:
            combined = f"{existing} | {safe_msg}"
        else:
            combined = safe_msg
        global_inf.last_fetch_error = combined
        global_inf.save(update_fields=['last_fetch_error'])
        Influencer.objects.filter(global_influencer=global_inf).update(last_fetch_error=combined)

    def _replace_organic_benchmarks(self, global_inf: GlobalInfluencer, platform: str, rows: list[dict]) -> list[OrganicBenchmark]:
        """
        Atomically replaces OrganicBenchmark rows for a platform with the latest deduplicated posts.
        Removes both global-linked and legacy influencer-linked rows so re-fetches never duplicate posts.
        If `rows` is empty, existing benchmarks are preserved.
        """
        if not rows:
            return []
        unique_rows = []
        seen_urls = set()
        for row in rows:
            url = (row.get('post_url') or '').strip()
            if url and url in seen_urls:
                continue
            if url:
                seen_urls.add(url)
            unique_rows.append(row)
        if not unique_rows:
            return []

        created_benchmarks = []
        with transaction.atomic():
            OrganicBenchmark.objects.filter(
                Q(global_influencer=global_inf) | Q(influencer__global_influencer=global_inf),
                platform=platform,
            ).delete()
            for row in unique_rows:
                created_benchmarks.append(
                    OrganicBenchmark.objects.create(
                        global_influencer=global_inf,
                        platform=platform,
                        **row,
                    )
                )
        return created_benchmarks

    def _enqueue_latest_comment_analysis(self, created_benchmarks: list[OrganicBenchmark]) -> None:
        if not created_benchmarks:
            return
        try:
            latest_with_comments = next((b for b in created_benchmarks if b.comments_count > 0), created_benchmarks[0])
            from tasks.sentiment_tasks import analyze_organic_post_comments_task
            analyze_organic_post_comments_task.delay(latest_with_comments.id)
        except Exception as err:
            logger.warning(f"Could not enqueue organic comment analysis task: {err}")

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
                last_fetch_error=global_inf.last_fetch_error,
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
                self._record_platform_error(global_inf, f"Instagram (@{handle}): {err_text}")
                existing_pm = PlatformMetrics.objects.filter(global_influencer=global_inf, platform='IG').first()
                if existing_pm and existing_pm.raw_api_response:
                    logger.info(f"Using stored raw_api_response for @{handle} Instagram")
                    profile_data = existing_pm.raw_api_response
                    used_cached_profile = True

            if not profile_data or (isinstance(profile_data, dict) and profile_data.get('success') is False):
                err_msg = profile_data.get('error') or profile_data.get('message') if isinstance(profile_data, dict) else 'Empty response'
                logger.warning(f"No Instagram profile returned for @{handle}: {err_msg}")
                if isinstance(profile_data, dict) and profile_data.get('success') is False:
                    self._record_platform_error(global_inf, f"Instagram (@{handle}): {err_msg}")
                return False

            # Robust extraction of user dictionary
            user = profile_data
            if isinstance(profile_data.get('data'), dict):
                sub = profile_data['data']
                if isinstance(sub.get('data'), dict) and isinstance(sub['data'].get('user'), dict):
                    user = sub['data']['user']
                elif isinstance(sub.get('user'), dict):
                    user = sub['user']
                else:
                    user = sub
            elif isinstance(profile_data.get('user'), dict):
                user = profile_data['user']

            # Extract followers count (never fall back to edge_follow, which is following count)
            followers = _safe_int(
                _safe_dict(user.get('edge_followed_by')).get('count')
                or user.get('follower_count')
                or user.get('followers_count')
                or user.get('followers')
                or 0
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
            timeline_media = _safe_dict(user.get('edge_owner_to_timeline_media'))
            edges = timeline_media.get('edges')
            if edges:
                for item in _extract_items(edges):
                    node = item.get('node')
                    posts.append(node if isinstance(node, dict) else item)

            if not posts:
                for item in _extract_items(user.get('posts') or user.get('recent_posts') or profile_data.get('posts')):
                    node = item.get('node')
                    posts.append(node if isinstance(node, dict) else item)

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
                        if isinstance(resp_data, dict) and isinstance(resp_data.get('data'), dict):
                            resp_data = resp_data['data']
                        if isinstance(resp_data, dict):
                            tm = _safe_dict(resp_data.get('edge_owner_to_timeline_media'))
                            raw_edges = (
                                tm.get('edges')
                                or resp_data.get('edges')
                                or resp_data.get('posts')
                                or resp_data.get('items')
                                or (resp_data if _is_numeric_indexed_dict(resp_data) else None)
                            )
                        else:
                            raw_edges = resp_data
                        for item in (_extract_items(raw_edges) if raw_edges else []):
                            node = item.get('node')
                            candidate = node if isinstance(node, dict) else item
                            if isinstance(candidate, dict) and (
                                candidate.get('shortcode')
                                or candidate.get('code')
                                or candidate.get('taken_at')
                                or candidate.get('taken_at_timestamp')
                                or candidate.get('like_count') is not None
                                or candidate.get('edge_media_preview_like') is not None
                            ):
                                posts.append(candidate)
                except Exception as p_err:
                    logger.warning(f"Could not fetch separate IG posts for @{handle}: {p_err}")

            def _ig_post_date(p):
                return _parse_aware_datetime(
                    p.get('taken_at_timestamp') or p.get('taken_at') or p.get('timestamp') or p.get('created_at')
                )

            def _ig_post_id(p):
                return p.get('shortcode') or p.get('code') or p.get('id') or p.get('pk') or p.get('url') or p.get('post_url')

            latest_posts = _dedupe_and_limit_latest(posts, _ig_post_id, _ig_post_date, limit=LATEST_BENCHMARK_POSTS_LIMIT)

            posts_count = len(latest_posts)
            likes_total = 0
            comments_total = 0
            shares_total = 0
            saves_total = 0
            views_total = 0
            benchmark_rows = []

            for p in latest_posts:
                p_likes = _safe_int(
                    _safe_dict(p.get('edge_media_preview_like')).get('count')
                    or _safe_dict(p.get('edge_liked_by')).get('count')
                    or p.get('like_count')
                    or p.get('likes')
                )
                p_comments = _safe_int(
                    _safe_dict(p.get('edge_media_to_comment')).get('count')
                    or _safe_dict(p.get('edge_media_to_parent_comment')).get('count')
                    or p.get('comment_count')
                    or p.get('comments')
                )
                p_shares = _safe_int(p.get('reshare_count') or p.get('shares') or p.get('share_count'))
                p_saves = _safe_int(p.get('saves') or p.get('saved_count') or p.get('save_count'))
                p_views = _safe_int(
                    p.get('video_play_count')
                    or p.get('video_view_count')
                    or p.get('ig_play_count')
                    or p.get('play_count')
                    or p.get('views')
                )
                if p_views == 0 and (p_likes + p_comments) > 0:
                    p_views = int((p_likes + p_comments) * 5)

                likes_total += p_likes
                comments_total += p_comments
                shares_total += p_shares
                saves_total += p_saves
                views_total += p_views

                shortcode = p.get('shortcode') or p.get('code')
                p_url = f"https://www.instagram.com/p/{shortcode}/" if shortcode else (p.get('url') or p.get('post_url') or f"https://www.instagram.com/{handle}/")
                p_date = _ig_post_date(p)

                # Extract caption text
                caption_edges = p.get('edge_media_to_caption')
                caption_text = ''
                if isinstance(caption_edges, dict):
                    edges_list = _extract_items(caption_edges.get('edges') or caption_edges)
                    if edges_list:
                        caption_text = _safe_dict(edges_list[0].get('node')).get('text') or ''
                elif isinstance(caption_edges, list) and caption_edges:
                    caption_text = _safe_dict(caption_edges[0].get('node')).get('text') or ''
                if not caption_text:
                    raw_caption = p.get('caption')
                    if isinstance(raw_caption, dict):
                        caption_text = raw_caption.get('text') or ''
                    elif isinstance(raw_caption, str):
                        caption_text = raw_caption
                if not caption_text:
                    caption_text = p.get('text') or ''

                benchmark_rows.append({
                    'post_url': p_url,
                    'views': p_views,
                    'likes': p_likes,
                    'comments_count': p_comments,
                    'shares': p_shares,
                    'saves': p_saves,
                    'reposts': 0,
                    'engagement_total': p_likes + p_comments + p_shares + p_saves,
                    'post_text': caption_text,
                    'post_created_at': p_date,
                })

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

            created_benchmarks = self._replace_organic_benchmarks(global_inf, 'IG', benchmark_rows)
            self._enqueue_latest_comment_analysis(created_benchmarks)

        except Exception as e:
            logger.error(f"SociaVault IG error for @{handle}: {e}")
            self._record_platform_error(global_inf, f"Instagram (@{handle}): {e}")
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
                self._record_platform_error(global_inf, f"TikTok (@{handle}): {err_text}")
                existing_pm = PlatformMetrics.objects.filter(global_influencer=global_inf, platform='TT').first()
                if existing_pm and existing_pm.raw_api_response:
                    logger.info(f"Using stored raw_api_response for @{handle} TikTok")
                    profile_data = existing_pm.raw_api_response
                    used_cached_profile = True

            if not profile_data or (isinstance(profile_data, dict) and profile_data.get('success') is False):
                err_msg = profile_data.get('error') or profile_data.get('message') if isinstance(profile_data, dict) else 'Empty response'
                logger.warning(f"No TikTok profile returned for @{handle}: {err_msg}")
                if isinstance(profile_data, dict) and profile_data.get('success') is False:
                    self._record_platform_error(global_inf, f"TikTok (@{handle}): {err_msg}")
                return False

            d = profile_data.get('data') if isinstance(profile_data.get('data'), dict) else profile_data
            stats = _safe_dict(d.get('stats')) or _safe_dict(d.get('statsV2'))
            tt_user = _safe_dict(d.get('user'))
            followers = _safe_int(
                stats.get('followerCount')
                or d.get('followerCount')
                or d.get('followers')
                or 0
            )

            avatar = (
                tt_user.get('avatarLarger') or
                tt_user.get('avatarThumb') or
                d.get('avatar') or
                d.get('avatarLarger') or
                d.get('avatarMedium')
            )
            if not (used_cached_profile and is_stored_avatar_ref(global_inf.avatar_url)):
                self._persist_avatar_for_run(global_inf, avatar)

            if update_display_name and not used_cached_profile:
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
                    raw_vids = (
                        v_data.get('aweme_list')
                        or v_data.get('itemList')
                        or v_data.get('videos')
                        or v_data.get('items')
                        or v_data.get('posts')
                        or (v_data if _is_numeric_indexed_dict(v_data) else None)
                    ) if isinstance(v_data, dict) else v_data
                    videos = [
                        item for item in (_extract_items(raw_vids) if raw_vids else [])
                        if not ('uniqueId' in item and 'followerCount' in _safe_dict(item.get('stats', item)))
                        and any(
                            k in item for k in (
                                'aweme_id', 'desc', 'video', 'stats', 'statsV2',
                                'play_count', 'playCount', 'digg_count', 'diggCount',
                                'share_url', 'createTimeISO',
                            )
                        )
                        and 'secUid' not in item
                    ]
            except Exception as v_err:
                logger.warning(f"Could not fetch TikTok videos for @{handle}: {v_err}")

            if not videos:
                raw_items = d.get('itemList') or d.get('aweme_list') or d.get('videos') or d.get('items')
                videos = [
                    item for item in (_extract_items(raw_items) if raw_items else [])
                    if 'secUid' not in item
                ]

            def _tt_video_date(v):
                return _parse_aware_datetime(
                    v.get('create_time') or v.get('createTimeISO') or v.get('createTime') or v.get('created_at')
                )

            def _tt_video_id(v):
                return v.get('aweme_id') or v.get('id') or v.get('share_url') or v.get('url')

            latest_videos = _dedupe_and_limit_latest(videos, _tt_video_id, _tt_video_date, limit=LATEST_BENCHMARK_POSTS_LIMIT)

            posts_count = len(latest_videos)
            likes_total = 0
            comments_total = 0
            views_total = 0
            shares_total = 0
            saves_total = 0
            benchmark_rows = []

            for v in latest_videos:
                st = _safe_dict(v.get('statistics')) or _safe_dict(v.get('stats')) or v
                v_likes = _safe_int(st.get('digg_count') or st.get('diggCount') or st.get('likes'))
                v_comments = _safe_int(st.get('comment_count') or st.get('commentCount') or st.get('comments'))
                v_views = _safe_int(st.get('play_count') or st.get('playCount') or st.get('views'))
                v_shares = _safe_int(st.get('share_count') or st.get('shareCount') or st.get('shares'))
                v_saves = _safe_int(st.get('collect_count') or st.get('collectCount') or st.get('saves'))
                if v_views == 0 and (v_likes + v_comments) > 0:
                    v_views = int((v_likes + v_comments) * 4.5)

                likes_total += v_likes
                comments_total += v_comments
                views_total += v_views
                shares_total += v_shares
                saves_total += v_saves

                v_id = v.get('aweme_id') or v.get('id')
                v_url = v.get('share_url') or v.get('url') or (f"https://www.tiktok.com/@{handle}/video/{v_id}" if v_id else f"https://www.tiktok.com/@{handle}")
                v_date = _tt_video_date(v)

                benchmark_rows.append({
                    'post_url': v_url,
                    'views': v_views,
                    'likes': v_likes,
                    'comments_count': v_comments,
                    'shares': v_shares,
                    'saves': v_saves,
                    'reposts': 0,
                    'engagement_total': v_likes + v_comments + v_shares + v_saves,
                    'post_text': v.get('desc') or v.get('title') or v.get('text') or '',
                    'post_created_at': v_date,
                })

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

            created_benchmarks = self._replace_organic_benchmarks(global_inf, 'TT', benchmark_rows)
            self._enqueue_latest_comment_analysis(created_benchmarks)

        except Exception as e:
            logger.error(f"SociaVault TikTok error for @{handle}: {e}")
            self._record_platform_error(global_inf, f"TikTok (@{handle}): {e}")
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
            cached_profile_data = None
            existing_pm = PlatformMetrics.objects.filter(global_influencer=global_inf, platform='X').first()
            if existing_pm and existing_pm.raw_api_response:
                logger.info(f"Using stored raw_api_response for @{handle} Twitter")
                profile_data = existing_pm.raw_api_response
                cached_profile_data = existing_pm.raw_api_response
                used_cached_profile = True

            rest_id = _extract_twitter_rest_id(profile_data, expected_handle=handle)
            profile_fetch_attempted = False
            if not rest_id:
                # Cached profile belonged to a different handle or lacked rest_id; do not reuse stale payload
                profile_data = None
                cached_profile_data = None
                used_cached_profile = False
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
                    self._record_platform_error(global_inf, f"Twitter Profile (@{handle}): {err_text}")

            # 1. Fetch chronological timeline via /twitter/user-tweets-all when rest_id is available,
            #    falling back to /twitter/user-tweets if needed.
            logger.info(
                "Twitter @%s: resolved rest_id=%s (cached_profile=%s)",
                handle,
                rest_id,
                used_cached_profile,
            )
            tweets = []
            if rest_id:
                try:
                    tweets_resp = sociavault_client.get_twitter_user_tweets_all(
                        rest_id,
                        global_influencer=global_inf,
                        cost_category=ApiCostLog.CostCategories.SOCIAVAULT_POSTS
                    )
                    tweets = _extract_twitter_items(tweets_resp)
                    if tweets:
                        sample_dates = [
                            (_safe_dict(t.get('legacy')).get('created_at') or t.get('created_at'))
                            for t in tweets[:5]
                        ]
                        logger.info(
                            "Twitter @%s: user-tweets-all returned %d tweets (sample dates=%s)",
                            handle,
                            len(tweets),
                            sample_dates,
                        )
                    else:
                        top_keys = list(tweets_resp.keys()) if isinstance(tweets_resp, dict) else type(tweets_resp).__name__
                        data_obj = tweets_resp.get('data') if isinstance(tweets_resp, dict) else None
                        data_keys = list(data_obj.keys()) if isinstance(data_obj, dict) else None
                        data_err = data_obj.get('error') if isinstance(data_obj, dict) else None
                        first_entry = _first_timeline_entry_preview(tweets_resp)
                        logger.warning(
                            "Twitter @%s: user-tweets-all (rest_id=%s) yielded 0 tweets; top_keys=%s data_keys=%s data_error=%r first_entry=%s",
                            handle,
                            rest_id,
                            top_keys,
                            data_keys,
                            data_err,
                            first_entry,
                        )
                except Exception as t_err:
                    logger.warning(f"Twitter user-tweets-all failed for @{handle} (rest_id={rest_id}), falling back: {t_err}")

                # A cached rest_id can be stale (handle re-assigned / wrong account cached). If the timeline
                # came back empty while using a cached profile, refresh the profile once and retry.
                if not tweets and used_cached_profile:
                    try:
                        fresh_profile = sociavault_client.get_twitter_profile(
                            handle,
                            global_influencer=global_inf,
                            cost_category=ApiCostLog.CostCategories.SOCIAVAULT_PROFILE
                        )
                        fresh_rest_id = _extract_twitter_rest_id(fresh_profile, expected_handle=handle)
                        if fresh_profile and not (isinstance(fresh_profile, dict) and fresh_profile.get('success') is False):
                            profile_data = fresh_profile
                            used_cached_profile = False
                        if fresh_rest_id and fresh_rest_id != rest_id:
                            logger.warning(
                                "Twitter @%s: cached rest_id=%s was stale; retrying user-tweets-all with fresh rest_id=%s",
                                handle,
                                rest_id,
                                fresh_rest_id,
                            )
                            rest_id = fresh_rest_id
                            tweets_resp = sociavault_client.get_twitter_user_tweets_all(
                                rest_id,
                                global_influencer=global_inf,
                                cost_category=ApiCostLog.CostCategories.SOCIAVAULT_POSTS
                            )
                            tweets = _extract_twitter_items(tweets_resp)
                    except Exception as retry_err:
                        logger.warning(f"Twitter @{handle}: fresh profile retry failed: {retry_err}")
            else:
                p_keys = list(profile_data.keys()) if isinstance(profile_data, dict) else type(profile_data).__name__
                pd_keys = (
                    list(profile_data['data'].keys())
                    if isinstance(profile_data, dict) and isinstance(profile_data.get('data'), dict)
                    else None
                )
                logger.warning(
                    "Twitter @%s: no rest_id found in profile payload (top_keys=%s data_keys=%s); skipping user-tweets-all",
                    handle,
                    p_keys,
                    pd_keys,
                )

            if not tweets:
                logger.warning(
                    "Twitter @%s: falling back to /twitter/user-tweets (popular/non-chronological tweets)",
                    handle,
                )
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
                    self._record_platform_error(global_inf, f"Twitter (@{handle}): {err_text}")

            # Do not overwrite existing PlatformMetrics with zeros or wipe benchmarks when live fetch returned nothing
            profile_failed = isinstance(profile_data, dict) and profile_data.get('success') is False
            has_fresh_profile = (not used_cached_profile) and bool(profile_data) and not profile_failed
            if not has_fresh_profile and not tweets:
                err_msg = (profile_data.get('error') or profile_data.get('message')) if isinstance(profile_data, dict) else None
                err_msg = err_msg or 'SociaVault returned no recent public tweets for this account'
                logger.warning(f"No fresh Twitter profile or tweets returned for @{handle}: {err_msg}")
                if profile_failed:
                    self._record_platform_error(global_inf, f"Twitter (@{handle}): {err_msg}")
                return False

            # 2. Extract followers, avatar, and official name from matching tweet author or profile endpoint
            followers = 0
            avatar = None
            official_name = None
            handle_lower = handle.lstrip('@').strip().lower()

            if tweets:
                matched_user_tuple = None
                fallback_user_tuple = None
                for t in tweets:
                    core = _safe_dict(t.get('core'))
                    user_results = _safe_dict(core.get('user_results')) or _safe_dict(core.get('user_result')) or _safe_dict(t.get('user_results')) or _safe_dict(t.get('author'))
                    user_res = _safe_dict(user_results.get('result')) or user_results
                    user_leg = _safe_dict(user_res.get('legacy')) or _safe_dict(t.get('user'))
                    user_core = _safe_dict(user_res.get('core'))
                    rel_counts = _safe_dict(user_res.get('relationship_counts'))
                    t_screen = (
                        user_leg.get('screen_name')
                        or user_core.get('screen_name')
                        or user_res.get('screen_name')
                    )
                    t_followers = _safe_int(
                        user_leg.get('followers_count')
                        or rel_counts.get('followers')
                        or rel_counts.get('followers_count')
                        or user_res.get('followers_count')
                        or user_res.get('sub_count')
                    )
                    user_avatar_obj = _safe_dict(user_res.get('avatar'))
                    t_avatar = user_leg.get('profile_image_url_https') or user_avatar_obj.get('image_url')
                    t_name = user_leg.get('name') or user_core.get('name') or user_res.get('name')
                    if t_followers > 0 or t_avatar or t_name:
                        if fallback_user_tuple is None:
                            fallback_user_tuple = (t_followers, t_avatar, t_name)
                        if t_screen and str(t_screen).lstrip('@').strip().lower() == handle_lower:
                            matched_user_tuple = (t_followers, t_avatar, t_name)
                            break
                chosen = matched_user_tuple or fallback_user_tuple
                if chosen:
                    followers, avatar, official_name = chosen

            # Refresh profile if followers could not be extracted from tweets and we only have cached/no profile
            if followers == 0 and (not profile_data or used_cached_profile) and not profile_fetch_attempted:
                try:
                    live_profile = sociavault_client.get_twitter_profile(
                        handle,
                        global_influencer=global_inf,
                        cost_category=ApiCostLog.CostCategories.SOCIAVAULT_PROFILE
                    )
                    if live_profile:
                        profile_data = live_profile
                        used_cached_profile = False
                except Exception as api_err:
                    err_text = str(api_err)
                    logger.warning(f"SociaVault Twitter profile fetch failed for @{handle}: {api_err}")
                    self._record_platform_error(global_inf, f"Twitter Profile (@{handle}): {err_text}")
                    if not profile_data and cached_profile_data:
                        profile_data = cached_profile_data
                        used_cached_profile = True

            if profile_data:
                for node in _unwrap_twitter_user(profile_data):
                    leg = _safe_dict(node.get('legacy'))
                    rel_counts = _safe_dict(node.get('relationship_counts'))
                    counts_obj = _safe_dict(node.get('counts'))
                    if followers == 0:
                        followers = _safe_int(
                            leg.get('followers_count')
                            or rel_counts.get('followers')
                            or rel_counts.get('followers_count')
                            or counts_obj.get('followers_count')
                            or counts_obj.get('followers')
                            or node.get('followers_count')
                            or node.get('followers')
                            or node.get('sub_count')
                            or node.get('normal_followers_count')
                            or 0
                        )
                    if not avatar:
                        d_avatar_obj = _safe_dict(node.get('avatar'))
                        avatar = (
                            d_avatar_obj.get('image_url')
                            or leg.get('profile_image_url_https')
                            or node.get('profile_image_url_https')
                            or node.get('profile_image_url')
                        )
                    if not official_name and not used_cached_profile:
                        d_core = _safe_dict(node.get('core'))
                        official_name = leg.get('name') or d_core.get('name') or node.get('name')

            if update_display_name and official_name:
                name_updated = _apply_official_display_name(global_inf, official_name)

            if avatar:
                avatar = re.sub(r'_normal(\.[a-zA-Z0-9]+)$', r'_400x400\1', avatar)
                if not (used_cached_profile and is_stored_avatar_ref(global_inf.avatar_url)):
                    self._persist_avatar_for_run(global_inf, avatar)

            def _tweet_date(t):
                leg = _safe_dict(t.get('legacy')) or t
                return _parse_aware_datetime(
                    leg.get('created_at')
                    or t.get('created_at')
                    or leg.get('tweet_created_at')
                    or t.get('tweet_created_at')
                    or t.get('createdAt')
                    or t.get('date')
                    or t.get('timestamp')
                )

            def _tweet_id(t):
                return _extract_tweet_id_str(t)

            latest_tweets = _dedupe_and_limit_latest(tweets, _tweet_id, _tweet_date, limit=LATEST_BENCHMARK_POSTS_LIMIT)

            tweets_count = len(latest_tweets)
            likes_total = 0
            comments_total = 0
            retweets_total = 0
            saves_total = 0
            views_total = 0
            benchmark_rows = []

            for t in latest_tweets:
                leg = _safe_dict(t.get('legacy')) or t
                t_id = _tweet_id(t)

                likes = _safe_int(leg.get('favorite_count') or leg.get('likes'))
                replies = _safe_int(leg.get('reply_count') or leg.get('replies'))
                retweets = _safe_int(leg.get('retweet_count') or leg.get('retweets'))
                bookmarks = _safe_int(leg.get('bookmark_count') or leg.get('bookmarks'))
                views_val = leg.get('views_count') or (_safe_dict(t.get('views')).get('count') if isinstance(t.get('views'), dict) else t.get('views'))
                views = _safe_int(views_val)

                likes_total += likes
                comments_total += replies
                retweets_total += retweets
                saves_total += bookmarks
                views_total += views

                if not t_id:
                    continue

                bench_views = views
                if bench_views == 0 and (likes + replies + retweets) > 0:
                    bench_views = int((likes + replies + retweets) * 5)

                t_url = f"https://x.com/{handle}/status/{t_id}"
                t_date = _tweet_date(t)

                benchmark_rows.append({
                    'post_url': t_url,
                    'views': bench_views,
                    'likes': likes,
                    'comments_count': replies,
                    'shares': 0,
                    'saves': bookmarks,
                    'reposts': retweets,
                    'engagement_total': likes + replies + retweets + bookmarks,
                    'post_text': leg.get('full_text') or leg.get('text') or '',
                    'post_created_at': t_date,
                })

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

            created_benchmarks = self._replace_organic_benchmarks(global_inf, 'X', benchmark_rows)
            self._enqueue_latest_comment_analysis(created_benchmarks)

        except Exception as e:
            logger.error(f"SociaVault Twitter error for @{handle}: {e}")
            self._record_platform_error(global_inf, f"Twitter (@{handle}): {e}")
        return name_updated
