from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from apps.campaigns.models import Campaign, CampaignInfluencer, TrackedPost
from apps.influencers.serializers import InfluencerSerializer
from apps.integrations.router import IntegrationRouter


ALLOWED_CAMPAIGN_CURRENCIES = {'NGN', 'USD', 'GBP', 'EUR', 'ZAR'}
EDITABLE_CAMPAIGN_STATUSES = {
    Campaign.Statuses.PROPOSAL,
    Campaign.Statuses.DRAFT,
    Campaign.Statuses.APPROVED,
    Campaign.Statuses.ACTIVE,
    Campaign.Statuses.STOPPED,
}


class TrackedPostSerializer(serializers.ModelSerializer):
    published_at = serializers.SerializerMethodField()

    class Meta:
        model = TrackedPost
        fields = (
            'id', 'campaign_inf', 'platform', 'post_url', 
            'views', 'likes', 'comments_count', 'shares', 'saves', 'retweets', 'watch_time_avg',
            'sentiment_positive', 'sentiment_neutral', 'sentiment_negative',
            'brand_sentiment_pos', 'brand_sentiment_neg', 'status', 'polling_tier',
            'next_poll_at', 'published_at', 'created_at', 'last_fetched_at',
            'last_successful_fetch_at', 'consecutive_fetch_failures',
        )
        read_only_fields = (
            'platform', 'status', 'polling_tier', 'next_poll_at', 'published_at', 'last_fetched_at',
            'last_successful_fetch_at', 'consecutive_fetch_failures',
        )

    def get_published_at(self, obj):
        if obj.published_at:
            return obj.published_at.isoformat()
        raw = obj.raw_api_response
        if not isinstance(raw, dict):
            return None
        from tasks.fetch_tasks import extract_published_at_from_raw
        dt = extract_published_at_from_raw(raw, obj.platform)
        return dt.isoformat() if dt else None


class CampaignInfluencerSerializer(serializers.ModelSerializer):
    influencer = InfluencerSerializer(read_only=True)
    influencer_id = serializers.IntegerField(write_only=True)
    tracked_posts = TrackedPostSerializer(many=True, read_only=True)

    class Meta:
        model = CampaignInfluencer
        fields = (
            'id', 'campaign', 'influencer', 'influencer_id', 'fee', 'assigned_at', 
            'estimated_engagement', 'estimated_reach', 'estimated_views',
            'estimated_aar', 'estimated_cr', 'estimated_re', 'tracked_posts',
            'llm_summary', 'llm_public_opinion', 'llm_prediction',
            'llm_top_positive_comments', 'llm_top_negative_comments',
            'llm_positive_keywords', 'llm_negative_keywords',
            'execution_llm_summary', 'execution_llm_public_opinion', 'execution_llm_next_steps',
            'execution_llm_positive_keywords', 'execution_llm_negative_keywords'
        )
        read_only_fields = ('campaign', 'assigned_at')


class CampaignSerializer(serializers.ModelSerializer):
    campaign_influencers = CampaignInfluencerSerializer(many=True, read_only=True)
    brand_name = serializers.CharField(source='brand.name', read_only=True)
    estimated_cpe = serializers.SerializerMethodField()
    estimated_cpm = serializers.SerializerMethodField()

    class Meta:
        model = Campaign
        fields = (
            'id', 'workspace', 'name', 'brand', 'brand_name', 'budget', 'currency',
            'start_date', 'end_date', 'goal', 'roi_estimate', 'status', 
            'estimated_engagement', 'estimated_reach', 'estimated_views',
            'estimated_aar', 'estimated_cr', 'estimated_re',
            'estimated_cpe', 'estimated_cpm', 'proposal_approved_at',
            'llm_summary', 'llm_public_opinion', 'llm_prediction',
            'llm_top_positive_comments', 'llm_top_negative_comments',
            'llm_positive_keywords', 'llm_negative_keywords', 'llm_creators_analysis',
            'execution_llm_summary', 'execution_llm_public_opinion', 'execution_llm_next_steps',
            'execution_llm_positive_keywords', 'execution_llm_negative_keywords',
            'campaign_influencers', 'created_at'
        )

    def _effective_spend(self, obj):
        total_fees = sum((ci.fee or Decimal('0.00')) for ci in obj.campaign_influencers.all())
        if total_fees > 0:
            return float(total_fees)
        return float(obj.budget or 0)

    def get_estimated_cpe(self, obj):
        if not obj.estimated_engagement or obj.estimated_engagement <= 0:
            return 0.0
        return round(self._effective_spend(obj) / obj.estimated_engagement, 4)

    def get_estimated_cpm(self, obj):
        if not obj.estimated_views or obj.estimated_views <= 0:
            return 0.0
        return round((self._effective_spend(obj) / obj.estimated_views) * 1000.0, 2)


