"""
Supabase & Local Media Storage Service
======================================
Stores and retrieves generated media/PDF artifacts using Supabase Storage
(when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are configured), with a
local MEDIA_ROOT fallback for offline/local development.
"""

import logging
import os
from typing import Optional, Tuple
from urllib.parse import quote

import requests
from django.conf import settings

logger = logging.getLogger(__name__)


def _clean_setting(name: str, default: str = "") -> str:
    val = getattr(settings, name, default) or default
    return str(val).strip().strip('"').strip("'")


def is_supabase_configured() -> bool:
    """Return True when Supabase URL, service role key, and bucket are configured."""
    return bool(
        _clean_setting("SUPABASE_URL")
        and _clean_setting("SUPABASE_SERVICE_ROLE_KEY")
        and _clean_setting("SUPABASE_STORAGE_BUCKET")
    )


def _normalize_object_path(object_path: str) -> str:
    """Normalize storage paths to clean forward-slash relative keys and reject traversal."""
    normalized = str(object_path or "").replace("\\", "/").lstrip("/")
    parts = [p for p in normalized.split("/") if p and p != "."]
    if not parts or any(p == ".." for p in parts):
        raise ValueError(f"Invalid storage object path: {object_path!r}")
    return "/".join(parts)


def _supabase_headers(content_type: Optional[str] = None) -> dict:
    key = _clean_setting("SUPABASE_SERVICE_ROLE_KEY")
    headers = {"apikey": key}
    # Only send Authorization: Bearer for JWT service_role keys (eyJ...);
    # Supabase's newer sb_secret_* opaque keys fail JWT signature verification if sent as Bearer.
    if key.count(".") == 2:
        headers["Authorization"] = f"Bearer {key}"
    if content_type:
        headers["Content-Type"] = content_type
    return headers


def _guess_content_type(object_path: str) -> str:
    lower = object_path.lower()
    if lower.endswith(".html"):
        return "text/html; charset=utf-8"
    if lower.endswith(".csv"):
        return "text/csv; charset=utf-8"
    return "application/pdf"


def upload_bytes(
    object_path: str,
    data: bytes,
    content_type: Optional[str] = None,
) -> str:
    """
    Upload raw bytes to Supabase Storage (or local MEDIA_ROOT if Supabase is not configured).
    Returns the normalized relative object_path.
    """
    rel_path = _normalize_object_path(object_path)
    resolved_ct = content_type or _guess_content_type(rel_path)

    if is_supabase_configured():
        base_url = _clean_setting("SUPABASE_URL").rstrip("/")
        bucket = quote(_clean_setting("SUPABASE_STORAGE_BUCKET", "publications"), safe="")
        encoded_path = quote(rel_path, safe="/")
        url = f"{base_url}/storage/v1/object/{bucket}/{encoded_path}"

        headers = _supabase_headers(resolved_ct)
        headers["x-upsert"] = "true"

        response = requests.post(url, headers=headers, data=data, timeout=30)
        if not (200 <= response.status_code < 300):
            logger.error(
                "Supabase Storage upload failed (%s) for %s: %s",
                response.status_code,
                rel_path,
                response.text,
            )
            raise RuntimeError(
                f"Supabase Storage upload failed ({response.status_code}) for {rel_path}"
            )
        logger.info("Uploaded %s to Supabase bucket '%s'", rel_path, bucket)
        return rel_path

    # Local MEDIA_ROOT fallback for development without Supabase credentials
    media_root = os.path.realpath(settings.MEDIA_ROOT)
    filepath = os.path.realpath(os.path.join(media_root, rel_path))
    if not filepath.startswith(media_root + os.sep):
        raise ValueError("Invalid local media path")
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    with open(filepath, "wb") as f:
        f.write(data)
    logger.info("Saved %s to local MEDIA_ROOT", rel_path)
    return rel_path


def download_bytes(object_path: str) -> Optional[Tuple[bytes, str]]:
    """
    Download raw bytes from Supabase Storage (falling back to local MEDIA_ROOT if not found
    or if Supabase is not configured). Returns (bytes, content_type) or None if missing.
    """
    try:
        rel_path = _normalize_object_path(object_path)
    except ValueError:
        return None

    content_type = _guess_content_type(rel_path)

    if is_supabase_configured():
        base_url = _clean_setting("SUPABASE_URL").rstrip("/")
        bucket = quote(_clean_setting("SUPABASE_STORAGE_BUCKET", "publications"), safe="")
        encoded_path = quote(rel_path, safe="/")
        url = f"{base_url}/storage/v1/object/authenticated/{bucket}/{encoded_path}"

        try:
            response = requests.get(url, headers=_supabase_headers(), timeout=30)
            if response.status_code == 200:
                resp_ct = response.headers.get("Content-Type") or content_type
                return response.content, resp_ct
            if response.status_code not in (400, 404):
                logger.warning(
                    "Supabase Storage download returned %s for %s: %s",
                    response.status_code,
                    rel_path,
                    response.text,
                )
        except Exception as exc:
            logger.error("Supabase Storage download error for %s: %s", rel_path, exc)

    # Local MEDIA_ROOT fallback
    media_root = os.path.realpath(settings.MEDIA_ROOT)
    filepath = os.path.realpath(os.path.join(media_root, rel_path))
    if not filepath.startswith(media_root + os.sep):
        return None
    if not os.path.exists(filepath) or os.path.isdir(filepath):
        return None
    with open(filepath, "rb") as f:
        return f.read(), content_type
