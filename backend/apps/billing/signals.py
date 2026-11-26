"""
Signals for the Billing app.
Syncs IPBlacklist entries to Redis for O(1) middleware lookups.
"""

import logging
from django.conf import settings
from django.db import transaction
from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from django.utils import timezone

logger = logging.getLogger(__name__)

_REDIS_POOL = None


def _get_redis():
    global _REDIS_POOL
    import redis as redis_lib
    if _REDIS_POOL is None:
        _REDIS_POOL = redis_lib.ConnectionPool.from_url(
            settings.REDIS_URL, decode_responses=True
        )
    return redis_lib.Redis(connection_pool=_REDIS_POOL)


def _sync_entry_to_redis(ip_address: str, cidr_range: str, is_deleted: bool = False):
    """
    Reconcile Redis state for a given IP or CIDR range based on active, non-expired DB rows.
    """
    try:
        from apps.billing.models import IPBlacklist

        r = _get_redis()
        now = timezone.now()

        if cidr_range:
            # Check if any active, non-expired entry exists for this CIDR
            active_cidr = IPBlacklist.objects.filter(
                cidr_range=cidr_range, is_active=True
            ).exclude(expires_at__lte=now).order_by('-expires_at').first()

            if active_cidr and not is_deleted:
                expiry_epoch = str(int(active_cidr.expires_at.timestamp())) if active_cidr.expires_at else '0'
                r.hset('senti:ip_blacklist_cidrs', cidr_range, expiry_epoch)
            else:
                r.hdel('senti:ip_blacklist_cidrs', cidr_range)
        else:
            # Single IP ban stored as key senti:ip_ban:{ip} with optional EX TTL
            active_ip = IPBlacklist.objects.filter(
                ip_address=ip_address, cidr_range='', is_active=True
            ).exclude(expires_at__lte=now).order_by('-expires_at').first()

            key = f'senti:ip_ban:{ip_address}'
            if active_ip and not is_deleted:
                if active_ip.expires_at:
                    ttl = int((active_ip.expires_at - now).total_seconds())
                    if ttl > 0:
                        r.setex(key, ttl, '1')
                    else:
                        r.delete(key)
                else:
                    r.set(key, '1')
            else:
                r.delete(key)
    except Exception as e:
        logger.warning(f"Failed to sync IP blacklist to Redis: {e}")


@receiver(post_save, sender='billing.IPBlacklist')
def sync_ip_blacklist_to_redis_on_save(sender, instance, **kwargs):
    """Sync IP/CIDR ban to Redis after transaction commits."""
    ip_addr = instance.ip_address
    cidr = instance.cidr_range
    transaction.on_commit(lambda: _sync_entry_to_redis(ip_addr, cidr, is_deleted=False))


@receiver(post_delete, sender='billing.IPBlacklist')
def sync_ip_blacklist_to_redis_on_delete(sender, instance, **kwargs):
    """Remove IP/CIDR ban from Redis after transaction commits (if no other active row remains)."""
    ip_addr = instance.ip_address
    cidr = instance.cidr_range
    transaction.on_commit(lambda: _sync_entry_to_redis(ip_addr, cidr, is_deleted=True))
