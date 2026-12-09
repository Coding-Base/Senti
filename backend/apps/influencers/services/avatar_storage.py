"""
Persistent Avatar Storage Service
=================================
Downloads creator profile pictures while third-party CDN URLs (Instagram, TikTok, X)
are fresh and persists them to Supabase Storage (or local MEDIA_ROOT in dev) via
apps.core.services.storage.
"""

import ipaddress
import logging
import re
import socket
import urllib.parse
from typing import Optional, Tuple

import requests

from apps.core.services.storage import download_bytes, upload_bytes

logger = logging.getLogger(__name__)

STORAGE_URI_PREFIX = "storage://"
_AVATAR_STORAGE_KEY_RE = re.compile(r"^avatars/global/\d+\.(jpg|png|webp|gif)$")

ALLOWED_AVATAR_DOMAINS = (
    "cdninstagram.com",
    "fbcdn.net",
    "twimg.com",
    "tiktokcdn.com",
    "tiktokcdn-us.com",
    "tiktokcdn-eu.com",
    "tiktokv.com",
    "byteoversea.com",
    "muscdn.com",
    "pbs.twimg.com",
    "instagram.com",
    "yt3.ggpht.com",
)

ALLOWED_IMAGE_EXTENSIONS = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
}

MAX_AVATAR_BYTES = 2 * 1024 * 1024  # 2 MB
MAX_AVATAR_URL_LENGTH = 1000


def _is_ignored_avatar_url(avatar_url: Optional[str]) -> bool:
    return bool(
        not avatar_url
        or "default_profile_images/default_profile" in avatar_url
        or "example.com" in avatar_url
    )


def is_stored_avatar_ref(avatar_url: Optional[str]) -> bool:
    """Return True when avatar_url points to a valid persistent avatar storage key."""
    if not avatar_url or not avatar_url.startswith(STORAGE_URI_PREFIX):
        return False
    key = extract_storage_key(avatar_url)
    return bool(_AVATAR_STORAGE_KEY_RE.match(key))


def extract_storage_key(avatar_url: str) -> str:
    """Extract the relative storage object path from a storage:// URI."""
    return avatar_url[len(STORAGE_URI_PREFIX):].lstrip("/")


def resolve_public_avatar_url(
    avatar_url: Optional[str],
    *,
    global_id: Optional[int] = None,
    influencer_id: Optional[int] = None,
    request=None,
) -> Optional[str]:
    """
    Convert internal storage:// references into stable API proxy URLs so clients
    never see raw storage keys and never hit expired third-party CDN links.
    """
    if not is_stored_avatar_ref(avatar_url):
        return avatar_url

    if global_id:
        path = f"/api/v1/influencers/global/{global_id}/avatar/"
    elif influencer_id:
        path = f"/api/v1/influencers/{influencer_id}/avatar/"
    else:
        return None

    if request is not None:
        return request.build_absolute_uri(path)
    return path