class CampaignUpdateSerializer(serializers.ModelSerializer):
    """Serializer for editing campaign details & insights in Proposal and Execution stages.

    Explicitly excludes ``workspace`` and ``status`` so callers cannot move campaigns
    across tenants or bypass lifecycle/credit-enforcement actions.
    """
    start_date = serializers.DateField(required=False, allow_null=True)
    end_date = serializers.DateField(required=False, allow_null=True)
    goal = serializers.CharField(required=False, allow_blank=True, allow_null=True, max_length=2000)

    class Meta:
        model = Campaign
        fields = (
            'name', 'brand', 'budget', 'currency',
            'start_date', 'end_date', 'goal', 'roi_estimate',
            'llm_summary', 'llm_public_opinion', 'llm_prediction',
            'llm_top_positive_comments', 'llm_top_negative_comments',
            'llm_positive_keywords', 'llm_negative_keywords', 'llm_creators_analysis',
            'execution_llm_summary', 'execution_llm_public_opinion', 'execution_llm_next_steps',
            'execution_llm_positive_keywords', 'execution_llm_negative_keywords',
        )

    def validate_name(self, value):
        cleaned = (value or '').strip()
        if not cleaned:
            raise serializers.ValidationError('Campaign name cannot be empty.')
        return cleaned

    def validate_budget(self, value):
        if value is None:
            return value
        if value < Decimal('0.00'):
            raise serializers.ValidationError('Budget cannot be negative.')
        return value

    def validate_roi_estimate(self, value):
        if value is None:
            return value
        if value < Decimal('0.00'):
            raise serializers.ValidationError('ROI estimate cannot be negative.')
        return value

    def validate_currency(self, value):
        if value not in ALLOWED_CAMPAIGN_CURRENCIES:
            raise serializers.ValidationError(
                f"Unsupported currency '{value}'. Allowed: {', '.join(sorted(ALLOWED_CAMPAIGN_CURRENCIES))}."
            )
        return value

    def validate_brand(self, value):
        if value is not None and self.instance is not None:
            if value.workspace_id != self.instance.workspace_id:
                raise serializers.ValidationError('Selected brand does not belong to this workspace.')
        return value

    def validate(self, data):
        if 'start_date' in data or 'end_date' in data:
            start_date = data.get('start_date', self.instance.start_date if self.instance else None)
            end_date = data.get('end_date', self.instance.end_date if self.instance else None)
            if start_date and end_date and end_date < start_date:
                raise serializers.ValidationError({'end_date': 'End date cannot be earlier than start date.'})
        return data


