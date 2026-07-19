import logging
from django.db.models import Avg, Sum
from apps.influencers.models import OrganicBenchmark, PlatformMetrics

logger = logging.getLogger(__name__)


class BenchmarkEngine:
    @classmethod
    def calculate_platform_benchmarks(cls, influencer, platform):
        """
        Calculates and returns the baseline average metrics (views, likes, comments, engagement)
        for an influencer's organic posts.
        """
        posts = OrganicBenchmark.objects.filter(influencer=influencer, platform=platform)
        count = posts.count()

        if count == 0:
            return {
                'avg_views': 0,
                'avg_likes': 0,
                'avg_comments': 0,
                'avg_shares': 0,
                'avg_engagement_total': 0.0
            }

        aggregates = posts.aggregate(
            avg_views=Avg('views'),
            avg_likes=Avg('likes'),
            avg_comments=Avg('comments_count'),
            avg_shares=Avg('shares'),
            avg_eng=Avg('engagement_total')
        )

        return {
            'avg_views': round(aggregates['avg_views'] or 0),
            'avg_likes': round(aggregates['avg_likes'] or 0),
            'avg_comments': round(aggregates['avg_comments'] or 0),
            'avg_shares': round(aggregates['avg_shares'] or 0),
            'avg_engagement_total': round(aggregates['avg_eng'] or 0.0, 2)
        }

    @classmethod
    def compare_post_to_benchmark(cls, tracked_post):
        """
        Compares a tracked campaign post's metrics to the creator's organic benchmark for that platform.
        Returns percentage differences.
        """
        influencer = tracked_post.campaign_inf.influencer
        platform = tracked_post.platform

        benchmarks = cls.calculate_platform_benchmarks(influencer, platform)

        # Engagement total for tracked post = likes + comments + shares + saves
        tracked_engagement = (
            tracked_post.likes +
            tracked_post.comments_count +
            tracked_post.shares +
            tracked_post.saves
        )

        def pct_diff(actual, baseline):
            if not baseline:
                return 100.0 if actual > 0 else 0.0
            return round(((actual - baseline) / baseline) * 100, 2)

        return {
            'views_diff_pct': pct_diff(tracked_post.views, benchmarks['avg_views']),
            'likes_diff_pct': pct_diff(tracked_post.likes, benchmarks['avg_likes']),
            'comments_diff_pct': pct_diff(tracked_post.comments_count, benchmarks['avg_comments']),
            'engagement_diff_pct': pct_diff(tracked_engagement, benchmarks['avg_engagement_total']),
            'benchmarks': benchmarks
        }
