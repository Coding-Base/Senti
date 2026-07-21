from rest_framework import serializers
from apps.campaigns.models import Campaign, CampaignInfluencer, TrackedPost
from apps.influencers.serializers import InfluencerSerializer
from apps.integrations.router import IntegrationRouter


class TrackedPostSerializer(serializers.ModelSerializer):
    class Meta:
        model = TrackedPost
        fields = (
            'id', 'campaign_inf', 'platform', 'post_url', 
            'views', 'likes', 'comments_count', 'shares', 'saves', 'retweets', 'watch_time_avg',
            'sentiment_positive', 'sentiment_neutral', 'sentiment_negative',
            'brand_sentiment_pos', 'brand_sentiment_neg', 'status', 'polling_tier',
            'next_poll_at', 'created_at', 'last_fetched_at'
        )
        read_only_fields = ('platform', 'status', 'polling_tier', 'next_poll_at', 'last_fetched_at')


class CampaignInfluencerSerializer(serializers.ModelSerializer):
    influencer = InfluencerSerializer(read_only=True)
    influencer_id = serializers.IntegerField(write_only=True)
    tracked_posts = TrackedPostSerializer(many=True, read_only=True)

    class Meta:
        model = CampaignInfluencer
        fields = ('id', 'campaign', 'influencer', 'influencer_id', 'fee', 'assigned_at', 'tracked_posts')
        read_only_fields = ('campaign', 'assigned_at')


class CampaignSerializer(serializers.ModelSerializer):
    campaign_influencers = CampaignInfluencerSerializer(many=True, read_only=True)
    brand_name = serializers.CharField(source='brand.name', read_only=True)

    class Meta:
        model = Campaign
        fields = (
            'id', 'workspace', 'name', 'brand', 'brand_name', 'budget', 
            'start_date', 'end_date', 'goal', 'roi_estimate', 'status', 
            'campaign_influencers', 'created_at'
        )


class CampaignCreateSerializer(serializers.ModelSerializer):
    influencers = serializers.ListField(
        child=serializers.DictField(),
        write_only=True,
        required=False
    )

    class Meta:
        model = Campaign
        fields = (
            'id', 'workspace', 'name', 'brand', 'budget', 
            'start_date', 'end_date', 'goal', 'status', 'influencers'
        )

    def validate(self, data):
        influencers = data.get('influencers', [])
        for item in influencers:
            post_url = item.get('post_url')
            if post_url:
                parsed = IntegrationRouter.parse_url(post_url)
                if not parsed or parsed['type'] != 'post':
                    raise serializers.ValidationError(
                        f"Invalid post URL: {post_url}. Must be a direct Instagram/TikTok/X post link."
                    )
        return data

    def create(self, validated_data):
        influencers_data = validated_data.pop('influencers', [])
        campaign = Campaign.objects.create(**validated_data)
        
        # Link assigned influencers
        for item in influencers_data:
            ci = CampaignInfluencer.objects.create(
                campaign=campaign,
                influencer_id=item['influencer_id'],
                fee=item.get('fee', 0.00)
            )
            
            # If post_url is provided, create TrackedPost immediately
            post_url = item.get('post_url')
            if post_url:
                parsed = IntegrationRouter.parse_url(post_url)
                if parsed and parsed['type'] == 'post':
                    post = TrackedPost.objects.create(
                        campaign_inf=ci,
                        platform=parsed['platform'],
                        post_url=post_url,
                        status='MONITORING',
                        consecutive_fetch_failures=0
                    )
                    # Trigger Celery background task to pull metrics & comments
                    from tasks.fetch_tasks import fetch_tracked_post_metrics_task
                    fetch_tracked_post_metrics_task.delay(post.id)
            
        return campaign



class LinkCaptureSerializer(serializers.Serializer):
    campaign_influencer_id = serializers.IntegerField()
    post_url = serializers.CharField(max_length=500)

    def validate(self, data):
        parsed = IntegrationRouter.parse_url(data['post_url'])
        if not parsed or parsed['type'] != 'post':
            raise serializers.ValidationError(
                "Invalid post URL. Must be a direct link to an Instagram post/reel, TikTok video, or Tweet/X status."
            )
        data['parsed'] = parsed
        return data

    def create(self, validated_data):
        campaign_inf_id = validated_data['campaign_influencer_id']
        post_url = validated_data['post_url']
        parsed = validated_data['parsed']

        # Create the TrackedPost
        post = TrackedPost.objects.create(
            campaign_inf_id=campaign_inf_id,
            platform=parsed['platform'],
            post_url=post_url,
            status='MONITORING',
            consecutive_fetch_failures=0
        )

        # Trigger Celery background task to pull metrics & comments
        from tasks.fetch_tasks import fetch_tracked_post_metrics_task
        fetch_tracked_post_metrics_task.delay(post.id)

        return post
