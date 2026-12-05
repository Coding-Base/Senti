"""
Anti-Abuse Services: Trusted IP Extraction, Disposable/MX Email Validation & Redis Rate Limiting
==============================================================================================
"""

import ipaddress
import logging
from typing import Tuple

from django.conf import settings
from django.core.exceptions import ValidationError
from disposable_email_domains import blocklist as DISPOSABLE_DOMAINS
import dns.resolver
import dns.exception

from apps.billing.models import BlockedEmailDomain
from apps.billing.services.redis_client import get_redis_client

logger = logging.getLogger(__name__)


def _normalize_ip(value: str) -> str:
    if not value:
        return ''
    try:
        addr = ipaddress.ip_address(value.strip())
        if isinstance(addr, ipaddress.IPv6Address) and addr.ipv4_mapped:
            addr = addr.ipv4_mapped
        return str(addr)
    except ValueError:
        return ''


def get_client_ip(request) -> str:
    """
    Safely extract the client IP address behind trusted reverse proxies.
    - Prefers CF-Connecting-IP only when TRUST_CLOUDFLARE_HEADERS is True and valid IP.
    - Otherwise walks X-Forwarded-For from the RIGHT by TRUSTED_PROXY_DEPTH so
      client-spoofed leftmost entries cannot bypass IP blacklists or rate limits.
    - Falls back to REMOTE_ADDR.
    """
    if request is None:
        return ''

    meta = getattr(request, 'META', {})
    remote_ip = _normalize_ip(meta.get('REMOTE_ADDR') or '')

    # Only trust forwarded headers when TRUSTED_PROXY_IPS is explicitly configured
    # and the direct peer (REMOTE_ADDR) is a known reverse proxy.
    trusted_proxies = getattr(settings, 'TRUSTED_PROXY_IPS', None)
    if not trusted_proxies:
        return remote_ip
    allowed_peers = {_normalize_ip(p) for p in trusted_proxies if p}
    if remote_ip not in allowed_peers:
        return remote_ip

    if getattr(settings, 'TRUST_CLOUDFLARE_HEADERS', False):
        cf_ip = _normalize_ip(meta.get('HTTP_CF_CONNECTING_IP') or '')
        if cf_ip:
            return cf_ip

    xff = meta.get('HTTP_X_FORWARDED_FOR', '')
    depth = max(1, int(getattr(settings, 'TRUSTED_PROXY_DEPTH', 1)))
    if xff:
        parts = [p.strip() for p in xff.split(',') if p.strip()]
        if parts:
            # Rightmost `depth` hops are added by trusted proxies; pick the hop just before them
            idx = max(0, len(parts) - depth)
            candidate = _normalize_ip(parts[idx])
            if candidate:
                return candidate

    return remote_ip


def validate_email_domain(email: str) -> None:
    """
    Validate that an email's domain is NOT disposable/blocked and has valid MX (or A/AAAA) DNS records.
    Raises django.core.exceptions.ValidationError on failure.
    """
    if not email or '@' not in email:
        raise ValidationError("Enter a valid email address.")

    domain = email.rsplit('@', 1)[1].strip().rstrip('.').lower()
    if not domain:
        raise ValidationError("Enter a valid email address.")
    try:
        domain_ascii = domain.encode('idna').decode('ascii').lower()
    except UnicodeError as exc:
        raise ValidationError("Invalid email domain encoding.") from exc

    # Build domain + parent domain suffixes (e.g. a.b.c -> ['a.b.c', 'b.c'])
    labels = [lbl for lbl in domain_ascii.split('.') if lbl]
    if len(labels) < 2:
        raise ValidationError("Enter a valid email domain.")
    domain_candidates = ['.'.join(labels[i:]) for i in range(len(labels) - 1)]

    # 1. Built-in disposable-email-domains check (exact or parent domain)
    if any(cand in DISPOSABLE_DOMAINS for cand in domain_candidates):
        raise ValidationError("Disposable or temporary email addresses are not permitted.")

    # 2. Admin-managed BlockedEmailDomain table (exact or parent domain match)
    if BlockedEmailDomain.objects.filter(domain__in=domain_candidates).exists():
        raise ValidationError("This email domain is blocked.")

    # 3. MX record check (configurable for offline/local dev via EMAIL_MX_CHECK_ENABLED)
    if getattr(settings, 'EMAIL_MX_CHECK_ENABLED', True):
        if not _domain_has_mx(domain_ascii):
            raise ValidationError("Email domain does not appear to accept mail (no valid MX record).")


def _domain_has_mx(domain: str) -> bool:
    """Check if domain has at least one MX record (or A/AAAA fallback per RFC 5321)."""
    try:
        answers = dns.resolver.resolve(domain, 'MX', lifetime=3.0)
        for rdata in answers:
            # Null MX (RFC 7505): exchange == '.'
            if str(rdata.exchange).strip('.') != '':
                return True
        return False
    except (dns.resolver.NoAnswer, dns.resolver.NXDOMAIN, dns.resolver.NoNameservers):
        # Fallback check for A record if NoAnswer on MX
        try:
            dns.resolver.resolve(domain, 'A', lifetime=2.0)
            return True
        except dns.exception.DNSException:
            return False
    except dns.exception.Timeout:
        # Don't falsely reject legitimate users on transient DNS timeout
        logger.warning("DNS MX lookup timed out for domain %s; allowing registration.", domain)
        return True
    except dns.exception.DNSException as exc:
        logger.warning("DNS lookup error for domain %s: %s", domain, exc)
        return False


_RATE_LIMIT_LUA = """
local current = redis.call('INCR', KEYS[1])
if current == 1 then
    redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1]))
    return {current, tonumber(ARGV[1])}
end
local ttl = redis.call('TTL', KEYS[1])
if ttl < 0 then
    redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1]))
    ttl = tonumber(ARGV[1])
end
return {current, ttl}
"""


def check_rate_limit(key: str, limit: int, window_seconds: int) -> Tuple[bool, int, int]:
    """
    Redis fixed-window rate limiter using atomic Lua INCR + EXPIRE.
    Returns (allowed: bool, remaining: int, retry_after_seconds: int).
    Fails open with a warning if Redis is unavailable.
    """
    try:
        r = get_redis_client()
        count, ttl = r.eval(_RATE_LIMIT_LUA, 1, key, int(window_seconds))
        count = int(count)
        ttl = max(1, int(ttl))

        if count > limit:
            return False, 0, ttl
        return True, max(0, limit - count), 0
    except Exception as exc:
        logger.warning("Rate limiter Redis error for key %s: %s", key, exc)
        return True, limit, 0
