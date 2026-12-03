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
