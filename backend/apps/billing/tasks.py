"""
Billing Celery Tasks
====================
Periodic expiry & forfeiture of lapsed paid subscriptions (non-expiring topup_credits preserved).
"""

import logging
from celery import shared_task
from django.db import transaction
from django.utils import timezone

from apps.billing.models import CreditLedger, UserSubscription

logger = logging.getLogger(__name__)


@shared_task(name='apps.billing.tasks.expire_lapsed_subscriptions')
def expire_lapsed_subscriptions() -> int:
    """
    Find paid subscriptions whose `current_period_end` has passed and mark them EXPIRED,
    forfeiting unused `subscription_credits` while preserving `topup_credits`.
    """
    now = timezone.now()
    eligible_statuses = [
        UserSubscription.SubscriptionStatus.ACTIVE,
        UserSubscription.SubscriptionStatus.CANCELLED,
        UserSubscription.SubscriptionStatus.PAST_DUE,
    ]
    lapsed_ids = list(
        UserSubscription.objects.filter(
            subscription_status__in=eligible_statuses,
            current_period_end__isnull=False,
            current_period_end__lt=now,
            plan__is_free_trial=False,
        ).values_list('id', flat=True)
    )

    expired_count = 0
    for sub_id in lapsed_ids:
        with transaction.atomic():
            sub = UserSubscription.objects.select_for_update().get(id=sub_id)
            if (
                sub.subscription_status not in eligible_statuses
                or sub.current_period_end is None
                or sub.current_period_end >= timezone.now()
            ):
                continue

            sub.subscription_status = UserSubscription.SubscriptionStatus.EXPIRED
            forfeited = sub.subscription_credits
            if forfeited > 0:
                sub.subscription_credits = 0
                sub.credit_balance = sub.topup_credits
                sub.save(update_fields=[
                    'subscription_status', 'subscription_credits', 'credit_balance', 'updated_at'
                ])
                CreditLedger.objects.create(
                    user=sub.user,
                    entry_type=CreditLedger.EntryType.EXPIRY_FORFEIT,
                    credits_change=-forfeited,
                    balance_after=sub.credit_balance,
                    description=f"Forfeited {forfeited} unused subscription credits upon cycle expiry",
                    reference=f"expiry_{sub.id}_{int(now.timestamp())}",
                )
            else:
                sub.save(update_fields=['subscription_status', 'updated_at'])

            expired_count += 1

    if expired_count:
        logger.info("Expired %d lapsed subscriptions.", expired_count)
    return expired_count
