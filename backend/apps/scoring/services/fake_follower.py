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

            # Rule 1: High followers with extremely low engagement rate indicates bots
            if followers > 100000 and er < 0.2:
                score = 40
            elif followers > 50000 and er < 0.5:
                score = 55
            elif followers > 10000 and er < 0.8:
                score = 70
            elif er > 4.0:
                score = 95
            elif er > 2.0:
                score = 90
            else:
                score = 85

            scores.append(score)

        # Average the scores across platforms
        avg_score = int(sum(scores) / len(scores))
        
        # Save to influencer model
        influencer.fake_follower_score = avg_score
        influencer.save()
        
        logger.info(f"Fake follower analysis for {influencer.display_name}: {avg_score}% real")
        return avg_score
