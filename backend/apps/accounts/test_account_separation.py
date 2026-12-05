from unittest.mock import patch

from django.test import TestCase, override_settings
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.admin_panel.models import AdminInvitation
from apps.admin_panel.serializers import SendAdminInvitationSerializer


@override_settings(SUPER_ADMIN_ACCESS_KEY="super-secret-test-key")
class AdminUserAccountSeparationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin_user = User.objects.create_user(
            username="platform_admin",
            email="admin@sentimetri.com",
            password="AdminPassword123!",
            role=User.Roles.ADMIN,
            is_platform_admin=True,
            admin_role=User.AdminRoles.SUPER_ADMIN,
            is_staff=True,
        )
        self.regular_user = User.objects.create_user(
            username="regular_user",
            email="user@company.com",
            password="UserPassword123!",
            role=User.Roles.ADMIN,
            is_platform_admin=False,
        )

    @patch("apps.billing.services.anti_abuse.check_rate_limit", return_value=(True, 4, 0))
    def test_admin_email_cannot_register_user_account(self, _mock_rl):
        resp = self.client.post(
            "/api/v1/auth/register/",
            {
                "email": "ADMIN@sentimetri.com",
                "password": "StrongPassword123!",
                "workspace_name": "My Agency",
                "workspace_type": "AGENCY",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(User.objects.filter(email__iexact="admin@sentimetri.com").count(), 1)

    @patch("apps.billing.services.anti_abuse.check_rate_limit", return_value=(True, 9, 0))
    def test_user_email_cannot_register_admin_account(self, _mock_rl):
        resp = self.client.post(
            "/api/v1/admin/auth/register/",
            {
                "email": "USER@company.com",
                "password": "StrongPassword123!",
                "access_key": "super-secret-test-key",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.regular_user.refresh_from_db()
        self.assertFalse(self.regular_user.is_platform_admin)

    def test_user_email_cannot_be_invited_or_upgraded_to_admin(self):
        serializer = SendAdminInvitationSerializer(
            data={"email": "user@company.com", "admin_role": AdminInvitation.AdminRoles.SUPPORT}
        )
        self.assertFalse(serializer.is_valid())
        self.assertIn("email", serializer.errors)

        invite = AdminInvitation.objects.create(
            invited_by=self.admin_user,
            email="user@company.com",
            admin_role=AdminInvitation.AdminRoles.SUPPORT,
        )
        resp = self.client.post(
            "/api/v1/admin/auth/accept-invite/",
            {"token": invite.token, "password": "UserPassword123!"},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.regular_user.refresh_from_db()
        self.assertFalse(self.regular_user.is_platform_admin)

    @patch("apps.billing.services.anti_abuse.check_rate_limit", return_value=(True, 14, 0))
    def test_admin_cannot_login_to_user_portal(self, _mock_rl):
        bad_pw = self.client.post(
            "/api/v1/auth/token/",
            {"email": "admin@sentimetri.com", "password": "WrongPassword!"},
            format="json",
        )
        self.assertEqual(bad_pw.status_code, status.HTTP_401_UNAUTHORIZED)

        good_pw = self.client.post(
            "/api/v1/auth/token/",
            {"email": "admin@sentimetri.com", "password": "AdminPassword123!"},
            format="json",
        )
        self.assertEqual(good_pw.status_code, status.HTTP_403_FORBIDDEN)

    @override_settings(GOOGLE_OAUTH_CLIENT_ID="test-client-id.apps.googleusercontent.com")
    @patch("apps.accounts.google_auth.validate_email_domain")
    @patch("apps.accounts.google_auth.check_rate_limit", return_value=(True, 19, 0))
    @patch("google.oauth2.id_token.verify_oauth2_token")
    def test_admin_cannot_sign_in_via_user_google_auth(self, mock_verify, _mock_rl, _mock_mx):
        mock_verify.return_value = {
            "email": "admin@sentimetri.com",
            "email_verified": True,
        }
        resp = self.client.post(
            "/api/v1/auth/google/",
            {"credential": "fake-token"},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)
