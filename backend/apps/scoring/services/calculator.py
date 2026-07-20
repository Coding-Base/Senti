import logging
from django.utils import timezone
from django.db.models import Sum
from apps.influencers.models import Influencer, PlatformMetrics
from apps.scoring.models import CentiScoreHistory

logger = logging.getLogger(__name__)


class CentiScoreCalculator:
    @classmethod
    def calculate_centi_score(cls, influencer_id):
        """
        Calculates the Centi Score for an influencer based on:
        Centi Score = (A_ER * 0.30) + (S_Q * 0.35) + (F_A * 0.25) + (C_C * 0.10)
        """
        try:
            influencer = Influencer.objects.get(pk=influencer_id)
        except Influencer.DoesNotExist:
            logger.error(f"Influencer {influencer_id} not found for Centi Score calculation.")
            return 0

        # Check if any real metrics have been pulled yet
        metrics_list = PlatformMetrics.objects.filter(influencer=influencer)
        total_followers = sum(m.followers for m in metrics_list)

        if not metrics_list.exists() or total_followers == 0:
            # No real data pull yet, keep score at 0 and rating neutral
            influencer.centi_score = 0
            influencer.sentiment_rating = 'NEUTRAL'
            influencer.save()
            return 0

        # 1. A_ER: Audience Engagement Rate score (0-100)
        # We average engagement rates across all registered platforms
        avg_er = sum(m.engagement_rate for m in metrics_list) / metrics_list.count()
        # Scale relative to a 5.0% baseline (e.g. 5% ER = 100 score, 2.5% ER = 50 score)
        a_er = min(100.0, (avg_er / 5.0) * 100.0)

        # 2. S_Q: Sentiment Quality score (0-100)
        # SQ = (Positive Comments / (Positive + Negative Comments)) * 100
        # Aggregated from tracked posts
        from apps.campaigns.models import TrackedPost
        posts = TrackedPost.objects.filter(campaign_inf__influencer=influencer)
        
        pos_total = posts.aggregate(total=Sum('sentiment_positive'))['total'] or 0
        neg_total = posts.aggregate(total=Sum('sentiment_negative'))['total'] or 0
        
        total_rated = pos_total + neg_total
        if total_rated > 0:
            s_q = (pos_total / total_rated) * 100.0
        else:
            s_q = 75.0  # Default standard sentiment quality

        # 3. F_A: Fake Follower Authenticity score (0-100)
        # Fetched from influencer model or calculated by fake follower service
        f_a = influencer.fake_follower_score if influencer.fake_follower_score > 0 else 85.0

        # 4. C_C: Content Consistency score (0-100)
        # Default baseline consistency
        c_c = 80.0

        # Formula
        final_score = (a_er * 0.30) + (s_q * 0.35) + (f_a * 0.25) + (c_c * 0.10)
        final_score_int = int(round(final_score))
        
        # Keep score in boundaries
        final_score_int = max(0, min(100, final_score_int))

        # Save score to history
        components_json = {
            'audience_engagement_score': round(a_er, 2),
            'sentiment_quality_score': round(s_q, 2),
            'fake_follower_authenticity_score': round(f_a, 2),
            'content_consistency_score': round(c_c, 2)
        }
        
        CentiScoreHistory.objects.create(
            influencer=influencer,
            score=final_score_int,
            components=components_json
        )

        # Update influencer main model
        influencer.centi_score = final_score_int
        
        # Categorize overall sentiment rating based on overall Centi Score:
        # - >= 70 is POSITIVE
        # - 50 to 69 is NEUTRAL (Medium)
        # - < 50 is NEGATIVE
        if final_score_int >= 70:
            influencer.sentiment_rating = 'POSITIVE'
        elif final_score_int >= 50:
            influencer.sentiment_rating = 'NEUTRAL'
        else:
            influencer.sentiment_rating = 'NEGATIVE'
            
        influencer.save()

        logger.info(f"Calculated Centi Score for {influencer.display_name}: {final_score_int}")
        return final_score_int

