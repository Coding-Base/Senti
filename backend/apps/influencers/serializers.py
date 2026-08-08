from rest_framework import serializers
from apps.influencers.models import Influencer, PlatformMetrics, OrganicBenchmark
from apps.integrations.router import IntegrationRouter


class PlatformMetricsSerializer(serializers.ModelSerializer):
    platform_display = serializers.CharField(source='get_platform_display', read_only=True)

    class Meta:
        model = PlatformMetrics
        fields = (
            'id', 'platform', 'platform_display', 'followers', 'engagement_rate', 
            'avg_views', 'avg_likes', 'avg_comments', 'avg_shares', 'avg_saves', 'avg_reposts',
            'aar', 'cr', 'resonance_efficiency', 'raw_api_response', 'fetched_at'
        )



class OrganicBenchmarkSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrganicBenchmark
        fields = (
            'id', 'platform', 'post_url', 'views', 'likes', 
            'comments_count', 'shares', 'engagement_total', 'post_text', 'post_created_at', 'fetched_at'
        )


class InfluencerSerializer(serializers.ModelSerializer):
    platform_metrics = PlatformMetricsSerializer(many=True, read_only=True)
    total_followers = serializers.SerializerMethodField()
    avatar_url = serializers.SerializerMethodField()
    senti_components = serializers.SerializerMethodField()
    authenticity_breakdown = serializers.SerializerMethodField()

    class Meta:
        model = Influencer
        fields = (
            'id', 'workspace', 'display_name', 'niche', 'avatar_url',
            'ig_handle', 'tiktok_handle', 'x_handle',
            'centi_score', 'sentiment_rating', 'fake_follower_score',
            'authenticity_confidence', 'authenticity_risk_flags', 'authenticity_breakdown',
            'consistency_score', 'reach_score',
            'senti_score', 'senti_label', 'senti_components',
            'platform_metrics', 'total_followers', 'created_at', 'updated_at',
            'next_poll_at', 'last_fetch_attempt_at', 'last_successful_fetch_at',
            'last_fetch_error', 'consecutive_fetch_failures'
        )
        read_only_fields = (
            'workspace', 'centi_score', 'sentiment_rating', 'fake_follower_score',
            'authenticity_confidence', 'authenticity_risk_flags', 'authenticity_breakdown',
            'consistency_score', 'reach_score',
            'senti_score', 'senti_label',
            'next_poll_at', 'last_fetch_attempt_at', 'last_successful_fetch_at',
            'last_fetch_error', 'consecutive_fetch_failures'
        )

    def get_total_followers(self, obj):
        return sum(m.followers for m in obj.platform_metrics.all())

    def get_avatar_url(self, obj):
        if not obj.avatar_url or 'default_profile_images/default_profile' in obj.avatar_url:
            return 'https://abs.twimg.com/sticky/default_profile_images/default_profile_normal.png'
        
        request = self.context.get('request')
        if request:
            return request.build_absolute_uri(f'/api/v1/influencers/{obj.id}/avatar/')
        return f'/api/v1/influencers/{obj.id}/avatar/'

    def get_senti_components(self, obj):
        from apps.scoring.models import SentiScoreHistory
        latest = SentiScoreHistory.objects.filter(influencer=obj).first()
        if latest:
            return latest.components
        return None

    def get_authenticity_breakdown(self, obj):
        from apps.scoring.models import AuthenticityScoreHistory
        latest = AuthenticityScoreHistory.objects.filter(influencer=obj).first()
        if latest:
            return {
                'overall_score': latest.overall_score,
                'confidence': latest.confidence,
                'platform_scores': latest.platform_scores,
                'signal_breakdown': latest.signal_breakdown,
                'risk_flags': latest.risk_flags,
                'calculated_at': latest.calculated_at
            }
        return None


class AddInfluencerSerializer(serializers.Serializer):
    workspace_id = serializers.IntegerField()
    display_name = serializers.CharField(max_length=255, required=True)
    niche = serializers.CharField(max_length=100, required=False, allow_blank=True)
    ig_url = serializers.CharField(max_length=500, required=False, allow_blank=True, default='')
    tiktok_url = serializers.CharField(max_length=500, required=False, allow_blank=True, default='')
    x_url = serializers.CharField(max_length=500, required=False, allow_blank=True, default='')

    def _extract_handle(self, url_or_handle):
        """Extract username handle from a URL or raw handle string."""
        if not url_or_handle:
            return None
        val = url_or_handle.strip().rstrip('/')
        if val.startswith('@'):
            return val[1:]
        # If it looks like a URL, extract the last path segment
        if '/' in val:
            # e.g. https://www.instagram.com/username or instagram.com/username
            parts = val.split('/')
            # Filter out empty strings from trailing slashes
            parts = [p for p in parts if p]
            if parts:
                return parts[-1].lstrip('@')
        return val

    def validate(self, data):
        ig = data.get('ig_url', '')
        tt = data.get('tiktok_url', '')
        x = data.get('x_url', '')
        if not ig and not tt and not x:
            raise serializers.ValidationError(
                "Please provide at least one platform profile link (Instagram, TikTok, or X)."
            )
        return data

    def create(self, validated_data):
        workspace_id = validated_data['workspace_id']
        display_name = validated_data.get('display_name', '')
        niche = validated_data.get('niche', '')

        ig_handle = self._extract_handle(validated_data.get('ig_url', ''))
        tiktok_handle = self._extract_handle(validated_data.get('tiktok_url', ''))
        x_handle = self._extract_handle(validated_data.get('x_url', ''))

        # Check for existing influencer in workspace with any matching handle
        from django.db.models import Q
        q = Q(workspace_id=workspace_id)
        handle_q = Q()
        if ig_handle:
            handle_q |= Q(ig_handle=ig_handle)
        if tiktok_handle:
            handle_q |= Q(tiktok_handle=tiktok_handle)
        if x_handle:
            handle_q |= Q(x_handle=x_handle)
        
        if handle_q:
            existing = Influencer.objects.filter(q & handle_q).first()
            if existing:
                return existing

        # Create new Influencer
        influencer = Influencer.objects.create(
            workspace_id=workspace_id,
            display_name=display_name or ig_handle or tiktok_handle or x_handle or 'Unknown',
            niche=niche,
            ig_handle=ig_handle,
            tiktok_handle=tiktok_handle,
            x_handle=x_handle,
            avatar_url='https://abs.twimg.com/sticky/default_profile_images/default_profile_normal.png',
            consecutive_fetch_failures=0
        )

        # Trigger background profile fetch task asynchronously
        from tasks.fetch_tasks import fetch_influencer_profile_task
        fetch_influencer_profile_task.delay(influencer.id)

        return influencer

