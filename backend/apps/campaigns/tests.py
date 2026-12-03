from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase

from apps.accounts.models import Workspace, WorkspaceMembership
from apps.billing.models import CreditLedger
from apps.billing.services import wallet
from apps.billing.services.enforcement import (
    check_and_deduct_for_workspace,
    require_workspace_credits,
)
from tasks.fetch_tasks import _extract_ig_post_metrics


class InstagramPostMetricsExtractionTests(SimpleTestCase):
    def test_extracts_graphql_reel_metrics(self):
        payload = {
            "data": {
                "xdt_shortcode_media": {
                    "edge_media_preview_like": {"count": 1200},
                    "edge_media_to_parent_comment": {"count": 85},
                    "video_play_count": 45000,
                    "reshare_count": 310,
                    "saved_count": 140,
                    "taken_at_timestamp": 1733000000,
                }
            }
        }
        result = _extract_ig_post_metrics(payload)
        self.assertEqual(result["likes"], 1200)
        self.assertEqual(result["comments_count"], 85)
        self.assertEqual(result["views"], 45000)
        self.assertEqual(result["shares"], 310)
        self.assertEqual(result["saves"], 140)
        self.assertEqual(result["pub_date_str"], 1733000000)

    def test_extracts_items_array_with_ig_play_count(self):
        payload = {
            "data": {
                "items": [
                    {
                        "like_count": 500,
                        "comment_count": 40,
                        "ig_play_count": 18200,
                        "share_count": 22,
                        "save_count": 19,
                    }
                ]
            }
        }
        result = _extract_ig_post_metrics(payload)
        self.assertEqual(result["likes"], 500)
        self.assertEqual(result["comments_count"], 40)
        self.assertEqual(result["views"], 18200)
        self.assertEqual(result["shares"], 22)
        self.assertEqual(result["saves"], 19)

    def test_image_post_falls_back_to_estimated_views_when_play_count_missing(self):
        payload = {
            "data": {
                "xdt_shortcode_media": {
                    "edge_media_preview_like": {"count": 68691},
                    "edge_media_to_comment": {"count": 2127},
                }
            }
        }
        result = _extract_ig_post_metrics(payload)
        self.assertEqual(result["likes"], 68691)
        self.assertEqual(result["comments_count"], 2127)
        self.assertEqual(result["views"], (68691 + 2127) * 5)
        self.assertEqual(result["shares"], 0)
        self.assertEqual(result["saves"], 0)


class WorkspaceActingUserCreditFallbackTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.owner = User.objects.create_user(
            username="ws_owner", email="ws_owner@example.com", password="pw", is_email_verified=True
        )
        self.member = User.objects.create_user(
            username="ws_member", email="ws_member@example.com", password="pw", is_email_verified=True
        )
        self.outsider = User.objects.create_user(
            username="outsider", email="outsider@example.com", password="pw", is_email_verified=True
        )
        self.workspace = Workspace.objects.create(name="Test WS", type="AGENCY", owner=self.owner)
        WorkspaceMembership.objects.create(workspace=self.workspace, user=self.member, role="ADMIN")

        wallet.get_or_create_subscription(self.owner)
        wallet.add_credits(self.member, 10, entry_type=CreditLedger.EntryType.TOPUP, description="member topup")
        wallet.add_credits(self.outsider, 10, entry_type=CreditLedger.EntryType.TOPUP, description="outsider topup")

    def test_member_requires_explicit_opt_in_to_use_personal_credits(self):
        # Without opt-in, returns 402 with consent metadata and does NOT deduct
        err = require_workspace_credits(self.workspace, 1, action="capture tracked post", acting_user=self.member)
        self.assertIsNotNone(err)
        self.assertEqual(err.status_code, 402)
        self.assertTrue(err.data.get("can_use_personal_credits"))
        self.assertEqual(err.data.get("personal_credits_available"), 10)
        self.assertEqual(err.data.get("available_credits"), 0)

        ok, avail = check_and_deduct_for_workspace(
            workspace=self.workspace,
            required_credits=2,
            entry_type=CreditLedger.EntryType.CAMPAIGN_POLL,
            description="no opt in",
            reference="test_no_opt_in_1",
            acting_user=self.member,
            use_personal_credits=False,
        )
        self.assertFalse(ok)
        self.assertEqual(wallet.get_balance(self.member), 10)

        # With explicit opt-in, succeeds and deducts from member's wallet
        err_opt_in = require_workspace_credits(
            self.workspace, 1, action="capture tracked post", acting_user=self.member, use_personal_credits=True
        )
        self.assertIsNone(err_opt_in)

        ok, new_bal = check_and_deduct_for_workspace(
            workspace=self.workspace,
            required_credits=2,
            entry_type=CreditLedger.EntryType.CAMPAIGN_POLL,
            description="test deduct",
            reference="test_member_fallback_1",
            acting_user=self.member,
            use_personal_credits=True,
        )
        self.assertTrue(ok)
        self.assertEqual(new_bal, 8)
        self.assertEqual(wallet.get_balance(self.owner), 0)

    def test_outsider_with_credits_is_rejected(self):
        err = require_workspace_credits(
            self.workspace, 1, action="capture tracked post", acting_user=self.outsider, use_personal_credits=True
        )
        self.assertIsNotNone(err)
        self.assertEqual(err.status_code, 402)
        self.assertFalse(err.data.get("can_use_personal_credits", False))

        ok, avail = check_and_deduct_for_workspace(
            workspace=self.workspace,
            required_credits=2,
            entry_type=CreditLedger.EntryType.CAMPAIGN_POLL,
            description="test outsider",
            reference="test_outsider_1",
            acting_user=self.outsider,
            use_personal_credits=True,
        )
        self.assertFalse(ok)
        self.assertEqual(avail, 0)
        self.assertEqual(wallet.get_balance(self.outsider), 10)


