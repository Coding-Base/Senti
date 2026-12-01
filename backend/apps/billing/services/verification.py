"""
Email Verification & Free Trial Provisioning Service
====================================================
Issues signed, single-use, 24-hour verification tokens and atomically grants
the 50-credit Free Trial ONLY once per verified canonical email identity.
"""

import hashlib
import hmac
import logging
import secrets

from django.conf import settings
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner
from django.db import transaction
from django.utils import timezone
from django.contrib.auth import get_user_model

from apps.billing.models import CreditLedger, SubscriptionPlan, UserSubscription
from apps.billing.services import wallet
from apps.billing.services.email_normalize import compute_canonical_hash

logger = logging.getLogger(__name__)
User = get_user_model()

VERIFICATION_TOKEN_MAX_AGE_SECONDS = 86400  # 24 hours
_SIGNER_SALT = 'senti-email-verify'


class VerificationTokenError(Exception):
    """Raised when an email verification token is invalid, expired, or already used."""


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode('utf-8')).hexdigest()


def generate_verification_token(user) -> str:
    """
    Generate a signed, single-use verification token for `user` and store its
    SHA-256 digest on `user.email_verification_token`.
    """
    signer = TimestampSigner(salt=_SIGNER_SALT)
    nonce = secrets.token_urlsafe(16)
    raw_token = signer.sign(f"{user.pk}:{nonce}")

    user.email_verification_token = _hash_token(raw_token)
    user.email_verification_sent_at = timezone.now()
    user.save(update_fields=['email_verification_token', 'email_verification_sent_at'])
    return raw_token


def send_verification_email(user, raw_token: str) -> bool:
    """
    Send the verification link email using Mailgun (if configured) or Django email backend.
    """
    frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:3000').rstrip('/')
    verify_url = f"{frontend_url}/verify-email?token={raw_token}"

    context = {
        'user': user,
        'verify_url': verify_url,
        'expires_hours': 24,
        'trial_credits': getattr(settings, 'FREE_TRIAL_CREDITS', 50),
    }
    subject = "Verify your Senti email to activate your 50 free credits"

    try:
        from apps.core.services.email import _send
        return _send(
            subject=subject,
            html_template='emails/verify_email.html',
            txt_template='emails/verify_email.txt',
            context=context,
            recipient_email=user.email,
        )
    except Exception as exc:
        logger.error("Failed to send verification email to %s: %s", user.email, exc)
        return False


@transaction.atomic
def verify_email_token(raw_token: str) -> tuple:
    """
    Verify a signed, single-use email verification token and provision the
    50-credit Free Trial if this canonical email identity has not claimed one yet.

    Returns:
        (user, trial_granted: bool, detail: str)
    """
    if not raw_token or not isinstance(raw_token, str):
        raise VerificationTokenError("Verification token is required.")

    signer = TimestampSigner(salt=_SIGNER_SALT)
    try:
        unsigned = signer.unsign(raw_token, max_age=VERIFICATION_TOKEN_MAX_AGE_SECONDS)
    except SignatureExpired as exc:
        raise VerificationTokenError("Verification link has expired. Please request a new one.") from exc
    except BadSignature as exc:
        raise VerificationTokenError("Invalid verification link.") from exc

    try:
        user_id_str, _nonce = unsigned.split(':', 1)
        user_id = int(user_id_str)
    except (ValueError, TypeError) as exc:
        raise VerificationTokenError("Malformed verification token.") from exc

    try:
        user = User.objects.select_for_update().get(pk=user_id)
    except User.DoesNotExist as exc:
        raise VerificationTokenError("User account not found.") from exc

    if not user.is_active:
        raise VerificationTokenError("Account is disabled.")

    expected_hash = user.email_verification_token or ''
    provided_hash = _hash_token(raw_token)
    if not expected_hash or not hmac.compare_digest(expected_hash, provided_hash):
        raise VerificationTokenError("Verification link is invalid or has already been used.")

    # Mark verified and consume single-use token
    user.is_email_verified = True
    user.email_verification_token = None
    user.save(update_fields=['is_email_verified', 'email_verification_token'])

    trial_granted, message = grant_free_trial_if_eligible(user, source="email_verification")
    return user, trial_granted, message


@transaction.atomic
def grant_free_trial_if_eligible(user, source: str = "email_verification") -> tuple[bool, str]:
    """
    Atomically provision the 50-credit Free Trial for `user` ONLY if this
    canonical email identity has not already claimed one.

    Returns:
        (trial_granted: bool, detail: str)
    """
    canonical_hash = compute_canonical_hash(user.email)
    sub = wallet._lock_subscription(user)

    if canonical_hash and not sub.canonical_email_hash:
        sub.canonical_email_hash = canonical_hash
        sub.save(update_fields=['canonical_email_hash', 'updated_at'])

    already_claimed_by_alias = False
    if canonical_hash:
        # Lock matching rows in deterministic order to prevent concurrent alias race conditions
        alias_qs = (
            UserSubscription.objects.select_for_update()
            .filter(canonical_email_hash=canonical_hash, free_trial_claimed=True)
            .exclude(user=user)
            .order_by('id')
        )
        already_claimed_by_alias = alias_qs.exists()

    if sub.free_trial_claimed or already_claimed_by_alias:
        if already_claimed_by_alias:
            logger.warning(
                "Blocked duplicate free-trial claim via email alias for %s (hash=%s, source=%s)",
                user.email,
                canonical_hash[:12],
                source,
            )
        return False, "Email verified. Free trial was already claimed for this email identity."

    # Grant 50-credit Free Trial atomically without clobbering an existing active paid plan
    trial_plan = SubscriptionPlan.objects.filter(
        is_free_trial=True, is_active=True, is_archived=False
    ).first()
    trial_credits = (
        trial_plan.credits_per_cycle
        if trial_plan and trial_plan.credits_per_cycle > 0
        else int(getattr(settings, 'FREE_TRIAL_CREDITS', 50))
    )

    sub.free_trial_claimed = True
    update_fields = ['free_trial_claimed', 'updated_at']
    has_active_paid_plan = (
        sub.plan is not None
        and not sub.plan.is_free_trial
        and sub.subscription_status == UserSubscription.SubscriptionStatus.ACTIVE
    )
    if not has_active_paid_plan:
        sub.plan = trial_plan
        sub.subscription_status = UserSubscription.SubscriptionStatus.ACTIVE
        sub.current_period_start = timezone.now()
        sub.current_period_end = None  # One-time non-renewing trial
        update_fields.extend([
            'plan', 'subscription_status', 'current_period_start', 'current_period_end'
        ])
    sub.save(update_fields=update_fields)

    ref_prefix = "free_trial_google" if source == "google" else "free_trial"
    desc_suffix = "via Google sign-up" if source == "google" else "upon email verification"
    wallet.add_credits(
        user=user,
        amount=trial_credits,
        entry_type=CreditLedger.EntryType.FREE_TRIAL,
        description=f"{trial_credits}-credit Free Trial granted {desc_suffix} ({user.email})",
        reference=f"{ref_prefix}_{user.id}",
    )

    return True, f"Email verified! {trial_credits} free trial credits have been added to your account."
