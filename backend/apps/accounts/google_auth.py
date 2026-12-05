"""
Google OAuth2 Sign-In / Sign-Up
================================
Accepts a Google ID token (credential) from the frontend Google Identity Services
sign-in button and exchanges it for Senti SimpleJWT tokens.

Flow:
  1. Frontend sends POST /api/v1/auth/google/ with { credential: "<id_token>" }
  2. We verify the token with Google's public keys and run email domain checks.
  3a. Existing user  -> check is_active, auto-link (invalidating any unverified
      password to prevent pre-hijacking), upgrade is_email_verified, grant trial
      if eligible, return JWT.
  3b. New user       -> return 202 Accepted with
      { status: "needs_workspace", google_token: <single_use_pending_token>, email, display_name }
      so the frontend can show the 1-step onboarding screen.
  3c. Step 2: Frontend sends { pending_token, workspace_name } ->
      consumes single-use pending_token, creates User + Workspace + Membership +
      UserSubscription atomically, grants 50 Free Trial credits, returns JWT.
"""

import json
import logging
import secrets
import uuid

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner
from django.db import IntegrityError, transaction
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import Workspace, WorkspaceMembership
from apps.billing.models import UserSubscription
from apps.billing.services.anti_abuse import (
    check_rate_limit,
    get_client_ip,
    validate_email_domain,
)
from apps.billing.services.email_normalize import compute_canonical_hash
from apps.billing.services.redis_client import get_redis_client
from apps.billing.services.verification import grant_free_trial_if_eligible

logger = logging.getLogger(__name__)
User = get_user_model()

_PENDING_SALT = "senti-google-pending"
_PENDING_MAX_AGE = 600  # 10 minutes
_PENDING_REDIS_PREFIX = "google_pending:"
_GOOGLE_REQUEST = None


class ServiceUnavailableError(Exception):
    """Raised when an upstream dependency (Redis or Google OAuth config) is unavailable."""


def _get_google_request():
    """Return a module-level cached google-auth Request to reuse HTTP connections & JWKS cache."""
    global _GOOGLE_REQUEST
    if _GOOGLE_REQUEST is None:
        from google.auth.transport import requests as google_requests
        _GOOGLE_REQUEST = google_requests.Request()
    return _GOOGLE_REQUEST


# ---------------------------------------------------------------------------
# Token verification
# ---------------------------------------------------------------------------

def _verify_google_id_token(credential: str) -> dict:
    """
    Verify a Google ID token using google-auth and return the decoded payload.
    Raises ValueError with a user-safe message on failure.
    """
    try:
        from google.oauth2 import id_token as google_id_token
    except ImportError as exc:
        raise RuntimeError(
            "google-auth is not installed. Add 'google-auth' to requirements."
        ) from exc

    client_id = getattr(settings, "GOOGLE_OAUTH_CLIENT_ID", None)
    if not client_id:
        raise RuntimeError("GOOGLE_OAUTH_CLIENT_ID is not configured in settings.")

    try:
        payload = google_id_token.verify_oauth2_token(
            credential,
            _get_google_request(),
            client_id,
        )
    except Exception as exc:
        logger.warning("Google ID token verification failed: %s", exc)
        raise ValueError("Invalid or expired Google credential. Please try again.") from exc

    if payload.get("email_verified") is not True:
        raise ValueError("Google account email is not verified.")

    email = payload.get("email")
    if not isinstance(email, str) or not email.strip():
        raise ValueError("Google account did not provide an email address.")

    return payload


# ---------------------------------------------------------------------------
# Single-use pending-workspace token helpers
# ---------------------------------------------------------------------------

def _sign_pending_token(email: str, name: str) -> str:
    """
    Return a short-lived, single-use signed token encoding the Google-verified
    email, display name, and a random jti stored in Redis.
    Fails closed if Redis is unavailable.
    """
    jti = secrets.token_urlsafe(16)
    try:
        r = get_redis_client()
        r.setex(f"{_PENDING_REDIS_PREFIX}{jti}", _PENDING_MAX_AGE, "1")
    except Exception as exc:
        logger.error("Redis unavailable while storing pending token jti: %s", exc)
        raise ServiceUnavailableError("Authentication service temporarily unavailable. Please try again.") from exc

    signer = TimestampSigner(salt=_PENDING_SALT)
    payload = json.dumps({"email": email, "name": name, "jti": jti}, separators=(",", ":"))
    return signer.sign(payload)


