"""
Payment Fulfillment & Subscription Rollover Service
===================================================
Handles idempotent atomic crediting after Paystack verification or webhook delivery.
"""

from datetime import timedelta
import logging
from typing import Dict, Tuple

from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.billing.encryption import field_encryptor
from apps.billing.models import (
    CreditLedger,
    PaymentTransaction,
    SubscriptionPlan,
    UserSubscription,
)
from apps.billing.services import wallet

logger = logging.getLogger(__name__)


class PaymentVerificationError(Exception):
    """Raised when Paystack verification fails amount, currency, or status checks."""


def _sanitize_paystack_response(data: dict) -> dict:
    """Strip sensitive authorization codes, card metadata, and customer PII before persisting."""
    cleaned = dict(data)
    auth = cleaned.get('authorization')
    if isinstance(auth, dict):
        auth_copy = dict(auth)
        for key in (
            'authorization_code', 'signature', 'account_name',
            'bin', 'last4', 'exp_month', 'exp_year',
        ):
            auth_copy.pop(key, None)
        cleaned['authorization'] = auth_copy
    cust = cleaned.get('customer')
    if isinstance(cust, dict):
        cust_copy = dict(cust)
        for key in ('customer_code', 'email', 'first_name', 'last_name', 'phone'):
            cust_copy.pop(key, None)
        cleaned['customer'] = cust_copy
    return cleaned


def _record_failed_transaction(reference: str, paystack_data: Dict) -> None:
    """Persist FAILED status outside the rolled-back atomic fulfillment block."""
    PaymentTransaction.objects.filter(reference=reference).exclude(
        status=PaymentTransaction.TransactionStatus.SUCCESS
    ).update(
        status=PaymentTransaction.TransactionStatus.FAILED,
        paystack_response=_sanitize_paystack_response(paystack_data),
        updated_at=timezone.now(),
    )


def fulfill_successful_payment(reference: str, paystack_data: Dict) -> Tuple[PaymentTransaction, bool]:
    """
    Atomically verify and fulfill a Paystack payment.
    Idempotent: if PaymentTransaction is already SUCCESS, returns (txn, False) without double-crediting.
    """
    try:
        return _fulfill_atomic(reference, paystack_data)
    except PaymentVerificationError:
        _record_failed_transaction(reference, paystack_data)
        raise