def _is_public_ip(ip_obj: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    if isinstance(ip_obj, ipaddress.IPv6Address) and ip_obj.ipv4_mapped:
        ip_obj = ip_obj.ipv4_mapped
    return bool(
        ip_obj.is_global
        and not ip_obj.is_private
        and not ip_obj.is_loopback
        and not ip_obj.is_link_local
        and not ip_obj.is_reserved
        and not ip_obj.is_multicast
        and not ip_obj.is_unspecified
    )


def _is_safe_avatar_url(avatar_url: str) -> bool:
    """Validate URL scheme, port, allowlisted CDN domain, and global non-private resolved IP."""
    if _is_ignored_avatar_url(avatar_url):
        return False

    parsed = urllib.parse.urlparse(avatar_url)
    if parsed.scheme not in ("http", "https"):
        return False
    if parsed.port not in (None, 80, 443):
        return False

    hostname = parsed.hostname
    if not hostname:
        return False

    if not any(hostname == d or hostname.endswith("." + d) for d in ALLOWED_AVATAR_DOMAINS):
        return False

    try:
        addr_info = socket.getaddrinfo(hostname, None)
        if not addr_info:
            return False
        for entry in addr_info:
            ip_str = entry[4][0].split("%")[0]
            ip_obj = ipaddress.ip_address(ip_str)
            if not _is_public_ip(ip_obj):
                return False
    except (socket.error, ValueError):
        return False

    return True


def fetch_remote_avatar_bytes(
    avatar_url: str,
    timeout: int = 8,
) -> Optional[Tuple[bytes, str]]:
    """
    SSRF-hardened fetch of an external avatar image.
    Returns (image_bytes, content_type) or None if invalid/unreachable.
    """
    if not _is_safe_avatar_url(avatar_url):
        return None

    try:
        headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            ),
            "Referer": "https://www.instagram.com/" if "instagram" in avatar_url else "",
        }
        with requests.get(
            avatar_url,
            headers=headers,
            timeout=timeout,
            allow_redirects=False,
            stream=True,
        ) as response:
            if 300 <= response.status_code < 400:
                return None
            response.raise_for_status()

            raw_ct = (response.headers.get("Content-Type") or "").split(";")[0].strip().lower()
            if raw_ct not in ALLOWED_IMAGE_EXTENSIONS:
                return None

            chunks = []
            total = 0
            for chunk in response.iter_content(chunk_size=65536):
                if not chunk:
                    continue
                total += len(chunk)
                if total > MAX_AVATAR_BYTES:
                    return None
                chunks.append(chunk)

            data = b"".join(chunks)
            if not data:
                return None
            return data, raw_ct
    except Exception as exc:
        logger.debug("Remote avatar fetch failed for %s: %s", avatar_url, exc)
        return None


def load_stored_avatar_bytes(avatar_url: Optional[str]) -> Optional[Tuple[bytes, str]]:
    """Load cached avatar bytes from Supabase Storage / MEDIA_ROOT for validated avatar keys only."""
    if not is_stored_avatar_ref(avatar_url):
        return None
    result = download_bytes(extract_storage_key(avatar_url), max_bytes=MAX_AVATAR_BYTES)
    if not result:
        return None
    data, raw_ct = result
    clean_ct = (raw_ct or "").split(";")[0].strip().lower()
    if clean_ct not in ALLOWED_IMAGE_EXTENSIONS:
        return None
    return data, clean_ct


def persist_global_avatar(global_inf, source_url: Optional[str]) -> bool:
    """
    Download a freshly scraped social avatar and store it in Supabase Storage
    (or local MEDIA_ROOT). Updates global_inf.avatar_url to a storage:// URI on success.
    Falls back to saving validated source_url only if global_inf has no usable avatar yet.
    """
    if _is_ignored_avatar_url(source_url):
        return False

    fetched = fetch_remote_avatar_bytes(source_url)
    if fetched:
        data, content_type = fetched
        ext = ALLOWED_IMAGE_EXTENSIONS[content_type]
        object_path = f"avatars/global/{global_inf.id}.{ext}"
        try:
            upload_bytes(object_path, data, content_type=content_type)
            storage_ref = f"{STORAGE_URI_PREFIX}{object_path}"
            if global_inf.avatar_url != storage_ref:
                global_inf.avatar_url = storage_ref
                global_inf.save(update_fields=["avatar_url"])
            return True
        except Exception as exc:
            logger.warning(
                "Failed to upload avatar to storage for GlobalInfluencer %s: %s",
                global_inf.id,
                exc,
            )

    if (
        (not global_inf.avatar_url or "default_profile" in global_inf.avatar_url)
        and _is_safe_avatar_url(source_url)
        and len(source_url) <= MAX_AVATAR_URL_LENGTH
    ):
        global_inf.avatar_url = source_url
        global_inf.save(update_fields=["avatar_url"])
    return False
