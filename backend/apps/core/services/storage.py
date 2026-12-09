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
    if lower.endswith(".pdf"):
        return "application/pdf"
    if lower.endswith(".pptx"):
        return "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    if lower.endswith((".jpg", ".jpeg")):
        return "image/jpeg"
    if lower.endswith(".png"):
        return "image/png"
    if lower.endswith(".webp"):
        return "image/webp"
    if lower.endswith(".gif"):
        return "image/gif"
    return "application/octet-stream"


def _supabase_object_url(rel_path: str, *, authenticated: bool = False) -> str:
    base_url = _clean_setting("SUPABASE_URL").rstrip("/")
    bucket = quote(_clean_setting("SUPABASE_STORAGE_BUCKET", "publications"), safe="")
    encoded_path = quote(rel_path, safe="/")
    prefix = "object/authenticated" if authenticated else "object"
    return f"{base_url}/storage/v1/{prefix}/{bucket}/{encoded_path}"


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
        bucket = _clean_setting("SUPABASE_STORAGE_BUCKET", "publications")
        url = _supabase_object_url(rel_path, authenticated=False)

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
    raw_media_root = getattr(settings, "MEDIA_ROOT", None)
    if not raw_media_root:
        raise RuntimeError("MEDIA_ROOT is not configured for local storage fallback")
    media_root = os.path.realpath(raw_media_root)
    filepath = os.path.realpath(os.path.join(media_root, rel_path))
    if not filepath.startswith(media_root + os.sep):
        raise ValueError("Invalid local media path")
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    with open(filepath, "wb") as f:
        f.write(data)
    logger.info("Saved %s to local MEDIA_ROOT", rel_path)
    return rel_path


def download_bytes(
    object_path: str,
    max_bytes: Optional[int] = None,
) -> Optional[Tuple[bytes, str]]:
    """
    Download raw bytes from Supabase Storage (falling back to local MEDIA_ROOT if not found
    or if Supabase is not configured). Returns (bytes, content_type) or None if missing
    or exceeding max_bytes.
    """
    try:
        rel_path = _normalize_object_path(object_path)
    except ValueError:
        return None

    content_type = _guess_content_type(rel_path)

    if is_supabase_configured():
        url = _supabase_object_url(rel_path, authenticated=True)

        try:
            with requests.get(url, headers=_supabase_headers(), timeout=30, stream=True) as response:
                if response.status_code == 200:
                    raw_ct = (response.headers.get("Content-Type") or "").split(";")[0].strip().lower()
                    resp_ct = raw_ct or content_type
                    chunks = []
                    total = 0
                    for chunk in response.iter_content(chunk_size=65536):
                        if not chunk:
                            continue
                        total += len(chunk)
                        if max_bytes is not None and total > max_bytes:
                            logger.warning("Supabase Storage object %s exceeded max_bytes=%s", rel_path, max_bytes)
                            return None
                        chunks.append(chunk)
                    return b"".join(chunks), resp_ct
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
    raw_media_root = getattr(settings, "MEDIA_ROOT", None)
    if not raw_media_root:
        return None
    media_root = os.path.realpath(raw_media_root)
    filepath = os.path.realpath(os.path.join(media_root, rel_path))
    if not filepath.startswith(media_root + os.sep):
        return None
    if not os.path.exists(filepath) or os.path.isdir(filepath):
        return None
    try:
        if max_bytes is not None and os.path.getsize(filepath) > max_bytes:
            return None
        with open(filepath, "rb") as f:
            data = f.read(max_bytes + 1) if max_bytes is not None else f.read()
        if max_bytes is not None and len(data) > max_bytes:
            return None
        return data, content_type
    except OSError as exc:
        logger.error("Local storage read error for %s: %s", rel_path, exc)
        return None


def delete_bytes(object_path: str) -> bool:
    """
    Delete an object from Supabase Storage (or local MEDIA_ROOT fallback).
    Returns True if deleted or already absent, False on error.
    """
    try:
        rel_path = _normalize_object_path(object_path)
    except ValueError:
        return False

    deleted = True
    if is_supabase_configured():
        url = _supabase_object_url(rel_path, authenticated=False)
        try:
            response = requests.delete(url, headers=_supabase_headers(), timeout=15)
            if response.status_code not in (200, 204, 404):
                logger.warning(
                    "Supabase Storage delete returned %s for %s: %s",
                    response.status_code,
                    rel_path,
                    response.text,
                )
                deleted = False
        except Exception as exc:
            logger.error("Supabase Storage delete error for %s: %s", rel_path, exc)
            deleted = False

    raw_media_root = getattr(settings, "MEDIA_ROOT", None)
    if raw_media_root:
        media_root = os.path.realpath(raw_media_root)
        filepath = os.path.realpath(os.path.join(media_root, rel_path))
        if filepath.startswith(media_root + os.sep) and os.path.isfile(filepath):
            try:
                os.remove(filepath)
            except OSError as exc:
                logger.error("Local storage delete error for %s: %s", rel_path, exc)
                deleted = False

    return deleted