@transaction.atomic
def _fulfill_atomic(reference: str, paystack_data: Dict) -> Tuple[PaymentTransaction, bool]:
    try:
        txn = PaymentTransaction.objects.select_for_update().get(reference=reference)
    except PaymentTransaction.DoesNotExist as exc:
        raise PaymentVerificationError("Unknown payment reference.") from exc

    if txn.status == PaymentTransaction.TransactionStatus.SUCCESS:
        return txn, False

    if txn.status == PaymentTransaction.TransactionStatus.REVERSED:
        raise PaymentVerificationError("Transaction has been reversed and cannot be fulfilled.")

    gateway_status = (paystack_data.get('status') or '').lower()
    if gateway_status != 'success':
        raise PaymentVerificationError(f"Payment not successful (status={gateway_status}).")

    # Anti-tampering & anti-currency-substitution checks
    try:
        paid_amount = int(paystack_data.get('amount', -1))
    except (TypeError, ValueError):
        paid_amount = -1
    paid_currency = (paystack_data.get('currency') or '').upper()

    if paid_amount != txn.amount_kobo or paid_currency != txn.currency.upper():
        logger.error(
            "Payment mismatch for ref=%s: expected %s %s, got %s %s",
            reference, txn.amount_kobo, txn.currency, paid_amount, paid_currency,
        )
        raise PaymentVerificationError("Payment amount or currency mismatch.")

    sub = wallet._lock_subscription(txn.user)
    now = timezone.now()

    if txn.transaction_type == PaymentTransaction.TransactionType.TOPUP:
        wallet.add_credits(
            user=txn.user,
            amount=txn.credits_purchased,
            entry_type=CreditLedger.EntryType.TOPUP,
            description=f"Purchased {txn.credits_purchased} top-up credits ({reference})",
            reference=reference,
        )
    elif txn.transaction_type == PaymentTransaction.TransactionType.SUBSCRIPTION:
        plan = txn.plan
        if not plan:
            raise PaymentVerificationError("Subscription transaction is missing associated plan.")

        # Rollover vs forfeiture check on existing subscription_credits
        is_eligible_rollover = (
            sub.subscription_status == UserSubscription.SubscriptionStatus.ACTIVE
            and sub.plan is not None
            and not sub.plan.is_free_trial
            and (sub.current_period_end is None or sub.current_period_end >= now)
        )

        if sub.subscription_credits > 0:
            if is_eligible_rollover:
                CreditLedger.objects.create(
                    user=txn.user,
                    entry_type=CreditLedger.EntryType.ROLLOVER,
                    credits_change=0,
                    balance_after=sub.credit_balance,
                    description=f"Rolled over {sub.subscription_credits} unused cycle credits on renewal",
                    reference=reference,
                )
            elif sub.plan is not None:
                forfeited = sub.subscription_credits
                sub.subscription_credits = 0
                sub.credit_balance = sub.topup_credits
                sub.save(update_fields=['subscription_credits', 'credit_balance', 'updated_at'])
                CreditLedger.objects.create(
                    user=txn.user,
                    entry_type=CreditLedger.EntryType.EXPIRY_FORFEIT,
                    credits_change=-forfeited,
                    balance_after=sub.credit_balance,
                    description=f"Forfeited {forfeited} unused trial/expired cycle credits before new subscription",
                    reference=reference,
                )

        previous_sub_code = sub.paystack_subscription_code
        previous_plan_id = sub.plan_id

        cycle_days = plan.cycle_days if plan.cycle_days > 0 else 30
        sub.plan = plan
        sub.subscription_status = UserSubscription.SubscriptionStatus.ACTIVE
        sub.current_period_start = now
        sub.current_period_end = now + timedelta(days=cycle_days)
        sub.cancelled_at = None

        sub_code = (
            (paystack_data.get('subscription') or {}).get('subscription_code')
            if isinstance(paystack_data.get('subscription'), dict)
            else paystack_data.get('subscription_code')
        ) or ''
        if sub_code:
            sub.paystack_subscription_code = sub_code
        elif previous_plan_id and previous_plan_id != plan.id:
            # Switching to a different plan invalidates the prior subscription code binding
            sub.paystack_subscription_code = ''

        if previous_sub_code and previous_plan_id and previous_plan_id != plan.id and previous_sub_code != sub_code:
            def _disable_prior_subscription(old_code=previous_sub_code):
                try:
                    from apps.billing.services.paystack import PaystackClient, PaystackError
                    client = PaystackClient()
                    details = client.fetch_subscription(old_code)
                    email_token = (details.get('email_token') or '').strip()
                    if email_token:
                        client.disable_subscription(old_code, email_token)
                except PaystackError as exc:
                    logger.warning("Failed to disable superseded Paystack subscription %s: %s", old_code, exc)

            transaction.on_commit(_disable_prior_subscription)

        if field_encryptor.is_configured():
            cust_code = (paystack_data.get('customer') or {}).get('customer_code', '')
            auth_code = (paystack_data.get('authorization') or {}).get('authorization_code', '')
            if cust_code:
                sub.paystack_customer_code_encrypted = field_encryptor.encrypt(cust_code)
            if auth_code:
                sub.paystack_authorization_code_encrypted = field_encryptor.encrypt(auth_code)
        else:
            logger.warning("FIELD_ENCRYPTION_KEY not configured; skipping encrypted Paystack token storage.")

        sub.save(update_fields=[
            'plan', 'subscription_status', 'current_period_start', 'current_period_end',
            'cancelled_at', 'paystack_subscription_code',
            'paystack_customer_code_encrypted', 'paystack_authorization_code_encrypted',
            'updated_at',
        ])

        wallet.add_credits(
            user=txn.user,
            amount=plan.credits_per_cycle,
            entry_type=CreditLedger.EntryType.SUBSCRIPTION_RENEWAL,
            description=f"Activated/renewed {plan.name} plan ({plan.credits_per_cycle} credits)",
            reference=reference,
        )

    txn.status = PaymentTransaction.TransactionStatus.SUCCESS
    txn.verified_at = now
    txn.paystack_response = _sanitize_paystack_response(paystack_data)
    txn.save(update_fields=['status', 'verified_at', 'paystack_response', 'updated_at'])
    return txn, True


def handle_recurring_invoice_payment(paystack_data: Dict) -> bool:
    """
    Handle Paystack webhook `charge.success` for recurring subscription renewals
    where no pre-initialized `PaymentTransaction` exists in our DB yet.
    """
    reference = paystack_data.get('reference') or ''
    if not reference:
        return False

    plan_code = (
        (paystack_data.get('plan') or {}).get('plan_code')
        if isinstance(paystack_data.get('plan'), dict)
        else paystack_data.get('plan')
    )
    customer_email = (paystack_data.get('customer') or {}).get('email', '').strip().lower()
    if not plan_code or not customer_email:
        logger.warning("Recurring charge.success missing plan_code or customer email (ref=%s).", reference)
        return False

    # Include archived/inactive plans for existing subscribers still billed by Paystack
    plan = SubscriptionPlan.objects.filter(paystack_plan_code=plan_code).first()
    if not plan:
        logger.warning("Recurring charge.success for unknown paystack_plan_code=%s (ref=%s).", plan_code, reference)
        return False

    from django.contrib.auth import get_user_model
    User = get_user_model()
    user = User.objects.filter(email__iexact=customer_email).first()
    if not user:
        logger.warning("Recurring charge.success for unknown customer email=%s (ref=%s).", customer_email, reference)
        return False

    try:
        PaymentTransaction.objects.get_or_create(
            reference=reference,
            defaults={
                'user': user,
                'transaction_type': PaymentTransaction.TransactionType.SUBSCRIPTION,
                'amount_kobo': plan.price_kobo,
                'currency': plan.currency,
                'credits_purchased': plan.credits_per_cycle,
                'plan': plan,
                'status': PaymentTransaction.TransactionStatus.PENDING,
            },
        )
    except IntegrityError:
        pass

    fulfill_successful_payment(reference, paystack_data)
    return True
