from django.db import models
from apps.influencers.models import Influencer


class CentiScoreHistory(models.Model):
    influencer = models.ForeignKey(
        Influencer,
        on_delete=models.CASCADE,
        related_name='centi_score_history'
    )
    score = models.IntegerField()
    components = models.JSONField()  # Break down of inputs: engagement_authenticity, sentiment_quality, fake_follower_rating, content_consistency, audience_relevance, brand_alignment, historical_campaign_performance
    calculated_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-calculated_at']

    def __str__(self):
        return f"{self.influencer.display_name} - {self.score} at {self.calculated_at.date()}"
