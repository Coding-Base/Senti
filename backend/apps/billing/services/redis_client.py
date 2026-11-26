"""
Shared Redis Client Factory
===========================
Provides a single pooled Redis client with strict 1s connect/socket timeouts
so anti-abuse checks never hang request threads.
"""

from django.conf import settings
import redis as redis_lib

_POOL = None
_POOL_URL = None


def get_redis_client():
    global _POOL, _POOL_URL
    url = getattr(settings, 'REDIS_URL', 'redis://redis:6379/0')
    if _POOL is None or _POOL_URL != url:
        _POOL = redis_lib.ConnectionPool.from_url(
            url,
            decode_responses=True,
            socket_connect_timeout=1.0,
            socket_timeout=1.0,
        )
        _POOL_URL = url
    return redis_lib.Redis(connection_pool=_POOL)