class CampaignEditFeatureAPITests(TestCase):
    def setUp(self):
        from datetime import date, timedelta
        from decimal import Decimal
        from rest_framework.test import APIClient
        from apps.accounts.models import Brand
        from apps.campaigns.models import Campaign, CampaignInfluencer, TrackedPost
        from apps.influencers.models import Influencer, PlatformMetrics

        self.Campaign = Campaign
        self.CampaignInfluencer = CampaignInfluencer
        self.TrackedPost = TrackedPost
        self.Decimal = Decimal

        User = get_user_model()
        self.admin = User.objects.create_user(
            username="edit_admin", email="edit_admin@example.com", password="pw", is_email_verified=True
        )
        self.viewer = User.objects.create_user(
            username="edit_viewer", email="edit_viewer@example.com", password="pw", is_email_verified=True
        )
        self.outsider = User.objects.create_user(
            username="edit_outsider", email="edit_outsider@example.com", password="pw", is_email_verified=True
        )

        self.ws = Workspace.objects.create(name="Edit WS", owner=self.admin)
        WorkspaceMembership.objects.create(
            workspace=self.ws, user=self.viewer, role=WorkspaceMembership.Roles.VIEWER
        )
        self.other_ws = Workspace.objects.create(name="Other WS", owner=self.outsider)

        self.brand1 = Brand.objects.create(workspace=self.ws, name="Brand One")
        self.brand2 = Brand.objects.create(workspace=self.ws, name="Brand Two")
        self.other_brand = Brand.objects.create(workspace=self.other_ws, name="Foreign Brand")

        self.inf1 = Influencer.objects.create(workspace=self.ws, display_name="Creator One")
        PlatformMetrics.objects.create(
            influencer=self.inf1, platform="IG", followers=10000, avg_views=2500, avg_likes=200, avg_comments=25
        )
        self.inf2 = Influencer.objects.create(workspace=self.ws, display_name="Creator Two")
        PlatformMetrics.objects.create(
            influencer=self.inf2, platform="TT", followers=20000, avg_views=5000, avg_likes=400, avg_comments=50
        )
        self.other_inf = Influencer.objects.create(workspace=self.other_ws, display_name="Foreign Creator")

        self.proposal_campaign = Campaign.objects.create(
            workspace=self.ws,
            name="Proposal Launch",
            brand=self.brand1,
            budget=Decimal("100000.00"),
            currency="NGN",
            start_date=date.today(),
            end_date=date.today() + timedelta(days=14),
            goal="Awareness and visibility",
            status=Campaign.Statuses.PROPOSAL,
        )
        self.ci_prop = CampaignInfluencer.objects.create(
            campaign=self.proposal_campaign, influencer=self.inf1, fee=Decimal("25000.00")
        )

        self.active_campaign = Campaign.objects.create(
            workspace=self.ws,
            name="Active Execution",
            brand=self.brand1,
            budget=Decimal("200000.00"),
            currency="NGN",
            goal="Engagement and community",
            status=Campaign.Statuses.ACTIVE,
        )
        self.ci_active = CampaignInfluencer.objects.create(
            campaign=self.active_campaign, influencer=self.inf1, fee=Decimal("50000.00")
        )
        self.tracked_post = TrackedPost.objects.create(
            campaign_inf=self.ci_active,
            platform=TrackedPost.Platforms.INSTAGRAM,
            post_url="https://www.instagram.com/p/ABC123/",
            status=TrackedPost.Statuses.MONITORING,
        )

        self.completed_campaign = Campaign.objects.create(
            workspace=self.ws,
            name="Done Campaign",
            brand=self.brand1,
            budget=Decimal("50000.00"),
            status=Campaign.Statuses.COMPLETED,
        )

        self.client = APIClient()

    def test_edit_campaign_details_in_proposal_and_execution(self):
        self.client.force_authenticate(user=self.admin)
        for camp in (self.proposal_campaign, self.active_campaign):
            res = self.client.patch(
                f"/api/v1/campaigns/{camp.id}/",
                {
                    "name": f"{camp.name} Updated",
                    "brand": self.brand2.id,
                    "budget": "350000.00",
                    "currency": "USD",
                    "goal": "Custom launch objective",
                    "roi_estimate": "3.50",
                    "status": "COMPLETED",  # must be ignored
                },
                format="json",
            )
            self.assertEqual(res.status_code, 200)
            camp.refresh_from_db()
            self.assertEqual(camp.name, f"{camp.name.replace(' Updated', '')} Updated")
            self.assertEqual(camp.brand_id, self.brand2.id)
            self.assertEqual(camp.budget, self.Decimal("350000.00"))
            self.assertEqual(camp.currency, "USD")
            self.assertEqual(camp.goal, "Custom launch objective")
            self.assertEqual(camp.workspace_id, self.ws.id)
            self.assertNotEqual(camp.status, self.Campaign.Statuses.COMPLETED)

        # Attempting to move campaign to another workspace must be rejected
        res = self.client.patch(
            f"/api/v1/campaigns/{self.proposal_campaign.id}/",
            {"workspace": self.other_ws.id},
            format="json",
        )
        self.assertEqual(res.status_code, 403)
        self.proposal_campaign.refresh_from_db()
        self.assertEqual(self.proposal_campaign.workspace_id, self.ws.id)

    def test_edit_validation_and_security_boundaries(self):
        self.client.force_authenticate(user=self.admin)
        # Foreign brand rejected
        res = self.client.patch(
            f"/api/v1/campaigns/{self.proposal_campaign.id}/",
            {"brand": self.other_brand.id},
            format="json",
        )
        self.assertEqual(res.status_code, 400)

        # Negative budget rejected
        res = self.client.patch(
            f"/api/v1/campaigns/{self.proposal_campaign.id}/",
            {"budget": "-500.00"},
            format="json",
        )
        self.assertEqual(res.status_code, 400)

        # Invalid date range rejected
        res = self.client.patch(
            f"/api/v1/campaigns/{self.proposal_campaign.id}/",
            {"start_date": "2026-12-20", "end_date": "2026-12-10"},
            format="json",
        )
        self.assertEqual(res.status_code, 400)

        # Completed campaign cannot be edited
        res = self.client.patch(
            f"/api/v1/campaigns/{self.completed_campaign.id}/",
            {"name": "Should Fail"},
            format="json",
        )
        self.assertEqual(res.status_code, 400)

        # Viewer cannot edit
        self.client.force_authenticate(user=self.viewer)
        res = self.client.patch(
            f"/api/v1/campaigns/{self.proposal_campaign.id}/",
            {"name": "Viewer Edit"},
            format="json",
        )
        self.assertEqual(res.status_code, 403)

        # Outsider cannot edit
        self.client.force_authenticate(user=self.outsider)
        res = self.client.patch(
            f"/api/v1/campaigns/{self.proposal_campaign.id}/",
            {"name": "Outsider Edit"},
            format="json",
        )
        self.assertIn(res.status_code, (403, 404))

    def test_add_update_and_remove_influencer_recalculates_projections(self):
        self.client.force_authenticate(user=self.admin)

        # Add inf2 to proposal
        res = self.client.post(
            f"/api/v1/campaigns/{self.proposal_campaign.id}/add_influencer/",
            {"influencer_id": self.inf2.id, "fee": "40000.00"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.proposal_campaign.refresh_from_db()
        self.assertEqual(self.proposal_campaign.estimated_reach, 30000)
        self.assertEqual(self.proposal_campaign.estimated_views, 7500)

        # Update fee via update_influencer
        res = self.client.patch(
            f"/api/v1/campaigns/{self.proposal_campaign.id}/update_influencer/",
            {"campaign_influencer_id": self.ci_prop.id, "fee": "35000.00"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.ci_prop.refresh_from_db()
        self.assertEqual(self.ci_prop.fee, self.Decimal("35000.00"))

        # Negative fee rejected
        res = self.client.patch(
            f"/api/v1/campaigns/{self.proposal_campaign.id}/update_influencer/",
            {"campaign_influencer_id": self.ci_prop.id, "fee": "-10"},
            format="json",
        )
        self.assertEqual(res.status_code, 400)

        # Missing fee rejected (must not silently overwrite with 0.00)
        res = self.client.patch(
            f"/api/v1/campaigns/{self.proposal_campaign.id}/update_influencer/",
            {"campaign_influencer_id": self.ci_prop.id},
            format="json",
        )
        self.assertEqual(res.status_code, 400)
        self.ci_prop.refresh_from_db()
        self.assertEqual(self.ci_prop.fee, self.Decimal("35000.00"))

        # Non-integer ID returns 400 instead of 500
        res = self.client.post(
            f"/api/v1/campaigns/{self.proposal_campaign.id}/add_influencer/",
            {"influencer_id": "not-an-int", "fee": "100"},
            format="json",
        )
        self.assertEqual(res.status_code, 400)

        # Completed campaign blocks capture_link and update_influencer_insights
        res = self.client.post(
            f"/api/v1/campaigns/{self.completed_campaign.id}/capture_link/",
            {"campaign_influencer_id": 999, "post_url": "https://www.instagram.com/p/XYZ123/"},
            format="json",
        )
        self.assertEqual(res.status_code, 400)

        # Foreign influencer rejected
        res = self.client.post(
            f"/api/v1/campaigns/{self.proposal_campaign.id}/add_influencer/",
            {"influencer_id": self.other_inf.id, "fee": "1000"},
            format="json",
        )
        self.assertEqual(res.status_code, 404)

        # Remove creator in active execution stage by campaign_influencer_id (cascades TrackedPost)
        res = self.client.post(
            f"/api/v1/campaigns/{self.active_campaign.id}/remove_influencer/",
            {"campaign_influencer_id": self.ci_active.id},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertFalse(self.CampaignInfluencer.objects.filter(pk=self.ci_active.id).exists())
        self.assertFalse(self.TrackedPost.objects.filter(pk=self.tracked_post.id).exists())
        self.active_campaign.refresh_from_db()
        self.assertEqual(self.active_campaign.estimated_reach, 0)
