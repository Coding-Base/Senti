import math
from datetime import timedelta
from django.utils import timezone


DEFAULT_STALENESS_HOURS = 24


def get_influencer_staleness_hours() -> int:
    """
    Fetches the configured influencer staleness threshold from SystemConfig.
    Falls back to DEFAULT_STALENESS_HOURS (24) if not defined or invalid.
    """
    try:
        from apps.admin_panel.models import SystemConfig
        config = SystemConfig.objects.filter(key='INFLUENCER_STALENESS_HOURS').first()
        if config and config.value:
            val = int(config.value)
            if val > 0:
                return val
    except Exception:
        pass
    return DEFAULT_STALENESS_HOURS


def set_influencer_staleness_hours(hours: int, user=None) -> int:
    """
    Updates or creates the INFLUENCER_STALENESS_HOURS in SystemConfig.
    """
    from apps.admin_panel.models import SystemConfig, AdminAuditLog
    hours = max(1, int(hours))
    config, created = SystemConfig.objects.update_or_create(
        key='INFLUENCER_STALENESS_HOURS',
        defaults={
            'value': str(hours),
            'value_type': 'int',
            'description': 'Hours before an influencer profile is considered stale and automatically refreshed in background on access.',
            'updated_by': user if user and getattr(user, 'is_authenticated', False) else None,
        }
    )
    if user and getattr(user, 'is_authenticated', False):
        AdminAuditLog.log_action(
            admin_user=user,
            action=AdminAuditLog.Actions.CONFIG_CHANGE,
            entity_type='SystemConfig',
            entity_id=config.id,
            description=f"Set influencer staleness threshold to {hours} hours",
        )
    return hours


