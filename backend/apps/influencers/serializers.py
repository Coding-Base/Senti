from rest_framework import serializers
from apps.influencers.models import Influencer, PlatformMetrics, OrganicBenchmark
from apps.integrations.router import IntegrationRouter


class PlatformMetricsSerializer(serializers.ModelSerializer):
    platform_display = serializers.CharField(source='get_platform_display', read_only=True)

    class Meta:
        model = PlatformMetrics
        fields = (
            'id', 'platform', 'platform_display', 'followers', 'engagement_rate', 
            'avg_views', 'avg_likes', 'avg_comments', 'fetched_at'
        )


class OrganicBenchmarkSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrganicBenchmark
        fields = (
            'id', 'platform', 'post_url', 'views', 'likes', 
            'comments_count', 'shares', 'engagement_total', 'fetched_at'
        )


class InfluencerSerializer(serializers.ModelSerializer):
    platform_metrics = PlatformMetricsSerializer(many=True, read_only=True)
    total_followers = serializers.SerializerMethodField()

    class Meta:
        model = Influencer
        fields = (
            'id', 'workspace', 'display_name', 'niche', 'avatar_url',
            'ig_handle', 'tiktok_handle', 'x_handle',
            'centi_score', 'sentiment_rating', 'fake_follower_score',
            'platform_metrics', 'total_followers', 'created_at', 'updated_at'
        )
        read_only_fields = ('workspace', 'centi_score', 'sentiment_rating', 'fake_follower_score')

    def get_total_followers(self, obj):
        return sum(m.followers for m in obj.platform_metrics.all())


class AddInfluencerSerializer(serializers.Serializer):
    workspace_id = serializers.IntegerField()
    url_or_handle = serializers.CharField(max_length=500, required=True)
    display_name = serializers.CharField(max_length=255, required=False, allow_blank=True)
    niche = serializers.CharField(max_length=100, required=False, allow_blank=True)

    def validate(self, data):
        # We try parsing the URL using our IntegrationRouter
        parsed = IntegrationRouter.parse_url(data['url_or_handle'])
        
        # If it's not a URL, assume it might be a handle and let the user specify handles
        # But let's check if it parsed successfully as profile
        if parsed:
            if parsed['type'] != 'profile':
                raise serializers.ValidationError(
                    "Please provide a profile URL (e.g. instagram.com/username) rather than a post URL."
                )
            data['parsed_data'] = parsed
        else:
            # Let's see if they passed a simple username/handle (e.g., "@username" or "username")
            handle = data['url_or_handle'].strip()
            if handle.startswith('@'):
                handle = handle[1:]
            
            # If no parsed data, we fallback to treating it as Instagram handle
            data['parsed_data'] = {
                'platform': 'IG',
                'type': 'profile',
                'id': handle,
                'url': f"https://instagram.com/{handle}"
            }
            
        return data

    def create(self, validated_data):
        parsed = validated_data['parsed_data']
        workspace_id = validated_data['workspace_id']
        display_name = validated_data.get('display_name') or parsed['id']
        niche = validated_data.get('niche', '')

        # Check if influencer already exists in this workspace with this handle
        platform = parsed['platform']
        handle = parsed['id']

        # Determine handles
        ig_handle = handle if platform == 'IG' else None
        tiktok_handle = handle if platform == 'TT' else None
        x_handle = handle if platform == 'X' else None

        # Try to find existing influencer in workspace to avoid duplicates
        query_params = {'workspace_id': workspace_id}
        if ig_handle:
            query_params['ig_handle'] = ig_handle
        elif tiktok_handle:
            query_params['tiktok_handle'] = tiktok_handle
        elif x_handle:
            query_params['x_handle'] = x_handle

        existing = Influencer.objects.filter(**query_params).first()
        if existing:
            return existing

        # Create new Influencer
        influencer = Influencer.objects.create(
            workspace_id=workspace_id,
            display_name=display_name,
            niche=niche,
            ig_handle=ig_handle,
            tiktok_handle=tiktok_handle,
            x_handle=x_handle,
            avatar_url='https://abs.twimg.com/sticky/default_profile_images/default_profile_normal.png' # default
        )

        # Trigger background profile fetch task
        from tasks.fetch_tasks import fetch_influencer_profile_task
        fetch_influencer_profile_task.delay(influencer.id)

        return influencer
