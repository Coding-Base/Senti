from unittest.mock import MagicMock, patch

from django.test import TestCase, override_settings
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.models import Brand, User, Workspace, WorkspaceMembership
from apps.campaigns.models import Campaign
from apps.core.services.storage import download_bytes, upload_bytes
from apps.reports.models import GeneratedReport


class SupabaseStorageServiceTests(TestCase):
    @override_settings(
        SUPABASE_URL="https://proj.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.sig",
        SUPABASE_STORAGE_BUCKET="publications",
    )
    @patch("apps.core.services.storage.requests.post")
    def test_upload_bytes_posts_to_supabase_bucket(self, mock_post):
        mock_post.return_value = MagicMock(status_code=200, text="{}")

        saved_path = upload_bytes("reports\\campaign_1.pdf", b"%PDF-1.4 test")
        self.assertEqual(saved_path, "reports/campaign_1.pdf")
        mock_post.assert_called_once()
        call_url = mock_post.call_args.args[0]
        call_headers = mock_post.call_args.kwargs["headers"]
        self.assertEqual(
            call_url,
            "https://proj.supabase.co/storage/v1/object/publications/reports/campaign_1.pdf",
        )
        self.assertEqual(
            call_headers["Authorization"],
            "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.sig",
        )
        self.assertEqual(call_headers["Content-Type"], "application/pdf")
        self.assertEqual(call_headers["x-upsert"], "true")

    @override_settings(
        SUPABASE_URL="https://proj.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY="sb_secret_test_key_value",
        SUPABASE_STORAGE_BUCKET="publications",
    )
    @patch("apps.core.services.storage.requests.post")
    def test_upload_bytes_with_sb_secret_omits_bearer_header(self, mock_post):
        mock_post.return_value = MagicMock(status_code=200, text="{}")

        upload_bytes("reports/campaign_1.pdf", b"%PDF-1.4 test")
        call_headers = mock_post.call_args.kwargs["headers"]
        self.assertEqual(call_headers["apikey"], "sb_secret_test_key_value")
        self.assertNotIn("Authorization", call_headers)

    @override_settings(
        SUPABASE_URL="https://proj.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY="service-role-secret",
        SUPABASE_STORAGE_BUCKET="publications",
    )
    @patch("apps.core.services.storage.requests.get")
    def test_download_bytes_fetches_from_supabase(self, mock_get):
        mock_get.return_value = MagicMock(
            status_code=200,
            content=b"%PDF-1.4 remote",
            headers={"Content-Type": "application/pdf"},
        )

        result = download_bytes("reports/campaign_1.pdf")
        self.assertEqual(result, (b"%PDF-1.4 remote", "application/pdf"))
        mock_get.assert_called_once()
        self.assertEqual(
            mock_get.call_args.args[0],
            "https://proj.supabase.co/storage/v1/object/authenticated/publications/reports/campaign_1.pdf",
        )

    def test_rejects_path_traversal(self):
        with self.assertRaises(ValueError):
            upload_bytes("../etc/passwd", b"bad")
        self.assertIsNone(download_bytes("../etc/passwd"))


class ReportDownloadEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username="rep_owner",
            email="owner@agency.com",
            password="Password123!",
            role=User.Roles.ADMIN,
        )
        self.workspace = Workspace.objects.create(
            name="Agency", type=Workspace.Types.AGENCY, owner=self.user
        )
        WorkspaceMembership.objects.create(
            workspace=self.workspace,
            user=self.user,
            role=WorkspaceMembership.Roles.ADMIN,
        )
        self.brand = Brand.objects.create(
            workspace=self.workspace, name="Test Brand"
        )
        self.campaign = Campaign.objects.create(
            workspace=self.workspace, brand=self.brand, name="Launch Campaign"
        )
        self.report = GeneratedReport.objects.create(
            campaign=self.campaign,
            report_type=GeneratedReport.ReportTypes.CAMPAIGN_PERFORMANCE,
            status=GeneratedReport.ReportStatus.COMPLETED,
            file_path="reports/campaign_1_report_123.pdf",
            generated_by=self.user,
        )

    @override_settings(
        SUPABASE_URL="https://proj.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY="service-role-secret",
        SUPABASE_STORAGE_BUCKET="publications",
    )
    @patch("apps.core.services.storage.requests.get")
    def test_download_endpoint_streams_from_supabase(self, mock_get):
        mock_get.return_value = MagicMock(
            status_code=200,
            content=b"%PDF-1.4 bytes",
            headers={"Content-Type": "application/pdf"},
        )
        self.client.force_authenticate(user=self.user)
        resp = self.client.get(f"/api/v1/reports/{self.report.id}/download/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.content, b"%PDF-1.4 bytes")
        self.assertIn(
            'filename="campaign_1_report_123.pdf"', resp["Content-Disposition"]
        )
