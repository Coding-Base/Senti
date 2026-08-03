from django.db import models
from apps.accounts.models import User
from apps.campaigns.models import Campaign


class GeneratedReport(models.Model):
    class ReportTypes(models.TextChoices):
        CAMPAIGN_PERFORMANCE = 'CAMPAIGN_PERFORMANCE', 'Campaign Performance'
        INFLUENCER_BENCHMARK = 'INFLUENCER_BENCHMARK', 'Influencer Benchmark'
        SENTIMENT_ANALYSIS = 'SENTIMENT_ANALYSIS', 'Sentiment Analysis'
        CAMPAIGN_PROPOSAL = 'CAMPAIGN_PROPOSAL', 'Campaign Proposal'

    class ReportStatus(models.TextChoices):
        PENDING = 'PENDING', 'Pending'
        PROCESSING = 'PROCESSING', 'Processing'
        COMPLETED = 'COMPLETED', 'Completed'
        FAILED = 'FAILED', 'Failed'

    campaign = models.ForeignKey(
        Campaign,
        on_delete=models.CASCADE,
        related_name='reports',
        blank=True,
        null=True
    )
    report_type = models.CharField(
        max_length=30,
        choices=ReportTypes.choices,
        default=ReportTypes.CAMPAIGN_PERFORMANCE
    )
    status = models.CharField(
        max_length=15,
        choices=ReportStatus.choices,
        default=ReportStatus.PENDING,
    )
    file_path = models.CharField(max_length=1000, blank=True, default='')
    generated_at = models.DateTimeField(auto_now_add=True)
    generated_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        related_name='generated_reports',
        null=True
    )

    def __str__(self):
        return f"{self.report_type} - {self.file_path}"