class CampaignCreateSerializer(serializers.ModelSerializer):
    influencers = serializers.ListField(
        child=serializers.DictField(),
        write_only=True,
        required=False
    )
    start_date = serializers.DateField(required=False, allow_null=True)
    end_date = serializers.DateField(required=False, allow_null=True)
    goal = serializers.CharField(required=False, allow_blank=True, allow_null=True, max_length=2000)

    class Meta:
        model = Campaign
        fields = (
            'id', 'workspace', 'name', 'brand', 'budget', 'currency',
            'start_date', 'end_date', 'goal', 'status', 'influencers',
            'llm_summary', 'llm_public_opinion', 'llm_prediction',
            'llm_top_positive_comments', 'llm_top_negative_comments'
        )

    def validate(self, data):
        workspace = data.get('workspace')
        brand = data.get('brand')
        if workspace and brand and brand.workspace_id != workspace.id:
            raise serializers.ValidationError({'brand': 'Selected brand does not belong to this workspace.'})

        influencers = data.get('influencers', [])
        if workspace and influencers:
            from apps.influencers.models import GlobalInfluencer, Influencer
            inf_ids = [item.get('influencer_id') for item in influencers if item.get('influencer_id')]
            global_ids = [item.get('global_influencer_id') for item in influencers if item.get('global_influencer_id')]

            for item in influencers:
                if not item.get('influencer_id') and not item.get('global_influencer_id'):
                    raise serializers.ValidationError({
                        'influencers': 'Each creator entry must specify either influencer_id or global_influencer_id.'
                    })

            if inf_ids:
                valid_count = Influencer.objects.filter(id__in=inf_ids, workspace=workspace).distinct().count()
                if valid_count != len(set(inf_ids)):
                    raise serializers.ValidationError({'influencers': 'One or more influencers do not belong to this workspace.'})

            if global_ids:
                valid_global = GlobalInfluencer.objects.filter(id__in=global_ids).distinct().count()
                if valid_global != len(set(global_ids)):
                    raise serializers.ValidationError({'influencers': 'One or more global creators were not found in the catalog.'})

        for item in influencers:
            fee_raw = item.get('fee', 0.00)
            try:
                fee_val = Decimal(str(fee_raw if fee_raw not in (None, '') else '0.00'))
            except Exception:
                raise serializers.ValidationError({'influencers': 'Invalid influencer fee value.'})
            if not fee_val.is_finite() or fee_val < Decimal('0.00'):
                raise serializers.ValidationError({'influencers': 'Influencer fee cannot be negative.'})

            post_url = item.get('post_url')
            if post_url:
                parsed = IntegrationRouter.parse_url(post_url)
                if not parsed or parsed['type'] != 'post':
                    raise serializers.ValidationError(
                        f"Invalid post URL: {post_url}. Must be a direct Instagram/TikTok/X post link."
                    )
        return data

    def create(self, validated_data):
        from django.db import transaction
        from apps.influencers.models import GlobalInfluencer
        from apps.influencers.utils import link_global_influencer_to_workspace

        influencers_data = validated_data.pop('influencers', [])
        if 'status' not in validated_data:
            validated_data['status'] = Campaign.Statuses.PROPOSAL

        resolved_items = []
        with transaction.atomic():
            from apps.billing.models import CreditLedger
            from apps.billing.services.enforcement import (
                InsufficientCreditsAPIException,
                check_and_deduct_for_workspace,
                make_ledger_ref,
                should_use_personal_credits,
            )
            from apps.influencers.models import Influencer

            campaign = Campaign.objects.create(**validated_data)

            request = self.context.get('request')
            acting_user = getattr(request, 'user', None) if request else None
            use_personal = should_use_personal_credits(request) if request else False

            global_ids_to_link = [
                item['global_influencer_id']
                for item in influencers_data
                if not item.get('influencer_id') and item.get('global_influencer_id')
            ]
            if global_ids_to_link:
                already_linked = set(
                    Influencer.objects.filter(
                        workspace=campaign.workspace,
                        global_influencer_id__in=global_ids_to_link,
                    ).values_list('global_influencer_id', flat=True)
                )
                unlinked_unique_count = len(set(global_ids_to_link) - already_linked)
                if unlinked_unique_count > 0:
                    ok, available = check_and_deduct_for_workspace(
                        workspace=campaign.workspace,
                        required_credits=unlinked_unique_count,
                        entry_type=CreditLedger.EntryType.INFLUENCER_PULL,
                        description=f"Link {unlinked_unique_count} global creator(s) on campaign #{campaign.id} creation",
                        reference=make_ledger_ref('camp_link_inf', campaign.id),
                        acting_user=acting_user,
                        use_personal_credits=use_personal,
                    )
                    if not ok:
                        raise InsufficientCreditsAPIException(
                            required=unlinked_unique_count,
                            available=available,
                            action='link global creators to campaign',
                        )

            # Link assigned influencers (auto-linking global catalog selections into workspace)
            for item in influencers_data:
                inf_id = item.get('influencer_id')
                if not inf_id and item.get('global_influencer_id'):
                    gi = GlobalInfluencer.objects.get(pk=item['global_influencer_id'])
                    linked_inf = link_global_influencer_to_workspace(campaign.workspace, gi)
                    inf_id = linked_inf.id

                ci = CampaignInfluencer.objects.create(
                    campaign=campaign,
                    influencer_id=inf_id,
                    fee=item.get('fee', 0.00)
                )
                resolved_items.append({**item, 'influencer_id': inf_id})

                # If post_url is provided, create TrackedPost immediately
                post_url = item.get('post_url')
                if post_url:
                    parsed = IntegrationRouter.parse_url(post_url)
                    if parsed and parsed['type'] == 'post':
                        post_status = 'MONITORING' if campaign.status in ['ACTIVE', 'APPROVED'] else 'PAUSED'
                        post = TrackedPost.objects.create(
                            campaign_inf=ci,
                            platform=parsed['platform'],
                            post_url=post_url,
                            status=post_status,
                            next_poll_at=timezone.now() if post_status == 'MONITORING' else None,
                            consecutive_fetch_failures=0
                        )
                        if post_status == 'MONITORING':
                            from tasks.fetch_tasks import fetch_tracked_post_metrics_task
                            transaction.on_commit(lambda pid=post.id: fetch_tracked_post_metrics_task.delay(pid))

            # Compute and attach Stage 1 proposal KPI projections
            if resolved_items:
                from apps.campaigns.services.proposal_engine import ProposalEngine
                ProposalEngine.apply_projections_to_campaign(campaign, resolved_items)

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

        # Create the TrackedPost with next_poll_at set so a transient initial fetch failure
        # is automatically retried by poll_active_posts_scheduled rather than orphaned.
        post = TrackedPost.objects.create(
            campaign_inf_id=campaign_inf_id,
            platform=parsed['platform'],
            post_url=post_url,
            status='MONITORING',
            next_poll_at=timezone.now(),
            consecutive_fetch_failures=0
        )

        # Trigger Celery background task after DB commit to pull metrics & comments
        from tasks.fetch_tasks import fetch_tracked_post_metrics_task
        acting_user_id = self.context.get('acting_user_id')
        transaction.on_commit(
            lambda pid=post.id, uid=acting_user_id: fetch_tracked_post_metrics_task.delay(pid, acting_user_id=uid)
        )

        return post