def _consume_pending_token(token: str) -> tuple[str, str]:
    """
    Validate, decode, and consume a single-use pending-workspace token.
    Returns (email, display_name). Raises ValueError on failure or replay.
    """
    signer = TimestampSigner(salt=_PENDING_SALT)
    try:
        unsigned = signer.unsign(token, max_age=_PENDING_MAX_AGE)
    except SignatureExpired as exc:
        raise ValueError("Session expired. Please sign in with Google again.") from exc
    except BadSignature as exc:
        raise ValueError("Invalid session token.") from exc

    try:
        data = json.loads(unsigned)
        email = data["email"]
        name = data["name"]
        jti = data["jti"]
    except (ValueError, KeyError, TypeError) as exc:
        raise ValueError("Malformed session token.") from exc

    # Atomically consume jti in Redis so the token cannot be replayed (fail-closed)
    try:
        r = get_redis_client()
        deleted = r.delete(f"{_PENDING_REDIS_PREFIX}{jti}")
        if deleted == 0:
            raise ValueError("This onboarding session has already been used or expired.")
    except ValueError:
        raise
    except Exception as exc:
        logger.error("Redis unavailable while consuming pending token jti: %s", exc)
        raise ServiceUnavailableError("Authentication service temporarily unavailable. Please try again.") from exc

    return email, name


# ---------------------------------------------------------------------------
# View
# ---------------------------------------------------------------------------