def format_age_display(dt) -> str:
    """
    Returns a human-readable age string for a timestamp, e.g.
    'Just now', '45m ago' / '45 minutes old', '3h ago' / '3 hours old', '2 days old', '3 weeks old'.
    """
    if not dt:
        return "Never scraped"
    
    now = timezone.now()
    diff = now - dt
    total_seconds = max(0, diff.total_seconds())

    if total_seconds < 60:
        return "Just now"
    minutes = int(total_seconds // 60)
    if minutes < 60:
        return f"{minutes} minute{'s' if minutes != 1 else ''} old"
    hours = int(total_seconds // 3600)
    if hours < 24:
        return f"{hours} hour{'s' if hours != 1 else ''} old"
    days = int(total_seconds // 86400)
    if days < 7:
        return f"{days} day{'s' if days != 1 else ''} old"
    weeks = int(days // 7)
    if weeks < 4:
        return f"{weeks} week{'s' if weeks != 1 else ''} old"
    months = int(days // 30)
    return f"{months} month{'s' if months != 1 else ''} old"


_SOCIAL_DOMAINS = (
    'instagram.com',
    'instagr.am',
    'tiktok.com',
    'vm.tiktok.com',
    'x.com',
    'twitter.com',
)


def _strip_domain_prefix(host: str) -> str:
    host = (host or '').strip().lower()
    if ':' in host:
        host = host.split(':', 1)[0]
    for prefix in ('www.', 'm.', 'mobile.'):
        if host.startswith(prefix):
            host = host[len(prefix):]
    return host


def _is_social_domain(host: str) -> bool:
    clean_host = _strip_domain_prefix(host)
    return any(
        clean_host == domain or clean_host.endswith(f'.{domain}')
        for domain in _SOCIAL_DOMAINS
    )


def sanitize_social_handle(raw_handle: str) -> str:
    """
    Cleans and normalizes a social media handle or URL string into a pure lowercase username.
    Handles:
      - Full URLs: 'https://instagram.com/cecewinans?utm_source=chatgpt.com' -> 'cecewinans'
      - Nested profile paths: 'https://x.com/LayiWasabi/status/123' -> 'layiwasabi'
      - TikTok URLs: 'https://www.tiktok.com/@MercyChinwo/video/123' -> 'mercychinwo'
      - Schemeless URLs: 'instagram.com/cecewinans', 'twitter.com/cecewinans' -> 'cecewinans'
      - Query params & fragments: 'cecewinans?utm_source=x#top' -> 'cecewinans'
      - Prefixes & case: '@CeCeWinans' -> 'cecewinans'
    """
    import re
    from urllib.parse import urlparse

    if not raw_handle:
        return ""

    val = str(raw_handle).strip()

    # Strip query parameters (?...) and hash fragments (#...)
    if '?' in val:
        val = val.split('?', 1)[0]
    if '#' in val:
        val = val.split('#', 1)[0]

    val = val.strip().rstrip('/')
    if not val:
        return ""

    # Parse URLs (with or without explicit http(s):// scheme)
    lower_val = val.lower()
    looks_like_url = (
        lower_val.startswith(('http://', 'https://', '//'))
        or '/' in val
        or _is_social_domain(val)
    )
    if looks_like_url:
        candidate = val
        if candidate.startswith('//'):
            candidate = f'https:{candidate}'
        elif not candidate.lower().startswith(('http://', 'https://')):
            candidate = f'https://{candidate}'
        try:
            parsed = urlparse(candidate)
            host = parsed.hostname or parsed.netloc
        except ValueError:
            return ""
        path_parts = [p.strip() for p in (parsed.path or '').split('/') if p.strip()]
        if _is_social_domain(host):
            # First path segment after a known social domain is the handle (e.g. /@user/video/123 -> @user)
            val = path_parts[0] if path_parts else ""
        elif '/' in val:
            parts = [p.strip() for p in val.split('/') if p.strip()]
            if parts:
                last = parts[-1]
                val = "" if _is_social_domain(last) else last
        elif _is_social_domain(val):
            val = ""

    # Remove leading @ symbols
    val = val.lstrip('@').strip()

    # Retain only valid characters for handles (letters, digits, underscores, periods)
    val = re.sub(r'[^a-zA-Z0-9_.]', '', val)

    return val.strip().lower()[:100]


def extract_handle_from_input(url_or_handle: str):
    """Extract a clean normalized handle string from a social URL or raw handle input."""
    cleaned = sanitize_social_handle(url_or_handle)
    return cleaned or None


def find_global_influencer_by_handles(ig_handle=None, tiktok_handle=None, x_handle=None, lock: bool = False):
    """Shared lookup for GlobalInfluencer matching any provided social handle."""
    from django.db.models import Q
    from apps.influencers.models import GlobalInfluencer

    q = Q()
    if ig_handle:
        q |= Q(ig_handle__iexact=ig_handle)
    if tiktok_handle:
        q |= Q(tiktok_handle__iexact=tiktok_handle)
    if x_handle:
        q |= Q(x_handle__iexact=x_handle)
    if not q:
        return None
    qs = GlobalInfluencer.objects.filter(q)
    if lock:
        qs = qs.select_for_update()
    return qs.first()


def _compute_matched_platforms(record, ig_handle=None, tiktok_handle=None, x_handle=None):
    """Return (matched_platforms, matched_handles) for a GlobalInfluencer or Influencer record."""
    matched_platforms = []
    matched_handles = []
    if ig_handle and record.ig_handle and sanitize_social_handle(record.ig_handle) == ig_handle.lower():
        matched_platforms.append('IG')
        matched_handles.append(f"@{record.ig_handle}")
    if tiktok_handle and record.tiktok_handle and sanitize_social_handle(record.tiktok_handle) == tiktok_handle.lower():
        matched_platforms.append('TT')
        matched_handles.append(f"@{record.tiktok_handle}")
    if x_handle and record.x_handle and sanitize_social_handle(record.x_handle) == x_handle.lower():
        matched_platforms.append('X')
        matched_handles.append(f"@{record.x_handle}")
    return matched_platforms, matched_handles


def find_existing_influencer_for_handles(
    workspace_id=None,
    ig_handle=None,
    tiktok_handle=None,
    x_handle=None,
    lock: bool = False,
):
    """
    Detect an existing influencer matching any provided normalized handle per platform.

    Scoping & access-control rules:
    1. Searches the shared GlobalInfluencer catalog first (visible across all workspaces).
       If found, also looks up any existing workspace-scoped Influencer ONLY for `workspace_id`.
    2. If not found globally and `workspace_id` is given, searches legacy workspace-scoped
       Influencer records strictly within `workspace_id` (never leaks another workspace's private record).
    """
    from django.db.models import Q
    from apps.influencers.models import Influencer

    norm_ig = extract_handle_from_input(ig_handle) if ig_handle else None
    norm_tt = extract_handle_from_input(tiktok_handle) if tiktok_handle else None
    norm_x = extract_handle_from_input(x_handle) if x_handle else None

    if not (norm_ig or norm_tt or norm_x):
        return None

    global_inf = find_global_influencer_by_handles(norm_ig, norm_tt, norm_x, lock=lock)
    if global_inf is not None:
        ws_inf = None
        if workspace_id:
            ws_inf = Influencer.objects.filter(
                workspace_id=workspace_id,
                global_influencer=global_inf,
            ).first()
        matched_platforms, matched_handles = _compute_matched_platforms(
            global_inf, norm_ig, norm_tt, norm_x
        )
        return {
            'global_influencer': global_inf,
            'workspace_influencer': ws_inf,
            'matched_platforms': matched_platforms,
            'matched_handles': matched_handles,
        }

    if workspace_id:
        q = Q()
        if norm_ig:
            q |= Q(ig_handle__iexact=norm_ig)
        if norm_tt:
            q |= Q(tiktok_handle__iexact=norm_tt)
        if norm_x:
            q |= Q(x_handle__iexact=norm_x)
        ws_qs = Influencer.objects.filter(workspace_id=workspace_id).filter(q)
        if lock:
            ws_qs = ws_qs.select_for_update()
        ws_inf = ws_qs.first()
        if ws_inf is not None:
            matched_platforms, matched_handles = _compute_matched_platforms(
                ws_inf, norm_ig, norm_tt, norm_x
            )
            return {
                'global_influencer': ws_inf.global_influencer,
                'workspace_influencer': ws_inf,
                'matched_platforms': matched_platforms,
                'matched_handles': matched_handles,
            }

    return None


def build_existing_influencer_payload(match: dict, request=None) -> dict:
    """Build a structured referral payload when a creator already exists in the database."""
    from apps.influencers.services.avatar_storage import resolve_public_avatar_url

    global_inf = match.get('global_influencer')
    ws_inf = match.get('workspace_influencer')
    target = global_inf or ws_inf
    is_global = global_inf is not None

    matched_platforms = match.get('matched_platforms') or []
    matched_handles = match.get('matched_handles') or []

    avatar_url = resolve_public_avatar_url(
        target.avatar_url,
        global_id=global_inf.id if global_inf else None,
        influencer_id=ws_inf.id if ws_inf else None,
        request=request,
    )

    handle_suffix = f" ({', '.join(matched_handles)})" if matched_handles else ""
    message = f"{target.display_name}{handle_suffix} is already in our database."

    target_id = global_inf.id if global_inf else ws_inf.id
    detail_path = f"/influencers/{global_inf.id}?global=true" if is_global else f"/influencers/{ws_inf.id}"
    roster_highlight_path = f"/influencers?highlight={target_id}"

    return {
        'code': 'INFLUENCER_ALREADY_EXISTS',
        'detail': message,
        'message': message,
        'existing_influencer': {
            'id': target_id,
            'global_influencer_id': global_inf.id if global_inf else None,
            'workspace_influencer_id': ws_inf.id if ws_inf else None,
            'is_global': is_global,
            'display_name': target.display_name,
            'niche': target.niche,
            'avatar_url': avatar_url,
            'ig_handle': target.ig_handle,
            'tiktok_handle': target.tiktok_handle,
            'x_handle': target.x_handle,
            'senti_score': target.senti_score or 0,
            'senti_label': target.senti_label or 'AVERAGE',
            'matched_platforms': matched_platforms,
            'matched_handles': matched_handles,
            'detail_path': detail_path,
            'roster_highlight_path': roster_highlight_path,
        },
    }


def link_global_influencer_to_workspace(workspace, global_inf, fallback_niche: str = ''):
    """
    Ensure a WorkspaceInfluencer link and workspace-scoped Influencer record exist
    for the given GlobalInfluencer and Workspace, without duplicating external scrapes.
    """
    from apps.influencers.models import WorkspaceInfluencer, Influencer

    WorkspaceInfluencer.objects.get_or_create(
        workspace=workspace,
        global_influencer=global_inf,
    )
    influencer, created = Influencer.objects.get_or_create(
        workspace=workspace,
        global_influencer=global_inf,
        defaults={
            'display_name': global_inf.display_name,
            'niche': global_inf.niche or fallback_niche,
            'ig_handle': global_inf.ig_handle,
            'tiktok_handle': global_inf.tiktok_handle,
            'x_handle': global_inf.x_handle,
            'avatar_url': global_inf.avatar_url,
            'senti_score': global_inf.senti_score,
            'centi_score': global_inf.senti_score,
            'senti_label': global_inf.senti_label,
            'fake_follower_score': global_inf.fake_follower_score,
            'consistency_score': global_inf.consistency_score,
            'reach_score': global_inf.reach_score,
            'authenticity_confidence': global_inf.authenticity_confidence,
            'authenticity_risk_flags': global_inf.authenticity_risk_flags or [],
            'last_successful_fetch_at': global_inf.last_scraped_at,
        },
    )
    if not created and fallback_niche and not influencer.niche:
        influencer.niche = fallback_niche
        influencer.save(update_fields=['niche'])
    return influencer
