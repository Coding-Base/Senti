from unittest.mock import patch
from django.test import TestCase, override_settings
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.models import User, Workspace, WorkspaceMembership
from apps.billing.services import wallet


class _FakeRedis:
    def __init__(self):
        self.store = {}

    def setex(self, key, _ttl, val):
        self.store[key] = val

    def delete(self, key):
        return 1 if self.store.pop(key, None) is not None else 0


@override_settings(GOOGLE_OAUTH_CLIENT_ID="test-client-id.apps.googleusercontent.com")
class GoogleAuthViewTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = "/api/v1/auth/google/"
        self.fake_redis = _FakeRedis()

    @patch("apps.accounts.google_auth.check_rate_limit", return_value=(True, 19, 0))
    @patch("google.oauth2.id_token.verify_oauth2_token")
    def test_new_user_two_step_onboarding_grants_trial(self, mock_verify, _mock_rl):
        mock_verify.return_value = {
            "email": "newfounder@agency.com",
            "email_verified": True,
            "given_name": "Ada",
            "family_name": "Lovelace",
        }

        with patch("apps.accounts.google_auth.get_redis_client", return_value=self.fake_redis):
            # Step 1: send Google credential -> 202 needs_workspace
            resp1 = self.client.post(self.url, {"credential": "fake-id-token"}, format="json")
            self.assertEqual(resp1.status_code, status.HTTP_202_ACCEPTED)
            self.assertEqual(resp1.data["status"], "needs_workspace")
            self.assertEqual(resp1.data["email"], "newfounder@agency.com")
            self.assertEqual(resp1.data["display_name"], "Ada Lovelace")
            pending_token = resp1.data["google_token"]
            self.assertTrue(pending_token)

            # Step 2: submit workspace_name -> 200 + JWT + 50 trial credits
            resp2 = self.client.post(
                self.url,
                {"pending_token": pending_token, "workspace_name": "Analytical Engine Agency"},
                format="json",
            )
            self.assertEqual(resp2.status_code, status.HTTP_200_OK)
            self.assertIn("access", resp2.data)
            self.assertIn("refresh", resp2.data)
            self.assertTrue(resp2.data["is_new_user"])
            self.assertTrue(resp2.data["trial_granted"])

            # Replay of same pending_token must be rejected
            resp_replay = self.client.post(
                self.url,
                {"pending_token": pending_token, "workspace_name": "Another Agency"},
                format="json",
            )
            self.assertEqual(resp_replay.status_code, status.HTTP_400_BAD_REQUEST)

        user = User.objects.get(email="newfounder@agency.com")
        self.assertTrue(user.is_email_verified)
        self.assertFalse(user.has_usable_password())
        self.assertEqual(user.first_name, "Ada")
        self.assertEqual(user.last_name, "Lovelace")

        ws = Workspace.objects.get(owner=user)
        self.assertEqual(ws.name, "Analytical Engine Agency")
        self.assertEqual(ws.type, Workspace.Types.AGENCY)
        self.assertTrue(
            WorkspaceMembership.objects.filter(
                workspace=ws, user=user, role=WorkspaceMembership.Roles.ADMIN
            ).exists()
        )
        self.assertEqual(wallet.get_balance(user), 50)

    @patch("apps.accounts.google_auth.check_rate_limit", return_value=(True, 19, 0))
    @patch("google.oauth2.id_token.verify_oauth2_token")
    def test_existing_unverified_user_auto_linked_and_verified(self, mock_verify, _mock_rl):
        user = User.objects.create_user(
            username="existing_user",
            email="existing@agency.com",
            password="StrongPassword123!",
            is_email_verified=False,
        )
        mock_verify.return_value = {
            "email": "existing@agency.com",
            "email_verified": True,
            "given_name": "Existing",
            "family_name": "User",
        }

        resp = self.client.post(self.url, {"credential": "fake-id-token"}, format="json")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIn("access", resp.data)
        self.assertFalse(resp.data["is_new_user"])
        self.assertTrue(resp.data["trial_granted"])

        user.refresh_from_db()
        self.assertTrue(user.is_email_verified)
        self.assertFalse(user.has_usable_password())
        self.assertIsNone(user.email_verification_token)
        self.assertEqual(wallet.get_balance(user), 50)

    @patch("apps.accounts.google_auth.check_rate_limit", return_value=(True, 19, 0))
    @patch("google.oauth2.id_token.verify_oauth2_token")
    def test_disabled_user_returns_403(self, mock_verify, _mock_rl):
        User.objects.create_user(
            username="disabled_user",
            email="disabled@agency.com",
            password="StrongPassword123!",
            is_active=False,
        )
        mock_verify.return_value = {
            "email": "disabled@agency.com",
            "email_verified": True,
        }
        resp = self.client.post(self.url, {"credential": "fake-id-token"}, format="json")
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

    @patch("apps.accounts.google_auth.check_rate_limit", return_value=(True, 19, 0))
    @patch("google.oauth2.id_token.verify_oauth2_token")
    def test_redis_unavailable_fails_closed_with_503(self, mock_verify, _mock_rl):
        mock_verify.return_value = {
            "email": "redisdown@agency.com",
            "email_verified": True,
        }
        with patch("apps.accounts.google_auth.get_redis_client", side_effect=ConnectionError("redis down")):
            resp = self.client.post(self.url, {"credential": "fake-id-token"}, format="json")
        self.assertEqual(resp.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)

    @patch("apps.accounts.google_auth.check_rate_limit", return_value=(True, 19, 0))
    @patch("google.oauth2.id_token.verify_oauth2_token")
    def test_unverified_google_email_rejected(self, mock_verify, _mock_rl):
        mock_verify.return_value = {
            "email": "unverified@example.com",
            "email_verified": False,
        }
        resp = self.client.post(self.url, {"credential": "fake-id-token"}, format="json")
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    @patch("apps.accounts.google_auth.check_rate_limit", return_value=(True, 19, 0))
    def test_invalid_pending_token_or_empty_workspace_rejected(self, _mock_rl):
        resp_empty = self.client.post(
            self.url,
            {"pending_token": "anything", "workspace_name": "   "},
            format="json",
        )
        self.assertEqual(resp_empty.status_code, status.HTTP_400_BAD_REQUEST)

        resp_bad_tok = self.client.post(
            self.url,
            {"pending_token": "tampered-token", "workspace_name": "Valid Name"},
            format="json",
        )
        self.assertEqual(resp_bad_tok.status_code, status.HTTP_400_BAD_REQUEST)
