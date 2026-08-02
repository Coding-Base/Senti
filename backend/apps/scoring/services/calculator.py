import logging
from datetime import timedelta
from django.utils import timezone
from django.db.models import Sum, Q, Count
from apps.influencers.models import Influencer, PlatformMetrics, OrganicBenchmark
from apps.scoring.models import CentiScoreHistory, SentiScoreHistory
from apps.scoring.services.metrics_engine import MetricsEngine

logger = logging.getLogger(__name__)


class SentiScoreCalculator:
    """
    Core scoring service that computes the proprietary 0-100 Senti Score
    for every profiled influencer using the 4-component weighted model from MetricsEngine.
    """
    @classmethod
    def calculate_senti_score(cls, influencer_id: int) -> int:
        try:
            influencer = Influencer.objects.get(pk=influencer_id)
        except Influencer.DoesNotExist:
            logger.error(f"Influencer {influencer_id} not found for Senti Score calculation.")
            return 0

        metrics_list = PlatformMetrics.objects.filter(influencer=influencer)
        total_followers = sum(m.followers for m in metrics_list)

        if not metrics_list.exists() or total_followers == 0:
            # No real data pull yet, initialize to 0 / POOR
            influencer.senti_score = 0
            influencer.senti_label = 'POOR'
            influencer.centi_score = 0
            influencer.sentiment_rating = 'NEUTRAL'
            influencer.save()
            return 0

        # --- 1. C1 Net Sentiment (30% weight) ---
        from apps.campaigns.models import TrackedPost
        from apps.sentiment.models import Comment

        tracked_posts = TrackedPost.objects.filter(campaign_inf__influencer=influencer).order_by('-published_at', '-created_at')[:10]
        
        pos_total = 0
        neg_total = 0
        if tracked_posts.exists():
            post_ids = [p.id for p in tracked_posts]
            pos_total = TrackedPost.objects.filter(id__in=post_ids).aggregate(total=Sum('sentiment_positive'))['total'] or 0
            neg_total = TrackedPost.objects.filter(id__in=post_ids).aggregate(total=Sum('sentiment_negative'))['total'] or 0

        if pos_total + neg_total == 0:
            # Check comment model directly if tracked post counts weren't aggregated
            pos_total = Comment.objects.filter(tracked_post__campaign_inf__influencer=influencer, sentiment='POS').count()
            neg_total = Comment.objects.filter(tracked_post__campaign_inf__influencer=influencer, sentiment='NEG').count()

        if pos_total + neg_total > 0:
            c1_result = MetricsEngine.c1_net_sentiment(pos_total, neg_total)
        else:
            # Default strong baseline if no comments scraped yet
            c1_result = {"raw_value": 75.0, "score": 75, "grade": "Strong", "weight": 0.30}

        # --- 2. C2 Resonance Efficiency (30% weight) ---
        # Update each PlatformMetrics record with AAR, CR, RE and aggregate overall totals
        total_views = 0
        total_eng = 0
        
        for p_metric in metrics_list:
            p_eng = MetricsEngine.engagement_total(
                p_metric.avg_likes, p_metric.avg_comments, 
                p_metric.avg_shares, p_metric.avg_saves, p_metric.avg_reposts
            )
            p_c2 = MetricsEngine.c2_resonance_efficiency(p_metric.avg_views, p_metric.followers, p_eng)
            
            # Save calculated per-platform KPI metrics
            p_metric.aar = p_c2["aar"]
            p_metric.cr = p_c2["cr"]
            p_metric.resonance_efficiency = p_c2["re"]
            p_metric.save()

            total_views += p_metric.avg_views
            total_eng += p_eng

        # Calculate combined C2 across all platforms
        c2_result = MetricsEngine.c2_resonance_efficiency(total_views, total_followers, total_eng)

        # --- 3. C3 Comment Quality (20% weight) ---
        total_comments_count = Comment.objects.filter(tracked_post__campaign_inf__influencer=influencer).count()
        if total_comments_count > 0:
            substantive_count = Comment.objects.filter(
                tracked_post__campaign_inf__influencer=influencer, 
                is_substantive=True, 
                is_pod_flagged=False
            ).count()
            c3_result = MetricsEngine.c3_comment_quality(substantive_count, total_comments_count)
        else:
            # Default to Good baseline if no individual comments stored yet
            c3_result = {"substantive_count": 0, "total_comments": 0, "ratio": 50.0, "score": 70, "grade": "Good", "weight": 0.20}

        # --- 4. C4 Posting Consistency (20% weight) ---
        thirty_days_ago = timezone.now() - timedelta(days=30)
        recent_benchmarks = OrganicBenchmark.objects.filter(
            influencer=influencer, 
            post_created_at__gte=thirty_days_ago
        ).count()
        recent_tracked = TrackedPost.objects.filter(
            campaign_inf__influencer=influencer, 
            published_at__gte=thirty_days_ago
        ).count()
        
        # Take the maximum volume across organic vs tracked samples in last 30d
        total_recent_posts = max(recent_benchmarks, recent_tracked)
        
        # If no dates recorded on posts, estimate from benchmark volume if present
        if total_recent_posts == 0 and OrganicBenchmark.objects.filter(influencer=influencer).exists():
            total_recent_posts = min(10, OrganicBenchmark.objects.filter(influencer=influencer).count())

        c4_result = MetricsEngine.c4_posting_consistency(total_recent_posts)

        # --- 5. Calculate Final Score & Save History ---
        final_result = MetricsEngine.calculate_senti_score(
            c1_result["score"], c2_result["score"], c3_result["score"], c4_result["score"]
        )
        senti_score = final_result["senti_score"]
        senti_label = final_result["senti_label"]

        components_payload = {
            "c1_net_sentiment": c1_result,
            "c2_resonance_efficiency": c2_result,
            "c3_comment_quality": c3_result,
            "c4_posting_consistency": c4_result,
            "guidance": final_result["activation_guidance"],
            "display_label": final_result["display_label"]
        }

        # Record in SentiScoreHistory
        SentiScoreHistory.objects.create(
            influencer=influencer,
            score=senti_score,
            senti_label=senti_label,
            components=components_payload
        )

        # Also log to legacy CentiScoreHistory for backwards compat during migration
        CentiScoreHistory.objects.create(
            influencer=influencer,
            score=senti_score,
            components=components_payload
        )

        # Update Influencer model
        influencer.senti_score = senti_score
        influencer.senti_label = senti_label
        influencer.centi_score = senti_score  # Mirror to legacy field
        
        if senti_score >= 70:
            influencer.sentiment_rating = 'POSITIVE'
        elif senti_score >= 50:
            influencer.sentiment_rating = 'NEUTRAL'
        else:
            influencer.sentiment_rating = 'NEGATIVE'

        influencer.save()

        logger.info(f"Calculated Senti Score for {influencer.display_name}: {senti_score} ({senti_label})")
        return senti_score


class CentiScoreCalculator:
    """
    Legacy backwards compatibility wrapper. Redirects all score calculation 
    to the new SentiScoreCalculator.
    """
    @classmethod
    def calculate_centi_score(cls, influencer_id: int) -> int:
        return SentiScoreCalculator.calculate_senti_score(influencer_id)
