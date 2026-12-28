from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase

from apps.accounts.models import Workspace
from apps.influencers.models import (
    GlobalInfluencer,
    Influencer,
    OrganicBenchmark,
    PlatformMetrics,
)
from apps.influencers.services.profile_fetcher import (
    LATEST_BENCHMARK_POSTS_LIMIT,
    ProfileFetcher,
    _extract_twitter_items,
    _extract_twitter_rest_id,
)

User = get_user_model()


class MultiPlatformIngestionTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username='ingest_owner',
            email='ingest@example.com',
            password='StrongPassword123!',
            is_email_verified=True,
        )
        self.ws = Workspace.objects.create(
            name='Ingest WS',
            type=Workspace.Types.BRAND,
            owner=self.owner,
        )

    @patch('tasks.sentiment_tasks.analyze_organic_post_comments_task.delay')
    @patch('apps.sentiment.services.llm_service.LLMService.generate_global_influencer_analysis')
    @patch('apps.scoring.services.calculator.SentiScoreCalculator.calculate_global_influencer_senti_score')
    @patch('apps.influencers.services.profile_fetcher.sociavault_client')
    def test_profile_with_both_instagram_and_x_fetches_both_metrics_and_posts(
        self, mock_sv, _mock_calc, _mock_llm, _mock_delay
    ):
        gi = GlobalInfluencer.objects.create(
            display_name='Dual Creator',
            ig_handle='dual_ig',
            x_handle='dual_x',
        )
        Influencer.objects.create(
            workspace=self.ws,
            global_influencer=gi,
            display_name='Dual Creator',
            ig_handle='dual_ig',
            x_handle='dual_x',
        )

        # Instagram returns 12 posts (oldest to newest)
        mock_sv.get_instagram_profile.return_value = {
            'data': {
                'user': {
                    'full_name': 'Dual Creator Official',
                    'edge_followed_by': {'count': 200_000},
                    'edge_owner_to_timeline_media': {
                        'edges': [
                            {
                                'node': {
                                    'shortcode': f'ig_{i}',
                                    'taken_at_timestamp': 1_700_000_000 + i * 86400,
                                    'edge_media_preview_like': {'count': 1000 + i},
                                    'edge_media_to_comment': {'count': 50},
                                    'video_play_count': 10_000,
                                    'caption': {'text': f'IG post {i}'},
                                }
                            }
                            for i in range(1, 13)
                        ]
                    },
                }
            }
        }

        # Twitter profile uses nested data.user.result shape and dict-indexed GraphQL timeline
        mock_sv.get_twitter_profile.return_value = {
            'data': {
                'user': {
                    'result': {
                        'rest_id': '987654321',
                        'legacy': {
                            'screen_name': 'dual_x',
                            'name': 'Dual X',
                            'followers_count': 85_000,
                        },
                    }
                }
            }
        }
        mock_sv.get_twitter_user_tweets_all.return_value = {
            'data': {
                'user': {
                    'result': {
                        'timeline_v2': {
                            'timeline': {
                                'instructions': {
                                    '0': {
                                        'type': 'TimelineAddEntries',
                                        'entries': {
                                            '0': {
                                                'entryId': 'tweet-old',
                                                'content': {
                                                    'itemContent': {
                                                        'tweet_results': {
                                                            'result': {
                                                                'rest_id': '100',
                                                                'views': {'count': '500'},
                                                                'legacy': {
                                                                    'id_str': '100',
                                                                    'created_at': 'Mon Jan 01 12:00:00 +0000 2023',
                                                                    'full_text': 'Old pinned tweet',
                                                                    'favorite_count': 10,
                                                                    'reply_count': 1,
                                                                    'retweet_count': 1,
                                                                },
                                                            }
                                                        }
                                                    }
                                                },
                                            },
                                            '1': {
                                                'entryId': 'tweet-new',
                                                'content': {
                                                    'itemContent': {
                                                        'tweet_results': {
                                                            'result': {
                                                                'rest_id': '200',
                                                                'views': {'count': '9000'},
                                                                'legacy': {
                                                                    'id_str': '200',
                                                                    'created_at': 'Fri Nov 27 12:00:00 +0000 2026',
                                                                    'full_text': 'Latest 2026 tweet',
                                                                    'favorite_count': 400,
                                                                    'reply_count': 20,
                                                                    'retweet_count': 30,
                                                                },
                                                            }
                                                        }
                                                    }
                                                },
                                            },
                                            '2': {
                                                'entryId': 'tweet-new-dup',
                                                'content': {
                                                    'itemContent': {
                                                        'tweet_results': {
                                                            'result': {
                                                                'rest_id': '200',
                                                                'views': {'count': '9000'},
                                                                'legacy': {
                                                                    'id_str': '200',
                                                                    'created_at': 'Fri Nov 27 12:00:00 +0000 2026',
                                                                    'full_text': 'Latest 2026 tweet',
                                                                    'favorite_count': 400,
                                                                    'reply_count': 20,
                                                                    'retweet_count': 30,
                                                                },
                                                            }
                                                        }
                                                    }
                                                },
                                            },
                                        },
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        ok = ProfileFetcher().fetch_and_benchmark_global_influencer(gi.id)
        self.assertTrue(ok)

        ig_pm = PlatformMetrics.objects.get(global_influencer=gi, platform='IG')
        x_pm = PlatformMetrics.objects.get(global_influencer=gi, platform='X')
        self.assertEqual(ig_pm.followers, 200_000)
        self.assertEqual(x_pm.followers, 85_000)

        # IG stored latest 10 newest-first (ig_12 down to ig_3)
        ig_posts = list(OrganicBenchmark.objects.filter(global_influencer=gi, platform='IG').order_by('-post_created_at'))
        self.assertEqual(len(ig_posts), LATEST_BENCHMARK_POSTS_LIMIT)
        self.assertIn('/p/ig_12/', ig_posts[0].post_url)
        self.assertEqual(ig_posts[0].post_text, 'IG post 12')
        self.assertIn('/p/ig_3/', ig_posts[-1].post_url)

        # X deduplicated tweet 200 and ordered newest-first
        x_posts = list(OrganicBenchmark.objects.filter(global_influencer=gi, platform='X').order_by('-post_created_at'))
        self.assertEqual(len(x_posts), 2)
        self.assertIn('/status/200', x_posts[0].post_url)
        self.assertIn('/status/100', x_posts[1].post_url)
        mock_sv.get_twitter_user_tweets_all.assert_called_once()
        mock_sv.get_twitter_user_tweets.assert_not_called()

    @patch('tasks.sentiment_tasks.analyze_organic_post_comments_task.delay')
    @patch('apps.influencers.services.profile_fetcher.sociavault_client')
    def test_refetch_deduplicates_legacy_and_global_benchmarks_and_averages_only_latest(self, mock_sv, _mock_delay):
        gi = GlobalInfluencer.objects.create(display_name='Refetch X', x_handle='refetch_x')
        inf = Influencer.objects.create(
            workspace=self.ws,
            global_influencer=gi,
            display_name='Refetch X',
            x_handle='refetch_x',
        )
        # Seed a legacy influencer-linked benchmark row that previously survived re-fetch
        OrganicBenchmark.objects.create(
            influencer=inf,
            platform='X',
            post_url='https://x.com/refetch_x/status/legacy_1',
            likes=1,
            views=10,
        )

        mock_sv.get_twitter_profile.return_value = {
            'data': {'rest_id': '555', 'legacy': {'screen_name': 'refetch_x', 'followers_count': 10_000}}
        }
        # 10 new tweets with 100 likes each + 5 stale 2022 tweets with 99_999 likes each + duplicate of new_10
        new_tweets = [
            {
                'rest_id': f'new_{i}',
                'legacy': {
                    'id_str': f'new_{i}',
                    'created_at': f'Sun Nov {10 + i:02d} 12:00:00 +0000 2026',
                    'full_text': f'New {i}',
                    'favorite_count': 100,
                    'reply_count': 0,
                    'retweet_count': 0,
                },
            }
            for i in range(1, 11)
        ]
        stale_tweets = [
            {
                'rest_id': f'old_{i}',
                'legacy': {
                    'id_str': f'old_{i}',
                    'created_at': f'Mon Jan 0{i} 12:00:00 +0000 2022',
                    'full_text': f'Old {i}',
                    'favorite_count': 99_999,
                    'reply_count': 0,
                    'retweet_count': 0,
                },
            }
            for i in range(1, 6)
        ]
        mock_sv.get_twitter_user_tweets_all.return_value = {
            'data': {'tweets': stale_tweets + new_tweets + [new_tweets[-1]]}
        }

        ProfileFetcher()._fetch_twitter(gi)
        # Run a second time to verify idempotency (no duplicates on re-fetch)
        ProfileFetcher()._fetch_twitter(gi)

        all_x = list(OrganicBenchmark.objects.filter(platform='X'))
        self.assertEqual(len(all_x), LATEST_BENCHMARK_POSTS_LIMIT)
        self.assertFalse(any('legacy_1' in b.post_url or 'old_' in b.post_url for b in all_x))

        # Average likes must reflect ONLY the latest 10 tweets (100), not inflated by 2022 viral tweets
        pm = PlatformMetrics.objects.get(global_influencer=gi, platform='X')
        self.assertEqual(pm.avg_likes, 100)

    @patch('tasks.sentiment_tasks.analyze_organic_post_comments_task.delay')
    @patch('apps.influencers.services.profile_fetcher.sociavault_client')
    def test_twitter_failure_does_not_create_zero_metrics_or_wipe_existing_benchmarks(self, mock_sv, _mock_delay):
        gi = GlobalInfluencer.objects.create(display_name='Resilient X', x_handle='resilient_x')
        OrganicBenchmark.objects.create(
            global_influencer=gi,
            platform='X',
            post_url='https://x.com/resilient_x/status/existing_1',
            likes=50,
            views=500,
        )

        mock_sv.get_twitter_profile.return_value = {'success': False, 'error': 'Rate limit exceeded'}
        mock_sv.get_twitter_user_tweets.return_value = {'success': False, 'error': 'Rate limit exceeded'}

        ProfileFetcher()._fetch_twitter(gi)

        self.assertFalse(PlatformMetrics.objects.filter(global_influencer=gi, platform='X').exists())
        self.assertEqual(OrganicBenchmark.objects.filter(global_influencer=gi, platform='X').count(), 1)
        gi.refresh_from_db()
        self.assertIn('Rate limit exceeded', gi.last_fetch_error or '')

    @patch('tasks.sentiment_tasks.analyze_organic_post_comments_task.delay')
    @patch('apps.sentiment.services.llm_service.LLMService.generate_global_influencer_analysis')
    @patch('apps.scoring.services.calculator.SentiScoreCalculator.calculate_global_influencer_senti_score')
    @patch('apps.influencers.services.profile_fetcher.sociavault_client')
    def test_partial_failure_preserves_x_error_when_ig_succeeds(
        self, mock_sv, _mock_calc, _mock_llm, _mock_delay
    ):
        gi = GlobalInfluencer.objects.create(
            display_name='Partial Fail',
            ig_handle='partial_ig',
            x_handle='partial_x',
        )
        inf = Influencer.objects.create(
            workspace=self.ws,
            global_influencer=gi,
            display_name='Partial Fail',
            ig_handle='partial_ig',
            x_handle='partial_x',
        )

        mock_sv.get_instagram_profile.return_value = {
            'data': {'user': {'full_name': 'Partial IG', 'follower_count': 10_000}}
        }
        mock_sv.get_instagram_posts.return_value = {'data': []}
        mock_sv.get_twitter_profile.side_effect = RuntimeError('X upstream 502')
        mock_sv.get_twitter_user_tweets.side_effect = RuntimeError('X upstream 502')

        ok = ProfileFetcher().fetch_and_benchmark_global_influencer(gi.id)
        self.assertTrue(ok)

        gi.refresh_from_db()
        inf.refresh_from_db()
        self.assertIn('X upstream 502', gi.last_fetch_error or '')
        self.assertIn('X upstream 502', inf.last_fetch_error or '')

    @patch('tasks.sentiment_tasks.analyze_organic_post_comments_task.delay')
    @patch('apps.influencers.services.profile_fetcher.sociavault_client')
    def test_instagram_audit_fixes_no_edge_follow_and_safe_none_dicts(self, mock_sv, _mock_delay):
        gi = GlobalInfluencer.objects.create(display_name='IG Audit', ig_handle='ig_audit')
        mock_sv.get_instagram_profile.return_value = {
            'data': {
                'user': {
                    'full_name': 'IG Audit User',
                    'edge_followed_by': None,
                    'edge_follow': {'count': 999},  # Following count - must NOT be used as followers
                    'follower_count': '12,500',
                    'posts': [
                        {
                            'code': 'abc1',
                            'taken_at': 1_795_900_800,
                            'edge_media_preview_like': None,
                            'edge_media_to_comment': None,
                            'like_count': '200',
                            'comment_count': '20',
                            'caption': {'text': 'Dict caption'},
                        },
                        {
                            'code': 'abc1',  # duplicate
                            'taken_at': 1_795_900_800,
                            'like_count': '200',
                            'comment_count': '20',
                        },
                    ],
                }
            }
        }

        ProfileFetcher()._fetch_instagram(gi)

        pm = PlatformMetrics.objects.get(global_influencer=gi, platform='IG')
        self.assertEqual(pm.followers, 12_500)
        self.assertEqual(pm.avg_likes, 200)
        self.assertEqual(pm.avg_comments, 20)
        self.assertEqual(pm.avg_views, 1100)  # (200 + 20) * 5

        benches = list(OrganicBenchmark.objects.filter(global_influencer=gi, platform='IG'))
        self.assertEqual(len(benches), 1)
        self.assertEqual(benches[0].post_text, 'Dict caption')
        self.assertIn('/p/abc1/', benches[0].post_url)

    @patch('tasks.sentiment_tasks.analyze_organic_post_comments_task.delay')
    @patch('apps.influencers.services.profile_fetcher.sociavault_client')
    def test_tiktok_audit_fixes_string_statsv2_and_dedup(self, mock_sv, _mock_delay):
        gi = GlobalInfluencer.objects.create(display_name='TT Audit', tiktok_handle='tt_audit')
        mock_sv.get_tiktok_profile.return_value = {
            'data': {
                'user': None,
                'statsV2': {'followerCount': '45000'},
            }
        }
        mock_sv.get_tiktok_videos.return_value = {
            'data': {
                'videos': [
                    {
                        'aweme_id': 'v1',
                        'create_time': 1_795_900_800,
                        'desc': 'Latest video',
                        'stats': {'diggCount': '300', 'commentCount': '30', 'playCount': '5000'},
                    },
                    {
                        'aweme_id': 'v1',  # duplicate
                        'create_time': 1_795_900_800,
                        'desc': 'Latest video',
                        'stats': {'diggCount': '300', 'commentCount': '30', 'playCount': '5000'},
                    },
                ]
            }
        }

        ProfileFetcher()._fetch_tiktok(gi)

        pm = PlatformMetrics.objects.get(global_influencer=gi, platform='TT')
        self.assertEqual(pm.followers, 45_000)
        self.assertEqual(pm.avg_likes, 300)
        self.assertEqual(pm.avg_views, 5000)
        benches = list(OrganicBenchmark.objects.filter(global_influencer=gi, platform='TT'))
        self.assertEqual(len(benches), 1)

    def test_extract_twitter_helpers_cover_nested_and_dict_indexed_payloads(self):
        nested_profile = {
            'data': {
                'data': {
                    'user': {
                        'result': {
                            'rest_id': '424242',
                            'core': {'screen_name': 'NestedUser'},
                        }
                    }
                }
            }
        }
        self.assertEqual(_extract_twitter_rest_id(nested_profile, expected_handle='nesteduser'), '424242')
        self.assertIsNone(_extract_twitter_rest_id(nested_profile, expected_handle='someoneelse'))

        flat_dict_tweets = {
            'data': {
                '0': {'rest_id': 't1', 'legacy': {'id_str': 't1', 'full_text': 'First'}},
                '1': {'rest_id': 't1', 'legacy': {'id_str': 't1', 'full_text': 'Duplicate'}},
                '2': {'rest_id': 't2', 'legacy': {'id_str': 't2', 'full_text': 'Second'}},
            }
        }
        extracted = _extract_twitter_items(flat_dict_tweets)
        self.assertEqual(len(extracted), 2)

    def test_extract_twitter_rejects_graphql_timeline_id_and_extracts_deep_nested_tweets(self):
        # 1. Timeline container with base64 ID ("Timeline:...") and empty instructions MUST NOT be treated as a tweet
        empty_timeline_resp = {
            'success': True,
            'data': {
                'timeline': {
                    'id': 'VGltZWxpbmU6CgBdAAAAAAKiYi0A',
                    'instructions': [],
                }
            },
        }
        self.assertEqual(_extract_twitter_items(empty_timeline_resp), [])

        # 2. Deeply nested user_result -> timeline_response -> timeline with Timeline ID + tweetResult (singular)
        deep_nested_resp = {
            'success': True,
            'data': {
                'user_result': {
                    'result': {
                        'timeline_response': {
                            'timeline': {
                                'id': 'VGltZWxpbmU6CgBdAAAAAAKiYi0A',
                                'instructions': {
                                    '0': {
                                        'type': 'TimelineAddEntries',
                                        'entries': {
                                            '0': {
                                                'entryId': 'tweet-1872345678901234567',
                                                'content': {
                                                    'content': {
                                                        'tweetResult': {
                                                            'result': {
                                                                '__typename': 'Tweet',
                                                                'rest_id': '1872345678901234567',
                                                                'views': {'count': '125000'},
                                                                'legacy': {
                                                                    'id_str': '1872345678901234567',
                                                                    'created_at': 'Sun Dec 27 18:00:00 +0000 2026',
                                                                    'full_text': 'Latest real post',
                                                                    'favorite_count': 4200,
                                                                    'reply_count': 310,
                                                                    'retweet_count': 500,
                                                                },
                                                                'quoted_status_result': {
                                                                    'result': {
                                                                        '__typename': 'Tweet',
                                                                        'rest_id': '9999999999999999999',
                                                                        'legacy': {
                                                                            'id_str': '9999999999999999999',
                                                                            'full_text': 'Quoted tweet should not be extracted separately',
                                                                        },
                                                                    }
                                                                },
                                                            }
                                                        }
                                                    }
                                                },
                                            }
                                        },
                                    }
                                },
                            }
                        }
                    }
                }
            },
        }
        extracted = _extract_twitter_items(deep_nested_resp)
        self.assertEqual(len(extracted), 1)
        self.assertEqual(extracted[0]['rest_id'], '1872345678901234567')

    @patch('tasks.sentiment_tasks.analyze_organic_post_comments_task.delay')
    @patch('apps.influencers.services.profile_fetcher.sociavault_client')
    def test_profile_best_product_timeline_and_tiktok_empty_itemlist_do_not_drop_or_corrupt(self, mock_sv, _mock_delay):
        import base64

        gi = GlobalInfluencer.objects.create(
            display_name='Tony O. Elumelu',
            x_handle='tonyoelumelu',
            tiktok_handle='tonyoelumelu',
        )
        relay_uid = base64.b64encode(b'User:277920665').decode('ascii')
        relay_tid = base64.b64encode(b'Tweet:1873100000000000001').decode('ascii')

        mock_sv.get_twitter_profile.return_value = {
            'success': True,
            'data': {
                'id': relay_uid,
                'core': {'screen_name': 'tonyoelumelu', 'name': 'Tony O. Elumelu'},
                'relationship_counts': {'followers': 1_650_000},
            },
        }
        mock_sv.get_twitter_user_tweets_all.return_value = {
            'success': True,
            'data': {
                'error': False,
                'cursor': {'bottom': 'abc'},
                'result': {
                    'id': 'VGltZWxpbmU6CgBdAAAAABCQu5kA',
                    'timeline': {
                        'id': 'ProfileBestProduct-Timeline',
                        'instructions': [
                            {'__typename': 'TimelineClearCache'},
                            {
                                '__typename': 'TimelineAddEntries',
                                'entries': [
                                    {
                                        'entry_id': 'tweet-1873100000000000001',
                                        'content': {
                                            '__typename': 'TimelineTimelineItem',
                                            'client_event_info': {'component': 'tweet'},
                                            'item_content': {
                                                '__typename': 'TimelineTweet',
                                                'tweet_result': {
                                                    'result': {
                                                        '__typename': 'Tweet',
                                                        'id': relay_tid,
                                                        'details': {
                                                            'full_text': 'Africapitalism in action!',
                                                            'created_at_ms': 1798490000000,
                                                        },
                                                        'counts': {
                                                            'favorite_count': 2500,
                                                            'reply_count': 180,
                                                            'retweet_count': 420,
                                                            'bookmark_count': 90,
                                                        },
                                                        'view_count_info': {'count': '85000'},
                                                    }
                                                },
                                            },
                                        },
                                    }
                                ],
                            },
                        ],
                    },
                },
            },
        }

        # Exact SociaVault /tiktok/profile shape with empty itemList={} + user/stats dicts
        tiktok_playground_payload = {
            'success': True,
            'data': {
                'success': True,
                'user': {
                    'id': '6766141181228237830',
                    'uniqueId': 'tonyoelumelu',
                    'nickname': 'tonyoelumelu',
                    'createTime': 1575386406,
                    'secUid': 'MS4wLjABAAAAxuqptRv5aNGtFWv3BJBfOQfAL8_jB1zRdl8Jots6ZhttxPvyI-_dAJc3IGkSoqGt',
                },
                'stats': {'followerCount': 145, 'videoCount': 3},
                'statsV2': {'followerCount': '145', 'videoCount': '3'},
                'itemList': {},
            },
        }
        mock_sv.get_tiktok_profile.return_value = tiktok_playground_payload
        mock_sv.get_tiktok_videos.return_value = tiktok_playground_payload

        fetcher = ProfileFetcher()
        fetcher._fetch_twitter(gi)
        fetcher._fetch_tiktok(gi)

        mock_sv.get_twitter_user_tweets.assert_not_called()
        x_pm = PlatformMetrics.objects.get(global_influencer=gi, platform='X')
        self.assertEqual(x_pm.followers, 1_650_000)
        self.assertEqual(x_pm.avg_likes, 2500)
        self.assertEqual(x_pm.avg_views, 85000)
        x_benches = list(OrganicBenchmark.objects.filter(global_influencer=gi, platform='X'))
        self.assertEqual(len(x_benches), 1)
        self.assertIn('/status/1873100000000000001', x_benches[0].post_url)
        self.assertEqual(x_benches[0].post_text, 'Africapitalism in action!')

        tt_pm = PlatformMetrics.objects.get(global_influencer=gi, platform='TT')
        self.assertEqual(tt_pm.followers, 145)
        # Empty itemList={} must NOT create bogus benchmark rows from `user` or `stats` dicts
        self.assertEqual(OrganicBenchmark.objects.filter(global_influencer=gi, platform='TT').count(), 0)
