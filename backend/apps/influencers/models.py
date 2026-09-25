from django.db import models
from apps.accounts.models import Workspace


class Influencer(models.Model):
    workspace = models.ForeignKey(
        Workspace,
        on_delete=models.CASCADE,
        related_name='influencers'
    )
    display_name = models.CharField(max_length=255)
    niche = models.CharField(max_length=100, blank=True, null=True)
    avatar_url = models.URLField(max_length=1000, blank=True, null=True)
    ig_handle = models.CharField(max_length=100, blank=True, null=True)
    tiktok_handle = models.CharField(max_length=100, blank=True, null=True)
    x_handle = models.CharField(max_length=100, blank=True, null=True)
    
    # Aggregated metrics
    centi_score = models.IntegerField(default=0)  # Deprecated alias
    senti_score = models.IntegerField(default=0)
    sentiment_rating = models.CharField(max_length=20, default='NEUTRAL')  # Deprecated alias
    senti_label = models.CharField(max_length=30, default='AVERAGE') # ELITE, STRONG, AVERAGE, BELOW_AVG, POOR
    fake_follower_score = models.IntegerField(default=0)
    consistency_score = models.IntegerField(default=0)
    reach_score = models.IntegerField(default=0)
    authenticity_confidence = models.CharField(max_length=10, default='LOW')
    authenticity_risk_flags = models.JSONField(default=list, blank=True)
    

    # Sync tracking fields
    next_poll_at = models.DateTimeField(blank=True, null=True)
    last_fetch_attempt_at = models.DateTimeField(blank=True, null=True)
    last_successful_fetch_at = models.DateTimeField(blank=True, null=True)
    last_fetch_error = models.TextField(blank=True, null=True)
    consecutive_fetch_failures = models.IntegerField(default=0)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.display_name


class PlatformMetrics(models.Model):
    class Platforms(models.TextChoices):
        INSTAGRAM = 'IG', 'Instagram'
        TIKTOK = 'TT', 'TikTok'
        X = 'X', 'Twitter/X'

    influencer = models.ForeignKey(
        Influencer,
        on_delete=models.CASCADE,
        related_name='platform_metrics'
    )
    platform = models.CharField(max_length=2, choices=Platforms.choices)
    followers = models.IntegerField(default=0)
    engagement_rate = models.FloatField(default=0.0)
    avg_views = models.IntegerField(default=0)
    avg_likes = models.IntegerField(default=0)
    avg_comments = models.IntegerField(default=0)
    avg_shares = models.IntegerField(default=0)
    avg_saves = models.IntegerField(default=0)
    avg_reposts = models.IntegerField(default=0)
    aar = models.FloatField(default=0.0)  # Audience Activity Rate
    cr = models.FloatField(default=0.0)   # Content Resonance
    resonance_efficiency = models.FloatField(default=0.0)
    raw_api_response = models.JSONField(blank=True, null=True)
    fetched_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('influencer', 'platform')

    def __str__(self):
        return f"{self.influencer.display_name} - {self.platform} Metrics"


class OrganicBenchmark(models.Model):
    class Platforms(models.TextChoices):
        INSTAGRAM = 'IG', 'Instagram'
        TIKTOK = 'TT', 'TikTok'
        X = 'X', 'Twitter/X'

    influencer = models.ForeignKey(
        Influencer,
        on_delete=models.CASCADE,
        related_name='organic_benchmarks'
    )
    platform = models.CharField(max_length=2, choices=Platforms.choices)
    post_url = models.URLField(max_length=1000)
    views = models.IntegerField(default=0)
    likes = models.IntegerField(default=0)
    comments_count = models.IntegerField(default=0)
    shares = models.IntegerField(default=0)
    saves = models.IntegerField(default=0)
    reposts = models.IntegerField(default=0)
    engagement_total = models.FloatField(default=0.0)
    sentiment_positive = models.IntegerField(default=0)
    sentiment_neutral = models.IntegerField(default=0)
    sentiment_negative = models.IntegerField(default=0)
    post_text = models.TextField(blank=True, null=True)
    post_created_at = models.DateTimeField(blank=True, null=True)
    fetched_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.influencer.display_name} - {self.platform} Organic post benchmark"


class FetchJob(models.Model):
    class Providers(models.TextChoices):
        APIFY = 'APIFY', 'Apify'
        SOCIALDATA = 'SOCIALDATA', 'SocialData'

    class Statuses(models.TextChoices):
        PENDING = 'PENDING', 'Pending'
        RUNNING = 'RUNNING', 'Running'
        DONE = 'DONE', 'Done'
        FAIL = 'FAIL', 'Failed'

    entity_type = models.CharField(max_length=50)  # e.g., 'INFLUENCER', 'POST'
    entity_id = models.IntegerField()  # PK of the target entity
    provider = models.CharField(max_length=15, choices=Providers.choices)
    status = models.CharField(
        max_length=15,
        choices=Statuses.choices,
        default=Statuses.PENDING
    )
    cost_credits = models.DecimalField(max_digits=8, decimal_places=4, default=0.0000)
    raw_response = models.JSONField(blank=True, null=True)
    error_message = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(blank=True, null=True)

    def __str__(self):
        return f"{self.provider} Job ({self.entity_type} {self.entity_id}) - {self.status}"

    @classmethod
    def is_daily_cap_exceeded(cls, estimate_cost=0.0):
        from django.conf import settings
        from django.db.models import Sum
        from datetime import timedelta
        from django.utils import timezone
        
        cap = float(getattr(settings, 'DAILY_CREDIT_BUDGET_CAP', 50.00))
        cutoff = timezone.now() - timedelta(hours=24)
        
        # Calculate sum of all jobs in the last 24 hours
        total_used = cls.objects.filter(
            created_at__gte=cutoff
        ).aggregate(total=Sum('cost_credits'))['total'] or 0.0
        
        return (float(total_used) + float(estimate_cost)) > cap

