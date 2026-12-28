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
        self.assertTrue(res_detail.data['authenticity_locked'])
        self.assertIsNone(res_detail.data['authenticity_breakdown'])
        self.assertIsNotNone(res_detail.data['senti_components'])

        # Grant active Enterprise subscription -> authenticity unlocks
        from apps.billing.models import SubscriptionPlan, UserSubscription
        ent_plan, _ = SubscriptionPlan.objects.get_or_create(
            slug='enterprise',
            defaults={'name': 'Enterprise', 'price_ngn': 150000, 'credits_per_cycle': 5000},
        )
        sub, _ = UserSubscription.objects.get_or_create(user=self.user_b)
        sub.plan = ent_plan
        sub.subscription_status = 'active'
        sub.save()
        res_ent = self.client.get(
            f'/api/v1/influencers/global/{self.global_inf.id}/?workspace_id={self.ws_b.id}'
        )
        self.assertEqual(res_ent.status_code, 200)
        self.assertFalse(res_ent.data['authenticity_locked'])
        self.assertIsNotNone(res_ent.data['authenticity_breakdown'])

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
        self.assertEqual(get_balance(self.user_b), 4)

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
        self.assertEqual(get_balance(self.user_a), 4)
        self.assertEqual(get_balance(self.user_b), 50)


class TwitterTimelineIngestionTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='x_tester',
            email='xtester@example.com',
            password='StrongPassword123!',
            is_email_verified=True,
        )
        self.ws = Workspace.objects.create(name='X Test WS', type=Workspace.Types.BRAND, owner=self.user)
        WorkspaceMembership.objects.create(workspace=self.ws, user=self.user, role=WorkspaceMembership.Roles.ADMIN)
        add_credits(self.user, 50, CreditLedger.EntryType.TOPUP, 'Test credits')
        self.client.force_authenticate(user=self.user)

    @patch('tasks.sentiment_tasks.analyze_organic_post_comments_task.delay')
    @patch('apps.influencers.services.profile_fetcher.sociavault_client')
    def test_fetch_twitter_uses_chronological_endpoint_and_sorts_newest_first(self, mock_sv, _mock_delay):
        from apps.influencers.services.profile_fetcher import ProfileFetcher

        gi = GlobalInfluencer.objects.create(display_name='Mercy X', x_handle='MMercychinwo')
        mock_sv.get_twitter_profile.return_value = {
            'data': {
                'rest_id': '123456789',
                'legacy': {'followers_count': 54100, 'profile_image_url_https': 'https://pbs.twimg.com/a_normal.jpg'},
            }
        }
        # Deliberately return older tweets before newer tweets
        mock_sv.get_twitter_user_tweets_all.return_value = {
            'data': {
                'tweets': [
                    {
                        'rest_id': f'old_{i}',
                        'legacy': {
                            'id_str': f'old_{i}',
                            'created_at': f'Wed Feb 2{i} 12:00:00 +0000 2023',
                            'full_text': f'Old tweet {i}',
                            'favorite_count': 1000 + i,
                            'reply_count': 10,
                            'retweet_count': 5,
                        },
                    }
                    for i in range(1, 6)
                ] + [
                    {
                        'rest_id': f'new_{i}',
                        'legacy': {
                            'id_str': f'new_{i}',
                            'created_at': f'Sun Nov 2{i} 12:00:00 +0000 2026',
                            'full_text': f'New tweet {i}',
                            'favorite_count': 50 + i,
                            'reply_count': 2,
                            'retweet_count': 1,
                        },
                    }
                    for i in range(1, 8)
                ]
            }
        }

        ProfileFetcher()._fetch_twitter(gi)

        mock_sv.get_twitter_profile.assert_called_once()
        mock_sv.get_twitter_user_tweets_all.assert_called_once()
        self.assertEqual(mock_sv.get_twitter_user_tweets_all.call_args[0][0], '123456789')
        mock_sv.get_twitter_user_tweets.assert_not_called()

        benchmarks = list(OrganicBenchmark.objects.filter(global_influencer=gi, platform='X'))
        self.assertEqual(len(benchmarks), 10)
        # All 7 new 2026 tweets must be included ahead of the 2023 tweets
        new_urls = [b.post_url for b in benchmarks if '/new_' in b.post_url]
        self.assertEqual(len(new_urls), 7)

        # Endpoint returns benchmarks newest-first despite 2023 tweets having higher likes
        res = self.client.get(f'/api/v1/influencers/global/{gi.id}/benchmarks/?workspace_id={self.ws.id}')
        self.assertEqual(res.status_code, 200)
        returned_urls = [row['post_url'] for row in res.data]
        self.assertIn('/new_7', returned_urls[0])
        self.assertIn('/old_', returned_urls[-1])

    @patch('tasks.sentiment_tasks.analyze_organic_post_comments_task.delay')
    @patch('apps.influencers.services.profile_fetcher.sociavault_client')
    def test_fetch_twitter_falls_back_to_user_tweets_when_user_tweets_all_fails(self, mock_sv, _mock_delay):
        from apps.influencers.services.profile_fetcher import ProfileFetcher

        gi = GlobalInfluencer.objects.create(display_name='Fallback X', x_handle='fallbackuser')
        mock_sv.get_twitter_profile.return_value = {
            'data': {'rest_id': '999999', 'legacy': {'followers_count': 1000}}
        }
        mock_sv.get_twitter_user_tweets_all.side_effect = RuntimeError('endpoint unavailable')
        mock_sv.get_twitter_user_tweets.return_value = {
            'data': {
                'tweets': [
                    {
                        'rest_id': 'older_1',
                        'legacy': {
                            'id_str': 'older_1',
                            'created_at': 'Mon Jan 01 10:00:00 +0000 2024',
                            'full_text': 'Older',
                            'favorite_count': 500,
                        },
                    },
                    {
                        'rest_id': 'recent_1',
                        'legacy': {
                            'id_str': 'recent_1',
                            'created_at': 'Sun Nov 29 10:00:00 +0000 2026',
                            'full_text': 'Recent',
                            'favorite_count': 10,
                        },
                    },
                ]
            }
        }

        ProfileFetcher()._fetch_twitter(gi)

        mock_sv.get_twitter_user_tweets.assert_called_once()
        benchmarks = list(
            OrganicBenchmark.objects.filter(global_influencer=gi, platform='X').order_by('-post_created_at')
        )
        self.assertEqual(len(benchmarks), 2)
        self.assertIn('/recent_1', benchmarks[0].post_url)

    @patch('tasks.sentiment_tasks.analyze_organic_post_comments_task.delay')
    @patch('apps.influencers.services.profile_fetcher.sociavault_client')
    def test_fetch_tiktok_persists_post_created_at_and_sorts_newest_first(self, mock_sv, _mock_delay):
        from apps.influencers.services.profile_fetcher import ProfileFetcher, _parse_aware_datetime

        self.assertIsNone(_parse_aware_datetime(True))
        self.assertEqual(_parse_aware_datetime(1700000000000).year, 2023)
        self.assertEqual(_parse_aware_datetime('1700000000.5').year, 2023)

        gi = GlobalInfluencer.objects.create(display_name='TikToker', tiktok_handle='tiktoker')
        mock_sv.get_tiktok_profile.return_value = {'data': {'stats': {'followerCount': 50000}}}
        mock_sv.get_tiktok_videos.return_value = {
            'data': {
                'aweme_list': [
                    {'aweme_id': 'tt_old', 'create_time': 1672531200, 'desc': '2023 video', 'statistics': {'play_count': 100}},
                    {'aweme_id': 'tt_new', 'create_time': 1795900800, 'desc': '2026 video', 'statistics': {'play_count': 200}},
                ]
            }
        }

        ProfileFetcher()._fetch_tiktok(gi)

        benchmarks = list(OrganicBenchmark.objects.filter(global_influencer=gi, platform='TT'))
        self.assertEqual(len(benchmarks), 2)
        self.assertIsNotNone(benchmarks[0].post_created_at)
        self.assertIn('/tt_new', benchmarks[0].post_url)

    @patch('tasks.sentiment_tasks.analyze_organic_post_comments_task.delay')
    @patch('apps.influencers.services.profile_fetcher.sociavault_client')
    def test_fetch_twitter_parses_graphql_timeline_instructions(self, mock_sv, _mock_delay):
        from apps.influencers.services.profile_fetcher import ProfileFetcher

        gi = GlobalInfluencer.objects.create(display_name='Layi Wasabi', x_handle='layiwasabi')
        mock_sv.get_twitter_profile.return_value = {
            'data': {'rest_id': '1245136566680530948', 'legacy': {'followers_count': 500000}}
        }
        mock_sv.get_twitter_user_tweets_all.return_value = {
            'success': True,
            'data': {
                'cursor': {'bottom': 'abc'},
                'result': {
                    'timeline': {
                        'instructions': [
                            {'type': 'TimelineClearCache'},
                            {
                                'type': 'TimelineAddEntries',
                                'entries': [
                                    {
                                        'entryId': 'tweet-101',
                                        'content': {
                                            'itemContent': {
                                                'tweet_results': {
                                                    'result': {
                                                        '__typename': 'Tweet',
                                                        'rest_id': '101',
                                                        'views': {'count': '5000'},
                                                        'legacy': {
                                                            'id_str': '101',
                                                            'created_at': 'Sat Nov 28 08:08:11 +0000 2026',
                                                            'full_text': 'Recent Nov 2026 tweet',
                                                            'favorite_count': 120,
                                                        },
                                                    }
                                                }
                                            }
                                        },
                                    },
                                    {
                                        'entryId': 'tweet-102',
                                        'content': {
                                            'itemContent': {
                                                'tweet_results': {
                                                    'result': {
                                                        '__typename': 'TweetWithVisibilityResults',
                                                        'tweet': {
                                                            'rest_id': '102',
                                                            'legacy': {
                                                                'id_str': '102',
                                                                'created_at': 'Wed Nov 25 18:34:19 +0000 2026',
                                                                'full_text': 'Wrapped tweet',
                                                                'favorite_count': 80,
                                                            },
                                                        },
                                                    }
                                                }
                                            }
                                        },
                                    },
                                    {
                                        'entryId': 'cursor-bottom-123',
                                        'content': {'value': 'abc', 'cursorType': 'Bottom'},
                                    },
                                ],
                            },
                        ]
                    }
                },
            },
        }

        ProfileFetcher()._fetch_twitter(gi)

        mock_sv.get_twitter_user_tweets.assert_not_called()
        benchmarks = list(OrganicBenchmark.objects.filter(global_influencer=gi, platform='X').order_by('-post_created_at'))
        self.assertEqual(len(benchmarks), 2)
        self.assertEqual(benchmarks[0].post_text, 'Recent Nov 2026 tweet')
        self.assertEqual(benchmarks[1].post_text, 'Wrapped tweet')

    @patch('apps.sentiment.services.llm_service.LLMService.generate_global_influencer_analysis')
    @patch('apps.scoring.services.calculator.SentiScoreCalculator.calculate_global_influencer_senti_score')
    @patch('apps.influencers.services.profile_fetcher.sociavault_client')
    def test_fetch_syncs_official_display_name_with_platform_priority(self, mock_sv, _mock_calc, _mock_llm):
        from apps.influencers.services.profile_fetcher import ProfileFetcher, _normalize_display_name

        self.assertIsNone(_normalize_display_name('   '))
        self.assertIsNone(_normalize_display_name(None))
        self.assertEqual(_normalize_display_name('  Layi   Wasabi  '), 'Layi Wasabi')
        self.assertEqual(len(_normalize_display_name('A' * 300)), 255)

        gi = GlobalInfluencer.objects.create(
            display_name='layiwasabi',
            ig_handle='layiwasabi',
            tiktok_handle='layiwasabi',
            x_handle='layiwasabi',
        )
        owner = User.objects.create_user(username='syncowner', email='sync@example.com', password='pw')
        ws = Workspace.objects.create(name='Sync WS', owner=owner)
        linked = Influencer.objects.create(
            workspace=ws,
            global_influencer=gi,
            display_name='layiwasabi',
            ig_handle='layiwasabi',
        )

        mock_sv.get_instagram_profile.return_value = {
            'data': {'user': {'full_name': 'Layi Wasabi (Official)', 'follower_count': 120000}}
        }
        mock_sv.get_instagram_posts.return_value = {'data': []}
        mock_sv.get_tiktok_profile.return_value = {
            'data': {'user': {'nickname': 'Layi TikTok'}, 'stats': {'followerCount': 80000}}
        }
        mock_sv.get_tiktok_videos.return_value = {'data': {'aweme_list': []}}
        mock_sv.get_twitter_profile.return_value = {
            'data': {'rest_id': '999', 'legacy': {'name': 'Layi X', 'followers_count': 50000}}
        }
        mock_sv.get_twitter_user_tweets_all.return_value = {'data': {}}
        mock_sv.get_twitter_user_tweets.return_value = {'data': {}}

        ok = ProfileFetcher().fetch_and_benchmark_global_influencer(gi.id)
        self.assertTrue(ok)

        gi.refresh_from_db()
        linked.refresh_from_db()
        # Instagram full_name takes priority over TikTok/X
        self.assertEqual(gi.display_name, 'Layi Wasabi (Official)')
        self.assertEqual(linked.display_name, 'Layi Wasabi (Official)')

    @patch('apps.influencers.services.profile_fetcher.sociavault_client')
    def test_fetch_tiktok_and_twitter_update_display_name(self, mock_sv):
        from apps.influencers.services.profile_fetcher import ProfileFetcher

        gi_tt = GlobalInfluencer.objects.create(display_name='tt_handle', tiktok_handle='tt_handle')
        mock_sv.get_tiktok_profile.return_value = {
            'data': {'user': {'nickname': 'Real TikTok Name'}, 'stats': {'followerCount': 1000}}
        }
        mock_sv.get_tiktok_videos.return_value = {'data': {'aweme_list': []}}
        ProfileFetcher()._fetch_tiktok(gi_tt)
        gi_tt.refresh_from_db()
        self.assertEqual(gi_tt.display_name, 'Real TikTok Name')

        gi_x = GlobalInfluencer.objects.create(display_name='x_handle', x_handle='x_handle')
        mock_sv.get_twitter_profile.return_value = {
            'data': {'rest_id': '123', 'legacy': {'name': 'Real X Name', 'followers_count': 2000}}
        }
        mock_sv.get_twitter_user_tweets_all.return_value = {'data': {}}
        mock_sv.get_twitter_user_tweets.return_value = {'data': {}}
        ProfileFetcher()._fetch_twitter(gi_x)
        gi_x.refresh_from_db()
        self.assertEqual(gi_x.display_name, 'Real X Name')


class DuplicateInfluencerPreventionTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user_a = User.objects.create_user(
            username='dup_user_a',
            email='dupa@example.com',
            password='StrongPassword123!',
            is_email_verified=True,
        )
        self.ws_a = Workspace.objects.create(name='Dup WS A', type=Workspace.Types.BRAND, owner=self.user_a)
        WorkspaceMembership.objects.create(workspace=self.ws_a, user=self.user_a, role=WorkspaceMembership.Roles.ADMIN)
        add_credits(self.user_a, 20, CreditLedger.EntryType.TOPUP, 'Credits A')

        self.user_b = User.objects.create_user(
            username='dup_user_b',
            email='dupb@example.com',
            password='StrongPassword123!',
            is_email_verified=True,
        )
        self.ws_b = Workspace.objects.create(name='Dup WS B', type=Workspace.Types.AGENCY, owner=self.user_b)
        WorkspaceMembership.objects.create(workspace=self.ws_b, user=self.user_b, role=WorkspaceMembership.Roles.ADMIN)
        add_credits(self.user_b, 20, CreditLedger.EntryType.TOPUP, 'Credits B')

        self.existing_global = GlobalInfluencer.objects.create(
            display_name='Layi Wasabi',
            niche='Comedy',
            ig_handle='layiwasabi',
            tiktok_handle='layi_tiktok',
            x_handle='layiwasabi_x',
            senti_score=86,
            senti_label='STRONG',
            # Deliberately stale (> 24h old) to prove duplicate request never charges or refreshes
            last_scraped_at=timezone.now() - timezone.timedelta(hours=72),
            data_expires_at=timezone.now() - timezone.timedelta(hours=48),
        )
        self.ws_a_inf = Influencer.objects.create(
            workspace=self.ws_a,
            global_influencer=self.existing_global,
            display_name='Layi Wasabi',
            ig_handle='layiwasabi',
        )

        self.client.force_authenticate(user=self.user_b)

    def test_sanitize_social_handle_normalizes_urls_case_and_at_prefix(self):
        from apps.influencers.utils import sanitize_social_handle

        self.assertEqual(sanitize_social_handle('@LayiWasabi'), 'layiwasabi')
        self.assertEqual(sanitize_social_handle('https://instagram.com/LayiWasabi?utm_source=ig'), 'layiwasabi')
        self.assertEqual(sanitize_social_handle('https://www.instagram.com/LayiWasabi/reels/'), 'layiwasabi')
        self.assertEqual(sanitize_social_handle('instagram.com/LayiWasabi'), 'layiwasabi')
        self.assertEqual(sanitize_social_handle('https://x.com/LayiWasabi_X/status/123456'), 'layiwasabi_x')
        self.assertEqual(sanitize_social_handle('https://mobile.twitter.com/@LayiWasabi_X/'), 'layiwasabi_x')
        self.assertEqual(sanitize_social_handle('twitter.com/LayiWasabi_X'), 'layiwasabi_x')
        self.assertEqual(sanitize_social_handle('https://www.tiktok.com/@Layi_TikTok/video/98765'), 'layi_tiktok')
        self.assertEqual(sanitize_social_handle('tiktok.com/@Layi_TikTok'), 'layi_tiktok')
        self.assertEqual(sanitize_social_handle('https://www.instagram.com/'), '')
        self.assertEqual(sanitize_social_handle('   '), '')

    @patch('tasks.influencer_tasks.refresh_global_influencer_task.delay')
    @patch('tasks.influencer_tasks.fetch_global_influencer_task.delay')
    @patch('apps.influencers.services.profile_fetcher.ProfileFetcher.fetch_and_benchmark_global_influencer')
    def test_create_rejects_existing_creator_with_409_no_credit_deduction_no_job(
        self, mock_fetch, mock_fetch_task, mock_refresh_task
    ):
        before_global_count = GlobalInfluencer.objects.count()
        before_ws_inf_count = Influencer.objects.count()
        before_link_count = WorkspaceInfluencer.objects.count()

        # Submit with mixed-case URL forms across platforms
        res = self.client.post('/api/v1/influencers/', {
            'workspace_id': self.ws_b.id,
            'niche': 'Comedy',
            'ig_url': 'https://www.instagram.com/LayiWasabi/reels/?hl=en',
            'x_url': 'https://twitter.com/@LAYIWASABI_X',
        }, format='json')

        self.assertEqual(res.status_code, 409)
        self.assertEqual(res.data['code'], 'INFLUENCER_ALREADY_EXISTS')
        existing = res.data['existing_influencer']
        self.assertEqual(existing['id'], self.existing_global.id)
        self.assertEqual(existing['global_influencer_id'], self.existing_global.id)
        # Must NOT leak Workspace A's private Influencer.id to Workspace B
        self.assertIsNone(existing['workspace_influencer_id'])
        self.assertTrue(existing['is_global'])
        self.assertEqual(existing['display_name'], 'Layi Wasabi')
        self.assertEqual(existing['detail_path'], f'/influencers/{self.existing_global.id}?global=true')
        self.assertEqual(existing['roster_highlight_path'], f'/influencers?highlight={self.existing_global.id}')
        self.assertIn('IG', existing['matched_platforms'])
        self.assertIn('X', existing['matched_platforms'])

        # Zero credits deducted, zero records created, zero ingestion jobs queued
        self.assertEqual(get_balance(self.user_b), 20)
        self.assertEqual(GlobalInfluencer.objects.count(), before_global_count)
        self.assertEqual(Influencer.objects.count(), before_ws_inf_count)
        self.assertEqual(WorkspaceInfluencer.objects.count(), before_link_count)
        mock_fetch.assert_not_called()
        mock_fetch_task.assert_not_called()
        mock_refresh_task.assert_not_called()

    def test_create_rejects_existing_tiktok_handle_url_variant(self):
        res = self.client.post('/api/v1/influencers/', {
            'workspace_id': self.ws_b.id,
            'tiktok_url': 'tiktok.com/@LAYI_TIKTOK',
        }, format='json')
        self.assertEqual(res.status_code, 409)
        self.assertEqual(res.data['existing_influencer']['id'], self.existing_global.id)
        self.assertEqual(res.data['existing_influencer']['matched_platforms'], ['TT'])
        self.assertEqual(get_balance(self.user_b), 20)

    def test_check_existing_endpoint_get_and_post_and_access_control(self):
        # GET match
        res_hit = self.client.get(
            f'/api/v1/influencers/check-existing/?workspace_id={self.ws_b.id}&ig_url=instagram.com/LAYIWASABI'
        )
        self.assertEqual(res_hit.status_code, 200)
        self.assertTrue(res_hit.data['exists'])
        self.assertEqual(res_hit.data['existing_influencer']['id'], self.existing_global.id)
        self.assertEqual(get_balance(self.user_b), 20)

        # POST miss
        res_miss = self.client.post('/api/v1/influencers/check-existing/', {
            'workspace_id': self.ws_b.id,
            'ig_url': '@brand_new_creator_xyz',
        }, format='json')
        self.assertEqual(res_miss.status_code, 200)
        self.assertFalse(res_miss.data['exists'])
        self.assertIsNone(res_miss.data['existing_influencer'])

        # Cross-workspace spoofing blocked with 403
        res_forbidden = self.client.get(
            f'/api/v1/influencers/check-existing/?workspace_id={self.ws_a.id}&ig_url=layiwasabi'
        )
        self.assertEqual(res_forbidden.status_code, 403)

    @patch('apps.influencers.services.profile_fetcher.ProfileFetcher.fetch_and_benchmark_global_influencer', return_value=True)
    def test_admin_deleted_influencer_orphan_allows_clean_reprofiling_and_respects_tenant_isolation(self, _mock_fetch):
        # 1. Cross-tenant isolation: Workspace B never sees Workspace A's workspace_influencer_id on a global match
        ws_a_link = Influencer.objects.create(
            workspace=self.ws_a,
            global_influencer=self.existing_global,
            display_name='Layi Wasabi',
            ig_handle='layiwasabi',
        )
        res_b_hit = self.client.get(
            f'/api/v1/influencers/check-existing/?workspace_id={self.ws_b.id}&ig_url=@LAYIWASABI'
        )
        self.assertEqual(res_b_hit.status_code, 200)
        self.assertTrue(res_b_hit.data['exists'])
        self.assertIsNone(res_b_hit.data['existing_influencer']['workspace_influencer_id'])
        self.assertNotEqual(res_b_hit.data['existing_influencer']['id'], ws_a_link.id)

        # 2. Simulate an orphaned workspace Influencer left behind by GlobalInfluencer.delete() (on_delete=SET_NULL)
        orphan = Influencer.objects.create(
            workspace=self.ws_a,
            global_influencer=None,
            display_name='Deleted Creator',
            x_handle='finkd_deleted',
        )

        # Pre-check must report exists=False so the deleted creator can be profiled again
        self.client.force_authenticate(user=self.user_a)
        res_check = self.client.get(
            f'/api/v1/influencers/check-existing/?workspace_id={self.ws_a.id}&x_url=@finkd_deleted'
        )
        self.assertEqual(res_check.status_code, 200)
        self.assertFalse(res_check.data['exists'])

        # POST /api/v1/influencers/ creates a fresh GlobalInfluencer and re-adopts the orphan row
        res_reprofile = self.client.post('/api/v1/influencers/', {
            'workspace_id': self.ws_a.id,
            'niche': 'Technology',
            'x_url': 'https://x.com/finkd_deleted',
        }, format='json')
        self.assertIn(res_reprofile.status_code, (201, 202))
        orphan.refresh_from_db()
        self.assertIsNotNone(orphan.global_influencer_id)
        self.assertEqual(
            Influencer.objects.filter(workspace=self.ws_a, x_handle='finkd_deleted').count(),
            1,
        )




