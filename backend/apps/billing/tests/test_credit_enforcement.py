"""
Phase 4 Credit Enforcement & Hard Paywall Lockout Tests
=======================================================
"""

from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import Brand, Workspace, WorkspaceMembership
from apps.billing.models import CreditLedger, UserSubscription
from apps.billing.services.wallet import add_credits, get_balance
from apps.campaigns.models import Campaign, CampaignInfluencer, TrackedPost
from apps.influencers.models import GlobalInfluencer, Influencer
from tasks.fetch_tasks import fetch_tracked_post_metrics_task, poll_active_posts_scheduled

User = get_user_model()


class CreditEnforcementTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='creator_owner',
            email='owner@example.com',
            password='StrongPassword123!',
            is_email_verified=True,
        )
        self.workspace = Workspace.objects.create(
            name='Brand WS',
            type=Workspace.Types.BRAND,
            owner=self.user,
        )
        WorkspaceMembership.objects.create(
            workspace=self.workspace,
            user=self.user,
            role=WorkspaceMembership.Roles.ADMIN,
        )
        self.brand = Brand.objects.create(
            workspace=self.workspace,
            name='Test Brand',
        )
        self.client.force_authenticate(user=self.user)

    def test_fresh_influencer_pull_blocked_at_zero_credits_with_402(self):
        res = self.client.post('/api/v1/influencers/', {
            'workspace_id': self.workspace.id,
            'ig_url': 'https://instagram.com/nike',
            'tiktok_url': 'https://tiktok.com/@nike',
        }, format='json')
        self.assertEqual(res.status_code, 402)
        self.assertEqual(res.data['code'], 'INSUFFICIENT_CREDITS')
        self.assertEqual(res.data['required_credits'], 6)
        self.assertEqual(res.data['available_credits'], 0)

    def test_fresh_influencer_pull_deducts_per_platform(self):
        add_credits(self.user, 10, CreditLedger.EntryType.TOPUP, 'Test balance')
        with patch('apps.influencers.services.profile_fetcher.ProfileFetcher.fetch_and_benchmark_global_influencer', return_value=True):
            res = self.client.post('/api/v1/influencers/', {
                'workspace_id': self.workspace.id,
                'ig_url': 'https://instagram.com/puma',
                'tiktok_url': 'https://tiktok.com/@puma',
                'x_url': 'https://x.com/puma',
            }, format='json')
        self.assertIn(res.status_code, (201, 202))
        self.assertEqual(get_balance(self.user), 1)

    def test_global_catalog_cache_hit_costs_zero_credits(self):
        gi = GlobalInfluencer.objects.create(
            display_name='Cached Creator',
            ig_handle='cached_ig',
            last_scraped_at=timezone.now(),
        )
        # User has 0 credits; profiling an already-existing creator is rejected with 409
        # and costs 0 credits (no new record, no ingestion job).
        res = self.client.post('/api/v1/influencers/', {
            'workspace_id': self.workspace.id,
            'ig_url': 'https://instagram.com/cached_ig',
        }, format='json')
        self.assertEqual(res.status_code, 409)
        self.assertEqual(res.data['code'], 'INFLUENCER_ALREADY_EXISTS')
        self.assertEqual(res.data['existing_influencer']['global_influencer_id'], gi.id)
        self.assertEqual(get_balance(self.user), 0)

    def test_campaign_creation_blocked_at_zero_credits_with_402(self):
        res = self.client.post('/api/v1/campaigns/', {
            'workspace': self.workspace.id,
            'name': 'Launch Campaign',
            'brand': self.brand.id,
            'goal': 'Awareness',
            'start_date': '2026-12-01',
            'end_date': '2026-12-31',
        }, format='json')
        self.assertEqual(res.status_code, 402)
        self.assertEqual(res.data['code'], 'INSUFFICIENT_CREDITS')

    def test_scheduled_post_poll_pauses_at_zero_credits(self):
        inf = Influencer.objects.create(workspace=self.workspace, display_name='Creator')
        campaign = Campaign.objects.create(
            workspace=self.workspace,
            name='Active Campaign',
            brand=self.brand,
            goal='Sales',
            start_date='2026-12-01',
            end_date='2026-12-31',
            status=Campaign.Statuses.ACTIVE,
        )
        ci = CampaignInfluencer.objects.create(campaign=campaign, influencer=inf)
        post = TrackedPost.objects.create(
            campaign_inf=ci,
            post_url='https://instagram.com/p/abc123',
            status=TrackedPost.Statuses.MONITORING,
            next_poll_at=timezone.now() - timedelta(minutes=5),
        )

        # User has 0 credits -> task pauses post without calling SociaVault
        with patch('apps.integrations.sociavault.client.sociavault_client.get_instagram_post_info') as mock_sv:
            result = fetch_tracked_post_metrics_task(post.id)
        self.assertFalse(result)
        mock_sv.assert_not_called()
        post.refresh_from_db()
        self.assertEqual(post.status, TrackedPost.Statuses.PAUSED)
        self.assertIsNone(post.next_poll_at)

    def test_scheduled_post_poll_deducts_one_credit_on_success(self):
        add_credits(self.user, 3, CreditLedger.EntryType.TOPUP, 'Test credits')
        inf = Influencer.objects.create(workspace=self.workspace, display_name='Creator')
        campaign = Campaign.objects.create(
            workspace=self.workspace,
            name='Active Campaign',
            brand=self.brand,
            goal='Sales',
            start_date='2026-12-01',
            end_date='2026-12-31',
            status=Campaign.Statuses.ACTIVE,
        )
        ci = CampaignInfluencer.objects.create(campaign=campaign, influencer=inf)
        post = TrackedPost.objects.create(
            campaign_inf=ci,
            platform=TrackedPost.Platforms.INSTAGRAM,
            post_url='https://instagram.com/p/xyz999/',
            status=TrackedPost.Statuses.MONITORING,
            next_poll_at=timezone.now() - timedelta(minutes=5),
        )
        mock_payload = {'data': {'xdt_shortcode_media': {'like_count': 10, 'comment_count': 2, 'video_view_count': 50}}}
        with patch('apps.integrations.sociavault.client.sociavault_client.get_instagram_post_info', return_value=mock_payload), \
             patch('tasks.sentiment_tasks.analyze_post_comments_task.delay') as mock_comments:
            result = fetch_tracked_post_metrics_task(post.id)
        self.assertTrue(result)
        mock_comments.assert_called_once_with(post.id)
        # 1 credit for post metrics + 1 credit for changed/new comments = 2 credits (3 -> 1)
        self.assertEqual(get_balance(self.user), 1)

        # Second poll with unchanged comment_count=2 skips comment fetch and deducts only 1 credit (1 -> 0)
        with patch('apps.integrations.sociavault.client.sociavault_client.get_instagram_post_info', return_value=mock_payload), \
             patch('tasks.sentiment_tasks.analyze_post_comments_task.delay') as mock_comments_2:
            result2 = fetch_tracked_post_metrics_task(post.id)
        self.assertTrue(result2)
        mock_comments_2.assert_not_called()
        self.assertEqual(get_balance(self.user), 0)

    def test_poll_active_posts_scheduled_pauses_zero_credit_owner(self):
        inf = Influencer.objects.create(workspace=self.workspace, display_name='Creator')
        campaign = Campaign.objects.create(
            workspace=self.workspace,
            name='Cron Campaign',
            brand=self.brand,
            status=Campaign.Statuses.ACTIVE,
        )
        ci = CampaignInfluencer.objects.create(campaign=campaign, influencer=inf)
        post = TrackedPost.objects.create(
            campaign_inf=ci,
            platform=TrackedPost.Platforms.INSTAGRAM,
            post_url='https://instagram.com/p/cron123/',
            status=TrackedPost.Statuses.MONITORING,
            next_poll_at=timezone.now() - timedelta(minutes=1),
        )
        with patch('tasks.fetch_tasks.fetch_tracked_post_metrics_task.delay') as mock_delay:
            dispatched = poll_active_posts_scheduled()
        self.assertEqual(dispatched, 0)
        mock_delay.assert_not_called()
        post.refresh_from_db()
        self.assertEqual(post.status, TrackedPost.Statuses.PAUSED)

    def test_poll_active_posts_scheduled_multi_post_budget_tracking(self):
        """A campaign with 3 due posts when owner has 2 credits dispatches 2 and pauses the 3rd."""
        add_credits(self.user, 2, CreditLedger.EntryType.TOPUP, description='2 credits', reference='multi_poll_1')
        inf = Influencer.objects.create(workspace=self.workspace, display_name='Multi Creator')
        campaign = Campaign.objects.create(
            workspace=self.workspace,
            name='Multi Post Campaign',
            brand=self.brand,
            status=Campaign.Statuses.ACTIVE,
        )
        ci = CampaignInfluencer.objects.create(campaign=campaign, influencer=inf)
        posts = [
            TrackedPost.objects.create(
                campaign_inf=ci,
                platform=TrackedPost.Platforms.INSTAGRAM,
                post_url=f'https://instagram.com/p/multi{i}/',
                status=TrackedPost.Statuses.MONITORING,
                next_poll_at=timezone.now() - timedelta(minutes=1),
            )
            for i in range(3)
        ]
        with patch('tasks.fetch_tasks.fetch_tracked_post_metrics_task.delay') as mock_delay:
            dispatched = poll_active_posts_scheduled()
        self.assertEqual(dispatched, 2)
        self.assertEqual(mock_delay.call_count, 2)
        posts[2].refresh_from_db()
        self.assertEqual(posts[2].status, TrackedPost.Statuses.PAUSED)

    def test_refresh_and_perform_update_enforce_credits(self):
        inf = Influencer.objects.create(
            workspace=self.workspace,
            display_name='Editable Creator',
            ig_handle='edit_ig',
        )
        res_refresh = self.client.post(f'/api/v1/influencers/{inf.id}/refresh/')
        self.assertEqual(res_refresh.status_code, 402)

        res_patch = self.client.patch(
            f'/api/v1/influencers/{inf.id}/',
            {'ig_handle': 'new_edit_ig'},
            format='json',
        )
        self.assertEqual(res_patch.status_code, 402)

        add_credits(self.user, 5, CreditLedger.EntryType.TOPUP, 'Topup')
        with patch('tasks.fetch_tasks.fetch_influencer_profile_task.delay') as mock_fetch:
            with self.captureOnCommitCallbacks(execute=True):
                res_ok = self.client.post(f'/api/v1/influencers/{inf.id}/refresh/')
        self.assertEqual(res_ok.status_code, 200)
        mock_fetch.assert_called_once()
        self.assertEqual(get_balance(self.user), 2)

    def test_add_from_catalog_skips_deduction_when_scrape_in_progress(self):
        add_credits(self.user, 5, CreditLedger.EntryType.TOPUP, 'Topup')
        gi = GlobalInfluencer.objects.create(
            display_name='In Progress Creator',
            ig_handle='busy_ig',
            scrape_in_progress=True,
        )
        res = self.client.post('/api/v1/influencers/add-from-catalog/', {
            'workspace_id': self.workspace.id,
            'global_influencer_id': gi.id,
        }, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.data['refresh_queued'])
        self.assertEqual(get_balance(self.user), 5)

    def test_cross_workspace_idor_and_capture_link_blocked(self):
        victim = User.objects.create_user(
            username='victim', email='victim@example.com', password='StrongPassword123!', is_email_verified=True
        )
        victim_ws = Workspace.objects.create(name='Victim WS', type=Workspace.Types.BRAND, owner=victim)
        victim_brand = Brand.objects.create(workspace=victim_ws, name='Victim Brand')
        add_credits(victim, 20, CreditLedger.EntryType.TOPUP, 'Victim balance')

        # Attacker attempts to create a campaign in victim's workspace via workspace_id spoofing
        res_idor = self.client.post('/api/v1/campaigns/', {
            'workspace_id': self.workspace.id,
            'workspace': victim_ws.id,
            'name': 'IDOR Campaign',
            'brand': victim_brand.id,
        }, format='json')
        self.assertEqual(res_idor.status_code, 403)
        self.assertEqual(get_balance(victim), 20)

        # Own campaign succeeds with credits, capture_link blocks at 0 credits & blocks foreign campaign_inf
        add_credits(self.user, 2, CreditLedger.EntryType.TOPUP, 'User credits')
        res_camp = self.client.post('/api/v1/campaigns/', {
            'workspace': self.workspace.id,
            'name': 'Legit Campaign',
            'brand': self.brand.id,
        }, format='json')
        self.assertEqual(res_camp.status_code, 201)
        camp_id = res_camp.data['id']

        victim_inf = Influencer.objects.create(workspace=victim_ws, display_name='Victim Inf')
        victim_camp = Campaign.objects.create(workspace=victim_ws, name='Victim Camp', brand=victim_brand)
        victim_ci = CampaignInfluencer.objects.create(campaign=victim_camp, influencer=victim_inf)

        res_cap_idor = self.client.post(f'/api/v1/campaigns/{camp_id}/capture_link/', {
            'campaign_influencer_id': victim_ci.id,
            'post_url': 'https://instagram.com/p/foreign123/',
        }, format='json')
        self.assertEqual(res_cap_idor.status_code, 404)

        # Drain user's credits and verify capture_link & generate_insights return 402
        UserSubscription.objects.filter(user=self.user).update(credit_balance=0, subscription_credits=0, topup_credits=0)
        own_inf = Influencer.objects.create(workspace=self.workspace, display_name='Own Inf')
        own_ci = CampaignInfluencer.objects.create(campaign_id=camp_id, influencer=own_inf)
        res_cap_402 = self.client.post(f'/api/v1/campaigns/{camp_id}/capture_link/', {
            'campaign_influencer_id': own_ci.id,
            'post_url': 'https://instagram.com/p/own123/',
        }, format='json')
        self.assertEqual(res_cap_402.status_code, 402)

        res_ins_402 = self.client.post(f'/api/v1/campaigns/{camp_id}/generate_insights/')
        self.assertEqual(res_ins_402.status_code, 402)
