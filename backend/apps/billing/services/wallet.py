"""
Atomic Wallet Service
=====================
All credit balance mutations MUST go through this service.
Direct model .save() on credit_balance is FORBIDDEN.

Every operation acquires a row-level lock via select_for_update()
inside transaction.atomic() to prevent race conditions and double-spending.
"""

import logging
from django.db import IntegrityError, transaction
from apps.billing.models import UserSubscription, CreditLedger

logger = logging.getLogger(__name__)

# Entry types whose credits belong to the non-expiring top-up/admin bucket
_NON_EXPIRING_ENTRY_TYPES = frozenset({
    CreditLedger.EntryType.TOPUP,
    CreditLedger.EntryType.ADMIN_GRANT,
    CreditLedger.EntryType.REFUND,
})


class InsufficientCreditsError(Exception):
    """Raised when a user does not have enough credits for an operation."""

    def __init__(self, required: int, available: int):
        self.required = required
        self.available = available
        super().__init__(
            f"Insufficient credits: need {required}, have {available}."
        )


MAX_CREDIT_BALANCE = 2_000_000_000


def _validate_int_amount(amount: int, name: str = 'amount', allow_zero: bool = False) -> None:
    if isinstance(amount, bool) or not isinstance(amount, int):
        raise TypeError(f"{name} must be an integer, got {type(amount).__name__}")
    if allow_zero:
        if amount < 0:
            raise ValueError(f"{name} must be non-negative, got {amount}")
    elif amount <= 0:
        raise ValueError(f"{name} must be positive, got {amount}")
    if amount > MAX_CREDIT_BALANCE:
        raise ValueError(f"{name} exceeds maximum permitted credit ceiling ({MAX_CREDIT_BALANCE}).")


def get_or_create_subscription(user) -> UserSubscription:
    """
    Get or create a UserSubscription for the given user.
    Does NOT acquire a row lock — use _lock_subscription for mutations.
    """
    sub, created = UserSubscription.objects.get_or_create(
        user=user,
        defaults={'credit_balance': 0, 'subscription_credits': 0, 'topup_credits': 0}
    )
    if created:
        logger.info(f"Created wallet for user {user.email} (ID: {user.id})")
    return sub


def _lock_subscription(user) -> UserSubscription:
    """
    Acquire a row-level lock on the user's subscription.
    MUST be called inside transaction.atomic().
    Creates the row first if missing (handling concurrent first-time creation),
    then acquires SELECT ... FOR UPDATE on the existing row.
    """
    try:
        return UserSubscription.objects.select_for_update().get(user=user)
    except UserSubscription.DoesNotExist:
        try:
            with transaction.atomic():
                UserSubscription.objects.create(
                    user=user,
                    credit_balance=0,
                    subscription_credits=0,
                    topup_credits=0,
                )
        except IntegrityError:
            pass
        return UserSubscription.objects.select_for_update().get(user=user)


def has_sufficient_credits(user, required: int) -> bool:
    """
    Check if user has enough credits WITHOUT locking.
    For display/guard purposes only — the actual deduction must re-check under lock.
    """
    _validate_int_amount(required, name='required', allow_zero=True)
    try:
        sub = UserSubscription.objects.get(user=user)
        return sub.credit_balance >= required
    except UserSubscription.DoesNotExist:
        return False


def get_balance(user) -> int:
    """Get the user's current credit balance."""
    try:
        return UserSubscription.objects.get(user=user).credit_balance
    except UserSubscription.DoesNotExist:
        return 0


