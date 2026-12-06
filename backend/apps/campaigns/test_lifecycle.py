from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.models import Brand, User, Workspace, WorkspaceMembership
from apps.campaigns.models import Campaign, CampaignInfluencer, TrackedPost
from apps.campaigns.services.lifecycle import complete_expired_campaigns
from apps.influencers.models import Influencer


class CampaignLifecycleTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            username="lc_admin",
            email="lc_admin@agency.com",
            password="Password123!",
            role=User.Roles.ADMIN,
        )
        self.viewer = User.objects.create_user(
            username="lc_viewer",
            email="lc_viewer@agency.com",
            password="Password123!",
            role=User.Roles.VIEWER,
        )
        self.outsider = User.objects.create_user(
            username="lc_outsider",
            email="lc_outsider@other.com",
            password="Password123!",
            role=User.Roles.ADMIN,
        )
        self.workspace = Workspace.objects.create(
            name="Agency", type=Workspace.Types.AGENCY, owner=self.admin
        )
        WorkspaceMembership.objects.create(
            workspace=self.workspace, user=self.admin, role=WorkspaceMembership.Roles.ADMIN
        )
        WorkspaceMembership.objects.create(
            workspace=self.workspace, user=self.viewer, role=WorkspaceMembership.Roles.VIEWER
        )
        self.brand = Brand.objects.create(workspace=self.workspace, name="Brand")
        self.influencer = Influencer.objects.create(
            workspace=self.workspace, display_name="Creator One"
        )

    def _attach_post(self, campaign, post_status=TrackedPost.Statuses.MONITORING):
        ci = CampaignInfluencer.objects.create(campaign=campaign, influencer=self.influencer)
        return TrackedPost.objects.create(
            campaign_inf=ci,
            platform=TrackedPost.Platforms.INSTAGRAM,
            post_url="https://www.instagram.com/p/test123/",
            status=post_status,
            next_poll_at=timezone.now(),
        )

    def test_admin_can_end_active_campaign_and_blocks_resume_or_edit(self):
        campaign = Campaign.objects.create(
            workspace=self.workspace,
            brand=self.brand,
            name="Rolling Campaign",
            status=Campaign.Statuses.ACTIVE,
            end_date=None,
        )
        post = self._attach_post(campaign)

        self.client.force_authenticate(user=self.admin)
        resp = self.client.post(f"/api/v1/campaigns/{campaign.id}/end/", {}, format="json")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["status"], Campaign.Statuses.COMPLETED)

        campaign.refresh_from_db()
        post.refresh_from_db()
        self.assertEqual(campaign.status, Campaign.Statuses.COMPLETED)
        self.assertEqual(post.status, TrackedPost.Statuses.PAUSED)
        self.assertIsNone(post.next_poll_at)

        # Cannot end twice, resume, pause, or edit an ended campaign
        self.assertEqual(
            self.client.post(f"/api/v1/campaigns/{campaign.id}/end/", {}, format="json").status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post(f"/api/v1/campaigns/{campaign.id}/restart/", {}, format="json").status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post(f"/api/v1/campaigns/{campaign.id}/stop/", {}, format="json").status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.patch(f"/api/v1/campaigns/{campaign.id}/", {"name": "Renamed"}, format="json").status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_cannot_end_proposal_campaign(self):
        campaign = Campaign.objects.create(
            workspace=self.workspace,
            brand=self.brand,
            name="Proposal",
            status=Campaign.Statuses.PROPOSAL,
        )
        self.client.force_authenticate(user=self.admin)
        resp = self.client.post(f"/api/v1/campaigns/{campaign.id}/end/", {}, format="json")
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_viewer_and_outsider_cannot_end_campaign(self):
        campaign = Campaign.objects.create(
            workspace=self.workspace,
            brand=self.brand,
            name="Protected",
            status=Campaign.Statuses.ACTIVE,
        )
        self.client.force_authenticate(user=self.viewer)
        self.assertEqual(
            self.client.post(f"/api/v1/campaigns/{campaign.id}/end/", {}, format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.client.force_authenticate(user=self.outsider)
        self.assertEqual(
            self.client.post(f"/api/v1/campaigns/{campaign.id}/end/", {}, format="json").status_code,
            status.HTTP_404_NOT_FOUND,
        )

    def test_expired_end_date_auto_completes_while_rolling_or_future_stays_active(self):
        today = timezone.localdate()
        expired = Campaign.objects.create(
            workspace=self.workspace,
            brand=self.brand,
            name="Expired",
            status=Campaign.Statuses.ACTIVE,
            end_date=today - timedelta(days=1),
        )
        expired_post = self._attach_post(expired)

        rolling = Campaign.objects.create(
            workspace=self.workspace,
            brand=self.brand,
            name="Rolling",
            status=Campaign.Statuses.ACTIVE,
            end_date=None,
        )
        future = Campaign.objects.create(
            workspace=self.workspace,
            brand=self.brand,
            name="Future",
            status=Campaign.Statuses.ACTIVE,
            end_date=today + timedelta(days=3),
        )

        completed_count = complete_expired_campaigns()
        self.assertEqual(completed_count, 1)

        expired.refresh_from_db()
        expired_post.refresh_from_db()
        rolling.refresh_from_db()
        future.refresh_from_db()

        self.assertEqual(expired.status, Campaign.Statuses.COMPLETED)
        self.assertEqual(expired_post.status, TrackedPost.Statuses.PAUSED)
        self.assertIsNone(expired_post.next_poll_at)
        self.assertEqual(rolling.status, Campaign.Statuses.ACTIVE)
        self.assertEqual(future.status, Campaign.Statuses.ACTIVE)
