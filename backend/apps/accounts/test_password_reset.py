from datetime import timedelta
from unittest.mock import patch

from django.core import mail
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.token_blacklist.models import (
    BlacklistedToken,
    OutstandingToken,
)
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import User
from apps.accounts.password_reset import (
    PASSWORD_RESET_TOKEN_MAX_AGE_SECONDS,
    generate_password_reset_token,
)


@override_settings(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    MAILJET_API_KEY="",
    MAILJET_SECRET_KEY="",
    MAILGUN_API_KEY="",
    MAILGUN_DOMAIN="",
    FRONTEND_URL="https://app.senti.test",
)
class PasswordResetFlowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.forgot_url = "/api/v1/auth/forgot-password/"
        self.reset_url = "/api/v1/auth/reset-password/"
        self.user = User.objects.create_user(
            username="reset_tester",
            email="tester@company.com",
            password="OldStrongPassword123!",
            is_email_verified=False,
        )

    @patch("apps.billing.services.anti_abuse.check_rate_limit", return_value=(True, 9, 0))
    def test_forgot_password_unknown_email_returns_200_no_enumeration(self, _mock_rl):
        resp = self.client.post(
            self.forgot_url, {"email": "nonexistent@company.com"}, format="json"
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIn("detail", resp.data)
        self.assertEqual(len(mail.outbox), 0)

    @patch("apps.billing.services.anti_abuse.check_rate_limit", return_value=(True, 9, 0))
    def test_forgot_password_valid_email_sends_reset_and_stores_hash(self, _mock_rl):
        resp = self.client.post(
            self.forgot_url, {"email": "  TESTER@company.com  "}, format="json"
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertIsNotNone(self.user.password_reset_token)
        self.assertIsNotNone(self.user.password_reset_sent_at)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("https://app.senti.test/reset-password?token=", mail.outbox[0].body)
        # Raw token must NOT be stored in plain text
        self.assertNotIn(self.user.password_reset_token, mail.outbox[0].body)

    @patch("apps.billing.services.anti_abuse.check_rate_limit", return_value=(True, 14, 0))
    def test_reset_password_success_blacklists_jwt_and_notifies(self, _mock_rl):
        refresh = RefreshToken.for_user(self.user)
        outstanding = OutstandingToken.objects.get(jti=refresh["jti"])
        self.assertFalse(BlacklistedToken.objects.filter(token=outstanding).exists())

        raw_token = generate_password_reset_token(self.user)
        resp = self.client.post(
            self.reset_url,
            {"token": raw_token, "new_password": "NewStrongPassword456!"},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("NewStrongPassword456!"))
        self.assertFalse(self.user.check_password("OldStrongPassword123!"))
        self.assertIsNone(self.user.password_reset_token)
        self.assertTrue(self.user.is_email_verified)
        self.assertTrue(BlacklistedToken.objects.filter(token=outstanding).exists())
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("password was changed", mail.outbox[0].subject.lower())

    @patch("apps.billing.services.anti_abuse.check_rate_limit", return_value=(True, 14, 0))
    def test_reset_password_token_is_single_use(self, _mock_rl):
        raw_token = generate_password_reset_token(self.user)
        resp1 = self.client.post(
            self.reset_url,
            {"token": raw_token, "new_password": "NewStrongPassword456!"},
            format="json",
        )
        self.assertEqual(resp1.status_code, status.HTTP_200_OK)

        resp2 = self.client.post(
            self.reset_url,
            {"token": raw_token, "new_password": "AnotherPassword789!"},
            format="json",
        )
        self.assertEqual(resp2.status_code, status.HTTP_400_BAD_REQUEST)

    @patch("apps.billing.services.anti_abuse.check_rate_limit", return_value=(True, 14, 0))
    def test_requesting_new_token_invalidates_previous_token(self, _mock_rl):
        token1 = generate_password_reset_token(self.user)
        token2 = generate_password_reset_token(self.user)

        resp1 = self.client.post(
            self.reset_url,
            {"token": token1, "new_password": "NewStrongPassword456!"},
            format="json",
        )
        self.assertEqual(resp1.status_code, status.HTTP_400_BAD_REQUEST)

        resp2 = self.client.post(
            self.reset_url,
            {"token": token2, "new_password": "NewStrongPassword456!"},
            format="json",
        )
        self.assertEqual(resp2.status_code, status.HTTP_200_OK)

    @patch("apps.billing.services.anti_abuse.check_rate_limit", return_value=(True, 14, 0))
    def test_reset_password_rejects_expired_and_tampered_tokens(self, _mock_rl):
        raw_token = generate_password_reset_token(self.user)
        tampered = raw_token[:-1] + ("A" if raw_token[-1] != "A" else "B")

        resp_tampered = self.client.post(
            self.reset_url,
            {"token": tampered, "new_password": "NewStrongPassword456!"},
            format="json",
        )
        self.assertEqual(resp_tampered.status_code, status.HTTP_400_BAD_REQUEST)

        future = timezone.now() + timedelta(seconds=PASSWORD_RESET_TOKEN_MAX_AGE_SECONDS + 10)
        with patch("django.utils.timezone.now", return_value=future):
            # TimestampSigner uses time.time() internally; patch time.time for expiration check
            import time

            with patch("time.time", return_value=time.time() + PASSWORD_RESET_TOKEN_MAX_AGE_SECONDS + 10):
                resp_expired = self.client.post(
                    self.reset_url,
                    {"token": raw_token, "new_password": "NewStrongPassword456!"},
                    format="json",
                )
        self.assertEqual(resp_expired.status_code, status.HTTP_400_BAD_REQUEST)

    @patch("apps.billing.services.anti_abuse.check_rate_limit", return_value=(True, 14, 0))
    def test_reset_password_rejects_weak_password(self, _mock_rl):
        raw_token = generate_password_reset_token(self.user)
        resp = self.client.post(
            self.reset_url,
            {"token": raw_token, "new_password": "123"},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("OldStrongPassword123!"))

    def test_forgot_password_per_email_rate_limit_still_returns_200(self):
        with patch(
            "apps.billing.services.anti_abuse.check_rate_limit",
            side_effect=[(True, 9, 0), (False, 0, 1200)],
        ):
            resp = self.client.post(
                self.forgot_url, {"email": "tester@company.com"}, format="json"
            )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 0)

    def test_reset_password_get_not_allowed(self):
        resp = self.client.get(self.reset_url)
        self.assertEqual(resp.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