class GoogleAuthView(APIView):
    """
    POST /api/v1/auth/google/

    Body (step 1 — verify Google credential):
        { "credential": "<google_id_token>" }

    Body (step 2 — complete onboarding for brand-new user):
        { "pending_token": "<signed_token>", "workspace_name": "Acme Agency" }
    """

    permission_classes = (permissions.AllowAny,)

    def post(self, request, *args, **kwargs):
        ip = get_client_ip(request) or "unknown"

        allowed, _rem, retry_after = check_rate_limit(
            f"rl:google_auth:{ip}", limit=20, window_seconds=900
        )
        if not allowed:
            return Response(
                {"detail": "Too many requests. Please wait before trying again."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={"Retry-After": str(retry_after)},
            )

        data = request.data if isinstance(request.data, dict) else {}

        # ── STEP 2: Completing onboarding (pending_token + workspace_name) ──
        if "pending_token" in data:
            try:
                return self._complete_onboarding(data, ip)
            except ServiceUnavailableError as exc:
                return Response({"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        # ── STEP 1: Google ID token verification ──
        raw_cred = data.get("credential")
        credential = raw_cred.strip() if isinstance(raw_cred, str) else ""
        if not credential:
            return Response(
                {"detail": "Google credential is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            payload = _verify_google_id_token(credential)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except RuntimeError as exc:
            logger.error("Google OAuth configuration error: %s", exc)
            return Response(
                {"detail": "Google sign-in is not available right now."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        email = payload["email"].strip().lower()
        try:
            validate_email_domain(email)
        except DjangoValidationError as exc:
            msg = exc.messages[0] if getattr(exc, "messages", None) else str(exc)
            return Response({"detail": msg}, status=status.HTTP_400_BAD_REQUEST)

        given_name = payload.get("given_name") or ""
        family_name = payload.get("family_name") or ""
        display_name = f"{given_name} {family_name}".strip() or email.split("@")[0]

        # ── Existing user: auto-link and sign in ──
        existing_resp = self._handle_existing_user(email)
        if existing_resp is not None:
            return existing_resp

        # ── New user: needs workspace name ──
        try:
            pending_token = _sign_pending_token(email, display_name)
        except ServiceUnavailableError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response(
            {
                "status": "needs_workspace",
                "google_token": pending_token,
                "email": email,
                "display_name": display_name,
            },
            status=status.HTTP_202_ACCEPTED,
        )

    # ------------------------------------------------------------------
    def _handle_existing_user(self, email: str) -> Response | None:
        """
        If a user with `email` exists, lock the row, check `is_active`,
        invalidate any unverified pre-registered password (anti-pre-hijacking),
        mark email verified, and grant free trial if eligible.
        Returns None if no user exists.
        """
        with transaction.atomic():
            user = User.objects.select_for_update().filter(email__iexact=email).order_by("id").first()
            if user is None:
                return None

            if not user.is_active:
                return Response(
                    {"detail": "Account is disabled."},
                    status=status.HTTP_403_FORBIDDEN,
                )

            if user.is_platform_admin:
                return Response(
                    {"detail": "This email is registered as an administrator account and cannot be used for a standard user account."},
                    status=status.HTTP_403_FORBIDDEN,
                )

            if not user.is_email_verified:
                # Prevent pre-hijacking: invalidate any attacker-set password
                # on an unverified email+password account before trusting Google.
                if user.has_usable_password():
                    user.set_unusable_password()
                user.is_email_verified = True
                user.email_verification_token = None
                user.save(update_fields=["password", "is_email_verified", "email_verification_token"])

        trial_granted = False
        try:
            trial_granted, _msg = grant_free_trial_if_eligible(user, source="google")
        except Exception as exc:
            logger.error("Failed to grant trial during Google link for %s: %s", email, exc)

        tokens = self._get_tokens(user)
        return Response(
            {**tokens, "is_new_user": False, "trial_granted": trial_granted},
            status=status.HTTP_200_OK,
        )

    # ------------------------------------------------------------------
    def _complete_onboarding(self, data: dict, ip: str) -> Response:
        """Handle step 2: validate pending token + workspace_name and create account."""
        reg_allowed, _rem, reg_retry = check_rate_limit(
            f"rl:register:{ip}", limit=5, window_seconds=3600
        )
        if not reg_allowed:
            return Response(
                {"detail": "Too many registration attempts from this IP. Please try again later."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={"Retry-After": str(reg_retry)},
            )

        raw_token = data.get("pending_token")
        pending_token = raw_token.strip() if isinstance(raw_token, str) else ""
        raw_ws = data.get("workspace_name")
        workspace_name = raw_ws.strip() if isinstance(raw_ws, str) else ""

        if not workspace_name:
            return Response(
                {"detail": "Workspace name is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(workspace_name) > 255:
            return Response(
                {"detail": "Workspace name must be 255 characters or fewer."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            email, display_name = _consume_pending_token(pending_token)
        except ValueError as exc:
            return Response({"detail": exc.args[0] if exc.args else str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        # Do NOT mint JWTs if the account was created concurrently; ask user to sign in again.
        if User.objects.filter(email__iexact=email).exists():
            return Response(
                {"detail": "An account with this email already exists. Please sign in with Google again."},
                status=status.HTTP_409_CONFLICT,
            )

        try:
            user, trial_granted = self._create_google_user(
                email=email,
                display_name=display_name,
                workspace_name=workspace_name,
                signup_ip=ip,
            )
        except IntegrityError:
            return Response(
                {"detail": "An account with this email already exists. Please sign in with Google again."},
                status=status.HTTP_409_CONFLICT,
            )
        except Exception as exc:
            logger.error("Failed to create Google user %s: %s", email, exc)
            return Response(
                {"detail": "Account creation failed. Please try again."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        tokens = self._get_tokens(user)
        return Response(
            {**tokens, "is_new_user": True, "trial_granted": trial_granted},
            status=status.HTTP_200_OK,
        )

    # ------------------------------------------------------------------
    @transaction.atomic
    def _create_google_user(
        self,
        email: str,
        display_name: str,
        workspace_name: str,
        signup_ip: str,
    ) -> tuple:
        """
        Atomically creates: User (is_email_verified=True, unusable password),
        Workspace (AGENCY), WorkspaceMembership (ADMIN), UserSubscription,
        and grants the 50 Free Trial credits.
        """
        base_username = (email.split("@")[0])[:140]
        name_parts = display_name.split(maxsplit=1)
        first_name = name_parts[0][:150] if name_parts else ""
        last_name = name_parts[1][:150] if len(name_parts) > 1 else ""

        user = None
        for _attempt in range(5):
            username = f"{base_username}_{uuid.uuid4().hex[:6]}"
            try:
                # Savepoint prevents IntegrityError from poisoning the outer atomic block in Postgres
                with transaction.atomic():
                    user = User.objects.create_user(
                        username=username,
                        email=email,
                        password=None,
                        first_name=first_name,
                        last_name=last_name,
                        role=User.Roles.ADMIN,
                        is_email_verified=True,
                        signup_ip=signup_ip or None,
                    )
                break
            except IntegrityError:
                if User.objects.filter(email__iexact=email).exists():
                    raise
                continue

        if user is None:
            raise RuntimeError("Could not create user after 5 attempts (username collision).")

        workspace = Workspace.objects.create(
            name=workspace_name,
            type=Workspace.Types.AGENCY,
            owner=user,
        )
        WorkspaceMembership.objects.create(
            workspace=workspace,
            user=user,
            role=WorkspaceMembership.Roles.ADMIN,
        )

        canonical_hash = compute_canonical_hash(email)
        UserSubscription.objects.create(
            user=user,
            credit_balance=0,
            subscription_credits=0,
            topup_credits=0,
            canonical_email_hash=canonical_hash,
        )

        trial_granted, _msg = grant_free_trial_if_eligible(user, source="google")

        logger.info(
            "Created Google user %s (workspace: %s, trial_granted: %s)",
            email, workspace_name, trial_granted,
        )
        return user, trial_granted

    # ------------------------------------------------------------------
    @staticmethod
    def _get_tokens(user: User) -> dict:
        refresh = RefreshToken.for_user(user)
        return {
            "access": str(refresh.access_token),
            "refresh": str(refresh),
        }
