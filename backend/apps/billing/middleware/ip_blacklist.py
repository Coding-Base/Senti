"""
IP Blacklist Middleware
=======================
Blocks requests from blacklisted IP addresses or CIDR ranges using Redis
for O(1) exact-IP lookups and low-overhead CIDR range checks.
"""

import ipaddress
import logging
import time

from django.http import JsonResponse

from apps.billing.services.anti_abuse import get_client_ip
from apps.billing.services.redis_client import get_redis_client

logger = logging.getLogger(__name__)


class IPBlacklistMiddleware:
    """
    Checks incoming client IP against Redis `senti:ip_ban:{ip}` and
    `senti:ip_blacklist_cidrs` hash. Returns HTTP 403 if matched.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        client_ip = get_client_ip(request)
        if client_ip and self._is_ip_blocked(client_ip):
            logger.warning("Blocked request from blacklisted IP: %s (%s)", client_ip, request.path)
            return JsonResponse(
                {'detail': 'Access denied from this IP address.'},
                status=403,
            )
        return self.get_response(request)

    def _is_ip_blocked(self, client_ip: str) -> bool:
        try:
            r = get_redis_client()

            # 1. Exact IP O(1) lookup (with native Redis EX TTL)
            if r.exists(f'senti:ip_ban:{client_ip}'):
                return True

            # 2. CIDR range lookup
            cidrs = r.hgetall('senti:ip_blacklist_cidrs')
            if not cidrs:
                return False

            ip_obj = ipaddress.ip_address(client_ip)
            if isinstance(ip_obj, ipaddress.IPv6Address) and ip_obj.ipv4_mapped:
                ip_obj = ip_obj.ipv4_mapped

            now_ts = time.time()
            for cidr_str, expiry_str in cidrs.items():
                try:
                    expiry_ts = int(float(expiry_str or '0'))
                except (ValueError, TypeError):
                    expiry_ts = 0

                if expiry_ts > 0 and expiry_ts <= now_ts:
                    continue

                try:
                    if ip_obj in ipaddress.ip_network(cidr_str, strict=False):
                        return True
                except ValueError:
                    continue

            return False
        except Exception as exc:
            logger.warning("IPBlacklistMiddleware Redis check failed: %s", exc)
            return False
