"""
Password Reset Service
======================
Issues signed, single-use, 1-hour password reset tokens (SHA-256 hashed at rest),
validates new passwords against Django's AUTH_PASSWORD_VALIDATORS, and blacklists
all outstanding SimpleJWT refresh tokens upon successful reset.
"""

import hashlib
import hmac
import logging
import secrets

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner
from django.db import transaction
from django.utils import timezone

logger = logging.getLogger(__name__)
User = get_user_model()

PASSWORD_RESET_TOKEN_MAX_AGE_SECONDS = 3600  # 1 hour
_SIGNER_SALT = "senti-password-reset"


class PasswordResetTokenError(Exception):
    """Raised when a password reset token is missing, invalid, expired, or already used."""


class PasswordResetValidationError(Exception):
    """Raised when the proposed new password fails password complexity validation."""


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def generate_password_reset_token(user) -> str:
    """
    Generate a signed, single-use password reset token for `user` and store its
    SHA-256 digest on `user.password_reset_token`.
    Overwriting `password_reset_token` automatically invalidates any prior unused token.
    """
    signer = TimestampSigner(salt=_SIGNER_SALT)
    nonce = secrets.token_urlsafe(16)
    raw_token = signer.sign(f"{user.pk}:{nonce}")

    user.password_reset_token = _hash_token(raw_token)
    user.password_reset_sent_at = timezone.now()
    user.save(update_fields=["password_reset_token", "password_reset_sent_at"])
    return raw_token


def blacklist_user_tokens(user) -> None:
    """Invalidate all outstanding SimpleJWT refresh tokens for `user`."""
    try:
        from rest_framework_simplejwt.token_blacklist.models import (
            BlacklistedToken,
            OutstandingToken,
        )

        for token_obj in OutstandingToken.objects.filter(user=user):
            BlacklistedToken.objects.get_or_create(token=token_obj)
    except Exception as exc:
        logger.warning("Failed to blacklist JWT tokens for user %s: %s", user.pk, exc)


@transaction.atomic
def reset_password_with_token(raw_token: str, new_password: str):
    """
    Verify a signed, single-use password reset token, validate and set `new_password`,
    consume the token, and revoke all existing JWT sessions.

    Returns the updated `User` instance.
    """
    if not raw_token or not isinstance(raw_token, str):
        raise PasswordResetTokenError("Password reset token is required.")
    if not new_password or not isinstance(new_password, str):
        raise PasswordResetValidationError("New password is required.")

    signer = TimestampSigner(salt=_SIGNER_SALT)
    try:
        unsigned = signer.unsign(raw_token, max_age=PASSWORD_RESET_TOKEN_MAX_AGE_SECONDS)
    except SignatureExpired as exc:
        raise PasswordResetTokenError(
            "Password reset link has expired. Please request a new one."
        ) from exc
    except BadSignature as exc:
        raise PasswordResetTokenError("Invalid password reset link.") from exc

    try:
        user_id_str, _nonce = unsigned.split(":", 1)
        user_id = int(user_id_str)
    except (ValueError, TypeError) as exc:
        raise PasswordResetTokenError("Malformed password reset token.") from exc

    try:
        user = User.objects.select_for_update().get(pk=user_id)
    except User.DoesNotExist as exc:
        raise PasswordResetTokenError("User account not found.") from exc

    if not user.is_active:
        raise PasswordResetTokenError("Account is disabled.")

    expected_hash = user.password_reset_token or ""
    provided_hash = _hash_token(raw_token)
    if not expected_hash or not hmac.compare_digest(expected_hash, provided_hash):
        raise PasswordResetTokenError(
            "Password reset link is invalid or has already been used."
        )

    try:
        validate_password(new_password, user=user)
    except DjangoValidationError as exc:
        msg = exc.messages[0] if exc.messages else "Password does not meet complexity requirements."
        raise PasswordResetValidationError(msg) from exc

    user.set_password(new_password)
    user.password_reset_token = None
    update_fields = ["password", "password_reset_token"]

    # Completing a password reset via signed email link proves inbox ownership.
    if not user.is_email_verified:
        user.is_email_verified = True
        user.email_verification_token = None
        update_fields.extend(["is_email_verified", "email_verification_token"])

    user.save(update_fields=update_fields)
    blacklist_user_tokens(user)
    return user