@transaction.atomic
def add_credits(
    user,
    amount: int,
    entry_type: str,
    description: str = '',
    reference: str = '',
    metadata: dict = None,
) -> int:
    """
    Atomically add credits to a user's balance.
    Routes top-up/admin grants to topup_credits (non-expiring) and cycle/trial credits
    to subscription_credits (subject to cycle expiry/rollover).
    """
    _validate_int_amount(amount, name='add_credits amount')

    sub = _lock_subscription(user)
    previous_balance = sub.credit_balance

    if entry_type in _NON_EXPIRING_ENTRY_TYPES:
        sub.topup_credits += amount
    else:
        sub.subscription_credits += amount

    new_balance = sub.subscription_credits + sub.topup_credits
    if new_balance > MAX_CREDIT_BALANCE:
        raise ValueError(f"Resulting balance exceeds maximum credit ceiling ({MAX_CREDIT_BALANCE}).")
    sub.credit_balance = new_balance
    sub.save(update_fields=['credit_balance', 'subscription_credits', 'topup_credits', 'updated_at'])

    CreditLedger.objects.create(
        user=user,
        entry_type=entry_type,
        credits_change=amount,
        balance_after=new_balance,
        description=description,
        reference=reference,
        metadata=metadata or {},
    )

    logger.info(
        f"Added {amount} credits to {user.email} "
        f"({entry_type}): {previous_balance} → {new_balance}"
    )
    return new_balance


@transaction.atomic
def deduct_credits(
    user,
    amount: int,
    entry_type: str,
    description: str = '',
    reference: str = '',
    metadata: dict = None,
) -> tuple[bool, int]:
    """
    Atomically deduct credits from a user's balance.
    Consumes expiring subscription_credits first, then non-expiring topup_credits.
    """
    _validate_int_amount(amount, name='deduct_credits amount')

    sub = _lock_subscription(user)

    if sub.credit_balance < amount:
        logger.warning(
            f"Insufficient credits for {user.email}: "
            f"need {amount}, have {sub.credit_balance}"
        )
        return False, sub.credit_balance

    previous_balance = sub.credit_balance
    remaining = amount

    # Consume expiring subscription credits first
    from_sub = min(sub.subscription_credits, remaining)
    sub.subscription_credits -= from_sub
    remaining -= from_sub

    # Consume non-expiring top-up credits if needed
    if remaining > 0:
        sub.topup_credits = max(0, sub.topup_credits - remaining)

    new_balance = sub.subscription_credits + sub.topup_credits
    sub.credit_balance = new_balance
    sub.save(update_fields=['credit_balance', 'subscription_credits', 'topup_credits', 'updated_at'])

    CreditLedger.objects.create(
        user=user,
        entry_type=entry_type,
        credits_change=-amount,
        balance_after=new_balance,
        description=description,
        reference=reference,
        metadata=metadata or {},
    )

    logger.info(
        f"Deducted {amount} credits from {user.email} "
        f"({entry_type}): {previous_balance} → {new_balance}"
    )
    return True, new_balance


@transaction.atomic
def deduct_credits_tracked(
    user,
    amount: int,
    entry_type: str,
    description: str = '',
    reference: str = '',
    metadata: dict = None,
) -> tuple[bool, int, int, int]:
    """
    Like `deduct_credits`, but also returns `(ok, new_balance, from_sub, from_topup)`
    so callers can refund to the exact bucket on failure.
    """
    _validate_int_amount(amount, name='deduct_credits amount')

    sub = _lock_subscription(user)
    if sub.credit_balance < amount:
        return False, sub.credit_balance, 0, 0

    remaining = amount
    from_sub = min(sub.subscription_credits, remaining)
    sub.subscription_credits -= from_sub
    remaining -= from_sub

    from_topup = remaining
    if from_topup > 0:
        sub.topup_credits = max(0, sub.topup_credits - from_topup)

    new_balance = sub.subscription_credits + sub.topup_credits
    sub.credit_balance = new_balance
    sub.save(update_fields=['credit_balance', 'subscription_credits', 'topup_credits', 'updated_at'])

    CreditLedger.objects.create(
        user=user,
        entry_type=entry_type,
        credits_change=-amount,
        balance_after=new_balance,
        description=description,
        reference=reference,
        metadata=metadata or {},
    )
    return True, new_balance, from_sub, from_topup


