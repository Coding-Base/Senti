import hmac
import hashlib
import ipaddress
import json
import logging
import os
import socket
from urllib.parse import urlparse
import httpx
from typing import Dict, Any, Optional
from app.config import settings

logger = logging.getLogger(__name__)


def _is_safe_callback_url(callback_url: str) -> bool:
    try:
        parsed = urlparse(callback_url)
    except Exception:
        return False
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        return False
    allowed_internal = {
        h.strip().lower()
        for h in os.getenv("ALLOWED_CALLBACK_HOSTS", "backend").split(",")
        if h.strip()
    }
    host_lower = parsed.hostname.lower()
    if host_lower in allowed_internal:
        return True
    try:
        for info in socket.getaddrinfo(parsed.hostname, None):
            ip_obj = ipaddress.ip_address(info[4][0])
            if (
                ip_obj.is_private
                or ip_obj.is_loopback
                or ip_obj.is_link_local
                or ip_obj.is_reserved
                or ip_obj.is_multicast
            ):
                return False
    except Exception:
        return False
    return True


def generate_signature(payload_bytes: bytes, secret: str) -> str:
    return hmac.new(secret.encode("utf-8"), payload_bytes, hashlib.sha256).hexdigest()

def dispatch_webhook(callback_url: str, job_id: str, status: str, result: Dict[str, Any], error: Optional[str] = None):
    if not callback_url:
        return

    if not settings.WEBHOOK_SECRET:
        logger.error(f"WEBHOOK_SECRET not configured; refusing to dispatch webhook for job {job_id}")
        return

    if not _is_safe_callback_url(callback_url):
        logger.warning(f"Blocked unsafe callback_url {callback_url} for job {job_id}")
        return
    
    payload = {
        "job_id": job_id,
        "status": status,
        "result": result,
        "error": error
    }
    
    payload_str = json.dumps(payload, default=str)
    signature = generate_signature(payload_str.encode("utf-8"), settings.WEBHOOK_SECRET)
    
    headers = {
        "Content-Type": "application/json",
        "X-Worker-Signature": f"sha256={signature}"
    }
    
    try:
        with httpx.Client(timeout=15.0, follow_redirects=False) as client:
            response = client.post(callback_url, data=payload_str, headers=headers)
            logger.info(f"Webhook dispatched to {callback_url} for job {job_id}. Status: {response.status_code}")
    except Exception as e:
        logger.error(f"Failed to dispatch webhook to {callback_url} for job {job_id}: {str(e)}")
