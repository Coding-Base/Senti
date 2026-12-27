from datetime import datetime, timedelta, timezone as dt_timezone
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone

from apps.accounts.models import Brand, Workspace
from apps.billing.models import CreditLedger
from apps.billing.services.wallet import add_credits, get_balance
from apps.campaigns.models import Campaign, CampaignInfluencer, TrackedPost
from apps.campaigns.services.polling_scheduler import get_polling_tier_for_post
from apps.influencers.models import Influencer
from apps.sentiment.models import Comment
from tasks.fetch_tasks import fetch_tracked_post_metrics_task, poll_active_posts_scheduled
from tasks.sentiment_tasks import analyze_post_comments_task

User = get_user_model()


class PollingPipelineTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username="poll_owner",
            email="poll_owner@example.com",
            password="Password123!",
            is_email_verified=True,
        )
        self.workspace = Workspace.objects.create(
            name="Poll WS",
            type=Workspace.Types.AGENCY,
            owner=self.owner,
        )
        self.brand = Brand.objects.create(workspace=self.workspace, name="Poll Brand")
        self.influencer = Influencer.objects.create(
            workspace=self.workspace,
            display_name="Poll Creator",
        )
        self.campaign = Campaign.objects.create(
            workspace=self.workspace,
            brand=self.brand,
            name="Live Campaign",
            status=Campaign.Statuses.ACTIVE,
        )
        self.ci = CampaignInfluencer.objects.create(
            campaign=self.campaign,
            influencer=self.influencer,
        )

    def test_celery_beat_and_task_routes_target_consumed_queues(self):
        from sentimentri.celery import app

        consumed_queues = {"fetch", "sentiment", "scoring", "reports", "scheduled"}

        for entry_name, cfg in app.conf.beat_schedule.items():
            task_name = cfg["task"]
            opts = dict(cfg.get("options") or {})
            route = app.amqp.router.route(opts, task_name)
            queue_name = route["queue"].name
            self.assertIn(
                queue_name,
                consumed_queues,
                f"Beat entry {entry_name} ({task_name}) routed to unconsumed queue {queue_name!r}",
            )

        expected_routes = {
            "tasks.fetch_tasks.poll_active_posts_scheduled": "fetch",
            "tasks.fetch_tasks.fetch_tracked_post_metrics_task": "fetch",
            "tasks.sentiment_tasks.analyze_post_comments_task": "sentiment",
            "tasks.scoring_tasks.calculate_centi_score_task": "scoring",
            "apps.billing.tasks.expire_lapsed_subscriptions": "scheduled",
        }
        for task_name, expected_queue in expected_routes.items():
            route = app.amqp.router.route({}, task_name)
            self.assertEqual(route["queue"].name, expected_queue)

    def test_poll_active_posts_recovers_orphaned_null_next_poll_at_and_leases(self):
        add_credits(self.owner, 5, CreditLedger.EntryType.TOPUP, "credits", reference="orphan_1")
        orphan = TrackedPost.objects.create(
            campaign_inf=self.ci,
            platform=TrackedPost.Platforms.INSTAGRAM,
            post_url="https://www.instagram.com/p/orphan123/",
            status=TrackedPost.Statuses.MONITORING,
            next_poll_at=None,
        )
        # Backdate created_at beyond 5-minute grace window
        TrackedPost.objects.filter(pk=orphan.pk).update(
            created_at=timezone.now() - timedelta(minutes=10)
        )

        # Freshly created post with next_poll_at=None (< 5m old) should NOT be double-dispatched
        brand_new = TrackedPost.objects.create(
            campaign_inf=self.ci,
            platform=TrackedPost.Platforms.INSTAGRAM,
            post_url="https://www.instagram.com/p/fresh123/",
            status=TrackedPost.Statuses.MONITORING,
            next_poll_at=None,
        )

        with patch("tasks.fetch_tasks.fetch_tracked_post_metrics_task.delay") as mock_delay:
            dispatched = poll_active_posts_scheduled()

        self.assertEqual(dispatched, 1)
        mock_delay.assert_called_once_with(orphan.id)

        orphan.refresh_from_db()
        self.assertIsNotNone(orphan.next_poll_at)
        self.assertGreater(orphan.next_poll_at, timezone.now())

        brand_new.refresh_from_db()
        self.assertIsNone(brand_new.next_poll_at)

    def test_poll_active_posts_skips_when_scheduler_lock_held(self):
        add_credits(self.owner, 5, CreditLedger.EntryType.TOPUP, "credits", reference="lock_1")
        TrackedPost.objects.create(
            campaign_inf=self.ci,
            platform=TrackedPost.Platforms.INSTAGRAM,
            post_url="https://www.instagram.com/p/locked123/",
            status=TrackedPost.Statuses.MONITORING,
            next_poll_at=timezone.now() - timedelta(minutes=1),
        )

        with patch("tasks.fetch_tasks._acquire_redis_lock", return_value=(False, None)), \
             patch("tasks.fetch_tasks.fetch_tracked_post_metrics_task.delay") as mock_delay:
            dispatched = poll_active_posts_scheduled()

        self.assertEqual(dispatched, 0)
        mock_delay.assert_not_called()

    def test_poll_active_posts_skips_post_with_in_flight_lock(self):
        add_credits(self.owner, 5, CreditLedger.EntryType.TOPUP, "credits", reference="inflight_1")
        post = TrackedPost.objects.create(
            campaign_inf=self.ci,
            platform=TrackedPost.Platforms.INSTAGRAM,
            post_url="https://www.instagram.com/p/inflight123/",
            status=TrackedPost.Statuses.MONITORING,
            next_poll_at=timezone.now() - timedelta(minutes=1),
        )

        with patch("tasks.fetch_tasks._acquire_redis_lock", return_value=(True, "tok")), \
             patch("tasks.fetch_tasks._release_redis_lock"), \
             patch("tasks.fetch_tasks._is_redis_lock_held", return_value=True), \
             patch("tasks.fetch_tasks.fetch_tracked_post_metrics_task.delay") as mock_delay:
            dispatched = poll_active_posts_scheduled()

        self.assertEqual(dispatched, 0)
        mock_delay.assert_not_called()

    def test_fetch_tracked_post_skips_when_per_post_lock_held(self):
        add_credits(self.owner, 3, CreditLedger.EntryType.TOPUP, "credits", reference="postlock_1")
        post = TrackedPost.objects.create(
            campaign_inf=self.ci,
            platform=TrackedPost.Platforms.INSTAGRAM,
            post_url="https://www.instagram.com/p/postlock123/",
            status=TrackedPost.Statuses.MONITORING,
            next_poll_at=timezone.now(),
        )

        with patch("tasks.fetch_tasks._acquire_redis_lock", return_value=(False, None)), \
             patch("apps.integrations.sociavault.client.sociavault_client.get_instagram_post_info") as mock_sv:
            ok = fetch_tracked_post_metrics_task(post.id)

        self.assertFalse(ok)
        mock_sv.assert_not_called()
        self.assertEqual(get_balance(self.owner), 3)

    def test_transient_fetch_failure_schedules_backoff_and_refunds_credit(self):
        add_credits(self.owner, 2, CreditLedger.EntryType.TOPUP, "credits", reference="fail_1")
        post = TrackedPost.objects.create(
            campaign_inf=self.ci,
            platform=TrackedPost.Platforms.INSTAGRAM,
            post_url="https://www.instagram.com/p/fail123/",
            status=TrackedPost.Statuses.MONITORING,
            next_poll_at=None,
        )

        before = timezone.now()
        with patch(
            "apps.integrations.sociavault.client.sociavault_client.get_instagram_post_info",
            side_effect=RuntimeError("SociaVault 503"),
        ):
            ok = fetch_tracked_post_metrics_task(post.id)

        self.assertFalse(ok)
        self.assertEqual(get_balance(self.owner), 2)
        post.refresh_from_db()
        self.assertEqual(post.status, TrackedPost.Statuses.MONITORING)
        self.assertEqual(post.consecutive_fetch_failures, 1)
        self.assertIsNotNone(post.next_poll_at)
        self.assertGreaterEqual(post.next_poll_at, before + timedelta(minutes=14))

    def test_fifth_consecutive_failure_marks_error_and_clears_next_poll_at(self):
        add_credits(self.owner, 2, CreditLedger.EntryType.TOPUP, "credits", reference="fail_5")
        post = TrackedPost.objects.create(
            campaign_inf=self.ci,
            platform=TrackedPost.Platforms.INSTAGRAM,
            post_url="https://www.instagram.com/p/fail5/",
            status=TrackedPost.Statuses.MONITORING,
            consecutive_fetch_failures=4,
            next_poll_at=timezone.now(),
        )

        with patch(
            "apps.integrations.sociavault.client.sociavault_client.get_instagram_post_info",
            side_effect=RuntimeError("SociaVault 500"),
        ):
            ok = fetch_tracked_post_metrics_task(post.id)

        self.assertFalse(ok)
        post.refresh_from_db()
        self.assertEqual(post.status, TrackedPost.Statuses.ERROR)
        self.assertEqual(post.consecutive_fetch_failures, 5)
        self.assertIsNone(post.next_poll_at)

    def test_fetch_normalizes_naive_published_at_to_utc(self):
        add_credits(self.owner, 3, CreditLedger.EntryType.TOPUP, "credits", reference="tz_1")
        post = TrackedPost.objects.create(
            campaign_inf=self.ci,
            platform=TrackedPost.Platforms.INSTAGRAM,
            post_url="https://www.instagram.com/p/tztest123/",
            status=TrackedPost.Statuses.MONITORING,
            next_poll_at=timezone.now(),
        )
        payload = {
            "data": {
                "xdt_shortcode_media": {
                    "like_count": 42,
                    "comment_count": 0,
                    "video_play_count": 500,
                    "created_at": "2026-12-20 14:30:00",  # naive timestamp string
                }
            }
        }
        with patch(
            "apps.integrations.sociavault.client.sociavault_client.get_instagram_post_info",
            return_value=payload,
        ):
            ok = fetch_tracked_post_metrics_task(post.id)

        self.assertTrue(ok)
        post.refresh_from_db()
        self.assertIsNotNone(post.published_at)
        self.assertFalse(timezone.is_naive(post.published_at))
        self.assertIsNotNone(post.next_poll_at)

    def test_sentiment_task_handles_naive_timestamps_and_preserves_counts_on_empty_fetch(self):
        post = TrackedPost.objects.create(
            campaign_inf=self.ci,
            platform=TrackedPost.Platforms.INSTAGRAM,
            post_url="https://www.instagram.com/p/sent123/",
            status=TrackedPost.Statuses.MONITORING,
        )
        raw_resp = {
            "data": {
                "comments": [
                    {
                        "id": "c1",
                        "username": "alice",
                        "text": "Love Poll Brand! Amazing product!",
                        "created_at": "2026-12-20 12:00:00",  # naive -> previously crashed on timezone.utc
                    }
                ]
            }
        }
        with patch(
            "apps.integrations.sociavault.client.sociavault_client.get_instagram_comments",
            return_value=raw_resp,
        ), patch("tasks.scoring_tasks.calculate_centi_score_task.delay") as mock_score:
            ok = analyze_post_comments_task(post.id)

        self.assertTrue(ok)
        mock_score.assert_called_once_with(self.influencer.id)
        post.refresh_from_db()
        self.assertEqual(Comment.objects.filter(tracked_post=post).count(), 1)
        saved_comment = Comment.objects.get(tracked_post=post, platform_comment_id="c1")
        self.assertFalse(timezone.is_naive(saved_comment.created_at))
        initial_total = post.sentiment_positive + post.sentiment_neutral + post.sentiment_negative
        self.assertEqual(initial_total, 1)

        # Simulate transient empty/failed comment fetch on next poll: must NOT wipe counts to 0
        with patch(
            "apps.integrations.sociavault.client.sociavault_client.get_instagram_comments",
            side_effect=RuntimeError("API timeout"),
        ), patch("tasks.scoring_tasks.calculate_centi_score_task.delay") as mock_score_2:
            ok2 = analyze_post_comments_task(post.id)

        self.assertTrue(ok2)
        mock_score_2.assert_not_called()
        post.refresh_from_db()
        self.assertEqual(
            post.sentiment_positive + post.sentiment_neutral + post.sentiment_negative,
            initial_total,
        )

    def test_get_polling_tier_for_post_handles_naive_datetime(self):
        naive_recent = datetime.now(dt_timezone.utc).replace(tzinfo=None) - timedelta(hours=2)
        tier = get_polling_tier_for_post(naive_recent, campaign=self.campaign)
        self.assertEqual(tier, "T1")