@transaction.atomic
def refund_to_bucket(
    user,
    amount: int,
    restore_sub_credits: int = 0,
    description: str = '',
    reference: str = '',
    metadata: dict = None,
) -> int:
    """
    Atomically refund `amount` credits back to `user`, restoring up to `restore_sub_credits`
    into `subscription_credits` so expiring credits are not laundered into permanent topup credits.
    """
    _validate_int_amount(amount, name='refund_to_bucket amount')
    sub = _lock_subscription(user)

    to_sub = min(amount, max(0, int(restore_sub_credits)))
    to_topup = amount - to_sub

    sub.subscription_credits += to_sub
    sub.topup_credits += to_topup
    new_balance = sub.subscription_credits + sub.topup_credits
    if new_balance > MAX_CREDIT_BALANCE:
        raise ValueError(f"Resulting balance exceeds maximum credit ceiling ({MAX_CREDIT_BALANCE}).")
    sub.credit_balance = new_balance
    sub.save(update_fields=['credit_balance', 'subscription_credits', 'topup_credits', 'updated_at'])

    CreditLedger.objects.create(
        user=user,
        entry_type=CreditLedger.EntryType.REFUND,
        credits_change=amount,
        balance_after=new_balance,
        description=description,
        reference=reference,
        metadata=metadata or {},
    )
    return new_balance


@transaction.atomic
def revoke_up_to(
    user,
    max_amount: int,
    entry_type: str,
    description: str = '',
    reference: str = '',
    metadata: dict = None,
) -> int:
    """
    Atomically revoke up to `max_amount` credits under `select_for_update()`
    (used by chargeback/refund webhooks so concurrent spends cannot skip revocation).
    """
    _validate_int_amount(max_amount, name='revoke_up_to max_amount')
    sub = _lock_subscription(user)
    revoke_amt = min(max_amount, sub.credit_balance)
    if revoke_amt <= 0:
        return 0

    remaining = revoke_amt
    from_sub = min(sub.subscription_credits, remaining)
    sub.subscription_credits -= from_sub
    remaining -= from_sub
    if remaining > 0:
        sub.topup_credits = max(0, sub.topup_credits - remaining)

    new_balance = sub.subscription_credits + sub.topup_credits
    sub.credit_balance = new_balance
    sub.save(update_fields=['credit_balance', 'subscription_credits', 'topup_credits', 'updated_at'])

    CreditLedger.objects.create(
        user=user,
        entry_type=entry_type,
        credits_change=-revoke_amt,
        balance_after=new_balance,
        description=description,
        reference=reference,
        metadata=metadata or {},
    )
    return revoke_amt


@transaction.atomic
def set_balance(
    user,
    new_balance: int,
    entry_type: str | None = None,
    description: str = '',
    reference: str = '',
    metadata: dict = None,
) -> int:
    """
    Atomically set a user's balance to an exact non-negative value (admin override).
    Preserves expiring subscription_credits where possible instead of converting them
    into non-expiring topup_credits, and computes delta & entry_type under row lock.
    """
    _validate_int_amount(new_balance, name='new_balance', allow_zero=True)

    sub = _lock_subscription(user)
    prev_balance = sub.credit_balance
    delta = new_balance - prev_balance

    if delta == 0:
        return new_balance

    if new_balance >= sub.subscription_credits:
        sub.topup_credits = new_balance - sub.subscription_credits
    else:
        sub.subscription_credits = new_balance
        sub.topup_credits = 0

    sub.credit_balance = new_balance
    sub.save(update_fields=['credit_balance', 'subscription_credits', 'topup_credits', 'updated_at'])

    resolved_entry_type = entry_type or (
        CreditLedger.EntryType.ADMIN_GRANT if delta >= 0 else CreditLedger.EntryType.ADMIN_DEDUCT
    )
    merged_meta = dict(metadata or {})
    merged_meta.setdefault('previous_balance', prev_balance)

    CreditLedger.objects.create(
        user=user,
        entry_type=resolved_entry_type,
        credits_change=delta,
        balance_after=new_balance,
        description=description,
        reference=reference,
        metadata=merged_meta,
    )

    logger.info(
        f"Set balance for {user.email} to {new_balance} "
        f"(delta {delta:+d}, {resolved_entry_type})"
    )
    return new_balance
