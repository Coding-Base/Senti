from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import Brand, Workspace, WorkspaceMembership
from apps.billing.models import CreditLedger, UserSubscription
from apps.billing.services.wallet import add_credits, get_balance
from apps.campaigns.models import Campaign, CampaignInfluencer
from apps.influencers.models import (
    GlobalInfluencer,
    Influencer,
    OrganicBenchmark,
    PlatformMetrics,
    WorkspaceInfluencer,
)
from apps.scoring.services.fake_follower import FakeFollowerDetector

User = get_user_model()


class GlobalCreatorCatalogTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        # User A seeded a global creator earlier
        self.user_a = User.objects.create_user(
            username='seed_user',
            email='seed@example.com',
            password='StrongPassword123!',
            is_email_verified=True,
        )
        self.ws_a = Workspace.objects.create(name='Seed WS', type=Workspace.Types.BRAND, owner=self.user_a)
        WorkspaceMembership.objects.create(workspace=self.ws_a, user=self.user_a, role=WorkspaceMembership.Roles.ADMIN)

        self.global_inf = GlobalInfluencer.objects.create(
            display_name='Mercy Chinwo',
            niche='Gospel & Lifestyle',
            ig_handle='mercychinwo',
            tiktok_handle='mercychinwo1',
            senti_score=84,
            senti_label='STRONG',
            fake_follower_score=78,
            consistency_score=85,
            reach_score=72,
            authenticity_confidence='HIGH',
            last_scraped_at=timezone.now(),
            data_expires_at=timezone.now() + timezone.timedelta(hours=24),
        )
        PlatformMetrics.objects.create(
            global_influencer=self.global_inf,
            platform=PlatformMetrics.Platforms.INSTAGRAM,
            followers=250_000,
            engagement_rate=4.2,
            avg_views=50_000,
            avg_likes=10_000,
            avg_comments=500,
            resonance_efficiency=79.5,
        )
        OrganicBenchmark.objects.create(
            global_influencer=self.global_inf,
            platform=OrganicBenchmark.Platforms.INSTAGRAM,
            post_url='https://instagram.com/p/mercy123/',
            views=60_000,
            likes=12_000,
            comments_count=450,
            engagement_total=12_450,
            post_text='Grateful for everything!',
        )

        # Brand new User B with brand new workspace
        self.user_b = User.objects.create_user(
            username='new_user',
            email='newbuyer@example.com',
            password='StrongPassword123!',
            is_email_verified=True,
        )
        self.ws_b = Workspace.objects.create(name='New Agency WS', type=Workspace.Types.AGENCY, owner=self.user_b)
        WorkspaceMembership.objects.create(workspace=self.ws_b, user=self.user_b, role=WorkspaceMembership.Roles.ADMIN)
        self.brand_b = Brand.objects.create(workspace=self.ws_b, name='Acme Brand')

        self.client.force_authenticate(user=self.user_b)

    def test_global_catalog_requires_credits_then_exposes_all_creators_to_new_workspace(self):
        # At 0 credits, catalog endpoints return 402
        res_cat_402 = self.client.get(f'/api/v1/influencers/global-catalog/?workspace_id={self.ws_b.id}')
        self.assertEqual(res_cat_402.status_code, 402)
        self.assertEqual(res_cat_402.data['code'], 'INSUFFICIENT_CREDITS')

        res_search_402 = self.client.get(f'/api/v1/influencers/search/?q=mercy&workspace_id={self.ws_b.id}')
        self.assertEqual(res_search_402.status_code, 402)

        res_detail_402 = self.client.get(
            f'/api/v1/influencers/global/{self.global_inf.id}/?workspace_id={self.ws_b.id}'
        )
        self.assertEqual(res_detail_402.status_code, 402)

        # Grant free trial / topup credits -> new user immediately sees global creators at 0 deduction
        add_credits(self.user_b, 50, CreditLedger.EntryType.TOPUP, 'Free trial')

        res_cat = self.client.get(f'/api/v1/influencers/global-catalog/?workspace_id={self.ws_b.id}')
        self.assertEqual(res_cat.status_code, 200)
        self.assertEqual(len(res_cat.data), 1)
        row = res_cat.data[0]
        self.assertEqual(row['id'], self.global_inf.id)
        self.assertEqual(row['display_name'], 'Mercy Chinwo')
        self.assertEqual(row['total_followers'], 250_000)
        self.assertEqual(len(row['platform_metrics']), 1)
        self.assertFalse(row['is_in_workspace'])
        self.assertIsNone(row['workspace_influencer_id'])
        # Browsing global catalog does NOT deduct credits
        self.assertEqual(get_balance(self.user_b), 50)

    def test_cross_workspace_spoofing_on_global_catalog_blocked(self):
        add_credits(self.user_a, 20, CreditLedger.EntryType.TOPUP, 'Funded A')
        res = self.client.get(f'/api/v1/influencers/global-catalog/?workspace_id={self.ws_a.id}')
        self.assertEqual(res.status_code, 403)

    def test_new_creator_added_globally_visible_to_other_users(self):
        add_credits(self.user_a, 10, CreditLedger.EntryType.TOPUP, 'Credits A')
        add_credits(self.user_b, 10, CreditLedger.EntryType.TOPUP, 'Credits B')

        self.client.force_authenticate(user=self.user_a)
        with patch(
            'apps.influencers.services.profile_fetcher.ProfileFetcher.fetch_and_benchmark_global_influencer',
            return_value=True,
        ):
            res_create = self.client.post('/api/v1/influencers/', {
                'workspace_id': self.ws_a.id,
                'display_name': 'Layi Wasabi',
                'niche': 'Comedy',
                'ig_url': 'https://instagram.com/layiwasabi',
            }, format='json')
        self.assertIn(res_create.status_code, (201, 202))

        # User B searches global catalog and sees the creator User A just added
        self.client.force_authenticate(user=self.user_b)
        res_b = self.client.get(f'/api/v1/influencers/global-catalog/?q=layi&workspace_id={self.ws_b.id}')
        self.assertEqual(res_b.status_code, 200)
        self.assertEqual(len(res_b.data), 1)
        self.assertEqual(res_b.data[0]['display_name'], 'Layi Wasabi')

    def test_global_detail_benchmarks_history_avatar_and_refresh(self):
        add_credits(self.user_b, 10, CreditLedger.EntryType.TOPUP, 'Credits B')

        res_detail = self.client.get(
            f'/api/v1/influencers/global/{self.global_inf.id}/?workspace_id={self.ws_b.id}'
        )
        self.assertEqual(res_detail.status_code, 200)
        self.assertEqual(res_detail.data['display_name'], 'Mercy Chinwo')
        self.assertEqual(res_detail.data['senti_score'], 84)
        self.assertIsNotNone(res_detail.data['authenticity_breakdown'])
        self.assertIsNotNone(res_detail.data['senti_components'])

        res_bench = self.client.get(
            f'/api/v1/influencers/global/{self.global_inf.id}/benchmarks/?workspace_id={self.ws_b.id}'
        )
        self.assertEqual(res_bench.status_code, 200)
        self.assertEqual(len(res_bench.data), 1)

        res_hist = self.client.get(
            f'/api/v1/influencers/global/{self.global_inf.id}/centi_history/?workspace_id={self.ws_b.id}'
        )
        self.assertEqual(res_hist.status_code, 200)
        self.assertEqual(len(res_hist.data), 1)

        res_avatar = self.client.get(f'/api/v1/influencers/global/{self.global_inf.id}/avatar/')
        self.assertEqual(res_avatar.status_code, 200)
        self.assertIn('image/svg+xml', res_avatar['Content-Type'])

        # Non-admin users cannot PATCH shared global creator records (403)
        GlobalInfluencer.objects.create(display_name='Other Creator', x_handle='taken_handle')
        res_forbidden = self.client.patch(
            f'/api/v1/influencers/global/{self.global_inf.id}/',
            {'workspace_id': self.ws_b.id, 'x_handle': '@taken_handle'},
            format='json',
        )
        self.assertEqual(res_forbidden.status_code, 403)
        self.assertEqual(get_balance(self.user_b), 10)

        # Manual refresh on global creator deducts 2 credits (IG + TikTok) and queues task
        with patch('tasks.influencer_tasks.refresh_global_influencer_task.delay') as mock_delay:
            with self.captureOnCommitCallbacks(execute=True):
                res_refresh = self.client.post(
                    f'/api/v1/influencers/global/{self.global_inf.id}/refresh/',
                    {'workspace_id': self.ws_b.id},
                    format='json',
                )
        self.assertEqual(res_refresh.status_code, 200)
        self.assertEqual(res_refresh.data['status'], 'refresh_started')
        mock_delay.assert_called_once_with(self.global_inf.id)
        self.assertEqual(get_balance(self.user_b), 8)

    def test_campaign_creation_and_add_influencer_auto_link_global_creator(self):
        add_credits(self.user_b, 10, CreditLedger.EntryType.TOPUP, 'Credits B')

        # Create campaign selecting global_influencer_id directly without pre-adding to workspace
        res_camp = self.client.post('/api/v1/campaigns/', {
            'workspace': self.ws_b.id,
            'name': 'Global Lineup Campaign',
            'brand': self.brand_b.id,
            'budget': 500000,
            'currency': 'NGN',
            'goal': 'Awareness',
            'status': 'PROPOSAL',
            'influencers': [
                {'global_influencer_id': self.global_inf.id, 'fee': 150000},
            ],
        }, format='json')
        self.assertEqual(res_camp.status_code, 201)
        self.assertEqual(res_camp.data['estimated_reach'], 250_000)
        self.assertEqual(len(res_camp.data['campaign_influencers']), 1)
        self.assertTrue(
            WorkspaceInfluencer.objects.filter(workspace=self.ws_b, global_influencer=self.global_inf).exists()
        )
        self.assertTrue(
            Influencer.objects.filter(workspace=self.ws_b, global_influencer=self.global_inf).exists()
        )

        # Also test add_influencer with global_influencer_id on an existing campaign
        extra_gi = GlobalInfluencer.objects.create(
            display_name='Asherkine',
            ig_handle='asherkine',
            senti_score=72,
            last_scraped_at=timezone.now(),
        )
        res_add = self.client.post(
            f"/api/v1/campaigns/{res_camp.data['id']}/add_influencer/",
            {'global_influencer_id': extra_gi.id, 'fee': 50000},
            format='json',
        )
        self.assertEqual(res_add.status_code, 200)
        self.assertTrue(
            CampaignInfluencer.objects.filter(
                campaign_id=res_camp.data['id'],
                influencer__global_influencer=extra_gi,
                influencer__workspace=self.ws_b,
            ).exists()
        )

    def test_authenticity_for_global_without_workspace_influencer(self):
        gi = GlobalInfluencer.objects.create(display_name='Unlinked Global', ig_handle='unlinked_ig')
        PlatformMetrics.objects.create(
            global_influencer=gi,
            platform=PlatformMetrics.Platforms.INSTAGRAM,
            followers=100_000,
            engagement_rate=3.2,
            avg_views=25_000,
            avg_likes=3_000,
            avg_comments=150,
            cr=6.0,
        )
        res = FakeFollowerDetector.analyze_authenticity_for_global(gi.id)
        self.assertIsNotNone(res)
        gi.refresh_from_db()
        self.assertGreater(gi.fake_follower_score, 50)
        self.assertEqual(gi.authenticity_confidence, 'LOW')

    def test_workspace_member_uses_workspace_owner_plan_not_personal_plan(self):
        from apps.accounts.models import WorkspaceMembership

        WorkspaceMembership.objects.create(
            workspace=self.ws_a,
            user=self.user_b,
            role=WorkspaceMembership.Roles.ADMIN,
        )
        add_credits(self.user_a, 10, CreditLedger.EntryType.TOPUP, 'Owner A credits')
        add_credits(self.user_b, 50, CreditLedger.EntryType.TOPUP, 'Member B personal credits')

        self.client.force_authenticate(user=self.user_b)

        # Wallet endpoint while working in Workspace A returns Owner A's balance (10), not B's (50)
        res_wallet = self.client.get(f'/api/v1/billing/wallet/?workspace_id={self.ws_a.id}')
        self.assertEqual(res_wallet.status_code, 200)
        self.assertEqual(res_wallet.data['credit_balance'], 10)
        self.assertFalse(res_wallet.data['is_workspace_owner'])

        # Action performed by B inside Workspace A deducts from A's 10 credits, leaving B's 50 untouched
        with patch('tasks.influencer_tasks.refresh_global_influencer_task.delay'):
            with self.captureOnCommitCallbacks(execute=True):
                res_refresh = self.client.post(
                    f'/api/v1/influencers/global/{self.global_inf.id}/refresh/',
                    {'workspace_id': self.ws_a.id},
                    format='json',
                )
        self.assertEqual(res_refresh.status_code, 200)
        self.assertEqual(get_balance(self.user_a), 8)
        self.assertEqual(get_balance(self.user_b), 50)
