import logging
from apps.influencers.models import Influencer, PlatformMetrics

logger = logging.getLogger(__name__)


class FakeFollowerDetector:
    @classmethod
    def analyze_authenticity(cls, influencer_id):
        """
        Analyzes the followers of an influencer to calculate an authenticity score.
        Authenticity = 100 - % of suspected fake/bot followers.
        """
        try:
            influencer = Influencer.objects.get(pk=influencer_id)
        except Influencer.DoesNotExist:
            logger.error(f"Influencer {influencer_id} not found for authenticity analysis.")
            return 85

        metrics = PlatformMetrics.objects.filter(influencer=influencer)
        if not metrics.exists():
            return 85

        scores = []
        for metric in metrics:
            followers = metric.followers
            er = metric.engagement_rate  # 0.0 to 100.0
            avg_likes = metric.avg_likes
            avg_comments = metric.avg_comments

            if followers == 0:
                scores.append(85)
                continue

            score = 80 # Base score

            # 1. Engagement Rate Anomalies
            if followers > 10000:
                if er < 0.5:
                    score -= 30
                elif er < 1.0:
                    score -= 15
            
            if er > 15.0:
                score -= 20 # Suspiciously high ER often indicates bot likes/comments
            elif 2.0 <= er <= 10.0:
                score += 10 # Healthy ER

            # 2. Likes to Comments Ratio (LCR)
            if avg_comments > 0:
                lcr = avg_likes / avg_comments
            elif avg_likes > 100:
                lcr = 9999 # Huge red flag: tons of likes but 0 comments
            else:
                lcr = 0
            
            if lcr > 500:
                score -= 30
            elif lcr > 200:
                score -= 15
            elif lcr < 2 and avg_comments > 10:
                score -= 15 # Comment pods/spam
            elif 5 <= lcr <= 100:
                score += 10 # Healthy organic ratio
            
            # Ensure score is within 0-100 bounds
            score = max(0, min(100, score))
            scores.append(score)

        # Average the scores across platforms
        avg_score = int(sum(scores) / len(scores))
        
        # Save to influencer model
        influencer.fake_follower_score = avg_score
        influencer.save()
        
        logger.info(f"Fake follower analysis for {influencer.display_name}: {avg_score}% real")
        return avg_score
