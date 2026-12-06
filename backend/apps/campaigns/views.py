from decimal import Decimal, InvalidOperation
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.pagination import PageNumberPagination
from django.utils import timezone
from django.db import transaction
from django.db.models import Q, Sum
from apps.campaigns.models import Campaign, CampaignInfluencer, TrackedPost
from apps.accounts.permissions import IsWorkspaceAdmin
from apps.campaigns.serializers import (
    CampaignSerializer,
    CampaignCreateSerializer,
    CampaignUpdateSerializer,
    CampaignInfluencerSerializer,
    LinkCaptureSerializer,
    TrackedPostSerializer,
    EDITABLE_CAMPAIGN_STATUSES,
)
from apps.influencers.services.benchmark_engine import BenchmarkEngine
from apps.campaigns.services.proposal_engine import ProposalEngine
from apps.scoring.services.metrics_engine import MetricsEngine


class CampaignPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 100

    def get_paginated_response(self, data):
        return Response({
            'count': self.page.paginator.count,
            'total_pages': self.page.paginator.num_pages,
            'current_page': self.page.number,
            'page_size': self.get_page_size(self.request),
            'results': data
        })


class CampaignViewSet(viewsets.ModelViewSet):
    permission_classes = (permissions.IsAuthenticated, IsWorkspaceAdmin)
    pagination_class = CampaignPagination

    def get_serializer_class(self):
        if self.action == 'create':
            return CampaignCreateSerializer
        if self.action in ['update', 'partial_update']:
            return CampaignUpdateSerializer
        return CampaignSerializer

    @staticmethod
    def _ensure_campaign_editable(campaign):
        if campaign.status not in EDITABLE_CAMPAIGN_STATUSES:
            return Response(
                {'error': f'Campaigns in {campaign.status} status cannot be edited.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return None

    @staticmethod
    def _parse_non_negative_decimal(value, field_name='fee', max_value=Decimal('99999999.99')):
        try:
            parsed = Decimal(str(value if value not in (None, '') else '0.00'))
        except (InvalidOperation, ValueError, TypeError):
            raise ValueError(f'Invalid {field_name} value.')
        if not parsed.is_finite():
            raise ValueError(f'Invalid {field_name} value.')
        if parsed < Decimal('0.00'):
            raise ValueError(f'{field_name.capitalize()} cannot be negative.')
        if parsed > max_value:
            raise ValueError(f'{field_name.capitalize()} exceeds maximum allowed value.')
        return parsed.quantize(Decimal('0.01'))

    @staticmethod
    def _parse_positive_int(value, field_name='id'):
        if isinstance(value, bool):
            raise ValueError(f'Invalid {field_name}.')
        try:
            parsed = int(value)
        except (TypeError, ValueError):
            raise ValueError(f'Invalid {field_name}.')
        if parsed <= 0:
            raise ValueError(f'Invalid {field_name}.')
        return parsed

    @staticmethod
    def _recalculate_campaign_projections(campaign):
        items_data = [
            {'influencer_id': ci.influencer_id, 'fee': ci.fee}
            for ci in campaign.campaign_influencers.all()
        ]
        ProposalEngine.apply_projections_to_campaign(campaign, items_data)

    def get_queryset(self):
        workspace_id = self.request.query_params.get('workspace_id') or self.request.headers.get('X-Workspace-ID')
        search = self.request.query_params.get('search') or self.request.query_params.get('q')
        status_param = self.request.query_params.get('status')
        start_date = self.request.query_params.get('start_date')
        end_date = self.request.query_params.get('end_date')

        # Filter campaigns that belong to workspaces owned or membered by the user
        qs = Campaign.objects.filter(
            Q(workspace__owner=self.request.user) | Q(workspace__memberships__user=self.request.user)
        ).distinct()

        from apps.campaigns.services.lifecycle import complete_expired_campaigns
        complete_expired_campaigns(qs)

        if workspace_id:
            qs = qs.filter(workspace_id=workspace_id)

        if search:
            search_stripped = search.strip()
            qs = qs.filter(
                Q(name__icontains=search_stripped) |
                Q(brand__name__icontains=search_stripped) |
                Q(goal__icontains=search_stripped)
            )

        if status_param and status_param != 'ALL':
            qs = qs.filter(status=status_param)

        if start_date:
            qs = qs.filter(start_date__gte=start_date)

        if end_date:
            qs = qs.filter(end_date__lte=end_date)

        return qs.order_by('-created_at')

    def create(self, request, *args, **kwargs):
        from apps.billing.services.enforcement import (
            require_workspace_credits,
            should_use_personal_credits,
            user_can_access_workspace,
        )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        workspace = serializer.validated_data.get('workspace')
        if workspace is None:
            return Response({"workspace": ["Workspace is required."]}, status=status.HTTP_400_BAD_REQUEST)
        if not user_can_access_workspace(request.user, workspace):
            return Response(
                {"detail": "You do not have admin permission for this workspace."},
                status=status.HTTP_403_FORBIDDEN,
            )

        influencers_data = serializer.validated_data.get('influencers') or []
        target_status = serializer.validated_data.get('status', Campaign.Statuses.PROPOSAL)
        active_posts_count = (
            sum(1 for item in influencers_data if item.get('post_url'))
            if target_status in (Campaign.Statuses.ACTIVE, Campaign.Statuses.APPROVED)
            else 0
        )
        required_credits = max(1, active_posts_count)
        credit_err = require_workspace_credits(
            workspace,
            required_credits,
            action='create campaign',
            acting_user=request.user,
            use_personal_credits=should_use_personal_credits(request),
        )
        if credit_err is not None:
            return credit_err

        campaign = serializer.save()
        
        response_serializer = CampaignSerializer(campaign)
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        campaign_pk = self.get_object().pk
        with transaction.atomic():
            campaign = Campaign.objects.select_for_update().get(pk=campaign_pk)
            stage_err = self._ensure_campaign_editable(campaign)
            if stage_err is not None:
                return stage_err

            serializer = self.get_serializer(campaign, data=request.data, partial=partial)
            serializer.is_valid(raise_exception=True)
            campaign = serializer.save()

        return Response(CampaignSerializer(campaign).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def stop(self, request, pk=None):
        """Stops/Pauses a campaign and revokes active monitoring on its tracked posts."""
        from django.db import transaction
        with transaction.atomic():
            campaign = Campaign.objects.select_for_update().get(pk=self.get_object().pk)
            if campaign.status == Campaign.Statuses.COMPLETED:
                return Response(
                    {'error': 'Ended campaigns cannot be paused.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            campaign.status = Campaign.Statuses.STOPPED
            campaign.save(update_fields=['status'])

            # Pause all associated tracked posts and clear next_poll_at to stop Celery tasks
            posts = TrackedPost.objects.filter(campaign_inf__campaign=campaign)
            posts.update(
                status=TrackedPost.Statuses.PAUSED,
                next_poll_at=None
            )

        return Response({
            'status': campaign.status,
            'message': 'Campaign stopped successfully. Background monitoring paused.',
            'campaign': CampaignSerializer(campaign).data
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def end(self, request, pk=None):
        """Permanently ends a campaign (COMPLETED) and stops all background polling."""
        from apps.campaigns.services.lifecycle import CampaignLifecycleError, end_campaign

        campaign_pk = self.get_object().pk
        try:
            campaign = end_campaign(campaign_pk)
        except CampaignLifecycleError as exc:
            return Response({'error': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            'status': campaign.status,
            'message': 'Campaign ended successfully.',
            'campaign': CampaignSerializer(campaign).data,
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'])
    def estimate_proposal(self, request):
        """Calculates real-time projected KPIs for selected influencers and budgets in the creation wizard."""
        from apps.accounts.models import Workspace
        from apps.billing.services.enforcement import user_can_access_workspace

        workspace_id = (
            request.data.get('workspace_id')
            or request.data.get('workspace')
            or request.query_params.get('workspace_id')
            or request.headers.get('X-Workspace-ID')
        )
        workspace = None
        if workspace_id:
            workspace = Workspace.objects.filter(id=workspace_id).first()
            if workspace is None or not user_can_access_workspace(request.user, workspace):
                return Response(
                    {'detail': 'You do not have permission to access this workspace.'},
                    status=status.HTTP_403_FORBIDDEN,
                )

        influencers_data = request.data.get('influencers', [])
        projections = ProposalEngine.estimate_campaign_kpis(
            influencers_data, workspace=workspace, user=request.user
        )
        return Response(projections, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        """Transitions campaign from Stage 1 (Proposal) to Stage 2 (Execution / Active)."""
        from django.db import transaction
        from apps.billing.services.enforcement import require_workspace_credits, should_use_personal_credits

        campaign = self.get_object()
        pending_posts_count = TrackedPost.objects.filter(
            campaign_inf__campaign=campaign,
            status=TrackedPost.Statuses.PAUSED,
        ).count()
        credit_err = require_workspace_credits(
            campaign.workspace,
            max(1, pending_posts_count),
            action='approve and start campaign',
            acting_user=request.user,
            use_personal_credits=should_use_personal_credits(request),
        )
        if credit_err is not None:
            return credit_err

        with transaction.atomic():
            campaign = self.get_object()
            campaign.status = Campaign.Statuses.ACTIVE
            campaign.proposal_approved_at = timezone.now()
            campaign.save()

            # Switch any pre-captured posts to active monitoring
            now = timezone.now()
            posts = TrackedPost.objects.filter(campaign_inf__campaign=campaign, status=TrackedPost.Statuses.PAUSED)
            post_ids = list(posts.values_list('id', flat=True))
            if post_ids:
                posts.update(status=TrackedPost.Statuses.MONITORING, next_poll_at=now)

        from tasks.fetch_tasks import fetch_tracked_post_metrics_task
        for post_id in post_ids:
            fetch_tracked_post_metrics_task.delay(post_id)

        return Response({
            'status': campaign.status,
            'message': 'Campaign proposal approved! Moved to execution stage.',
            'campaign': CampaignSerializer(campaign).data
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get'])
    def proposal_summary(self, request, pk=None):
        """Returns structured proposal projections and context for UI preview and PDF rendering."""
        campaign = self.get_object()
        payload = ProposalEngine.generate_proposal_report_payload(campaign)
        return Response(payload, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def generate_insights(self, request, pk=None):
        """Triggers the DeepSeek LLM service to generate qualitative insights for this proposal."""
        from apps.billing.models import CreditLedger
        from apps.billing.services import wallet
        from apps.billing.services.enforcement import (
            build_insufficient_credits_response,
            deduct_for_workspace_tracked,
            make_ledger_ref,
            refund_workspace_deduction,
            require_workspace_credits,
            should_use_personal_credits,
        )

        campaign = self.get_object()
        use_personal = should_use_personal_credits(request)
        gate = require_workspace_credits(
            campaign.workspace,
            1,
            action='generate AI proposal insights',
            acting_user=request.user,
            use_personal_credits=use_personal,
        )
        if gate is not None:
            return gate

        ref = make_ledger_ref('ai_insights', campaign.id)
        ok, available, receipt = deduct_for_workspace_tracked(
            workspace=campaign.workspace,
            required_credits=1,
            entry_type=CreditLedger.EntryType.AI_INSIGHTS,
            description=f"Generate AI proposal insights for campaign #{campaign.id}",
            reference=ref,
            acting_user=request.user,
            use_personal_credits=use_personal,
        )
        if not ok:
            return build_insufficient_credits_response(
                required=1,
                available=available,
                action='generate AI proposal insights',
            )

        from apps.sentiment.services.llm_service import LLMService

        try:
            # 1. Generate overall campaign summary insights
            insights = LLMService.generate_proposal_insights(campaign)
            campaign.llm_summary = insights.get('summary', '')
            campaign.llm_public_opinion = insights.get('public_opinion', '')
            campaign.llm_prediction = insights.get('prediction', '')
            campaign.llm_top_positive_comments = insights.get('top_positive_comments', [])
            campaign.llm_top_negative_comments = insights.get('top_negative_comments', [])
            campaign.llm_positive_keywords = insights.get('positive_keywords', [])
            campaign.llm_negative_keywords = insights.get('negative_keywords', [])
            campaign.llm_creators_analysis = insights.get('creators_analysis', [])
            campaign.save()

            # 2. Generate creator-specific insights for each influencer in the lineup
            for ci in campaign.campaign_influencers.all():
                inf_insights = LLMService.generate_influencer_proposal_insights(ci)
                ci.llm_summary = inf_insights.get('summary', '')
                ci.llm_public_opinion = inf_insights.get('public_opinion', '')
                ci.llm_prediction = inf_insights.get('prediction', '')
                ci.llm_top_positive_comments = inf_insights.get('top_positive_comments', [])
                ci.llm_top_negative_comments = inf_insights.get('top_negative_comments', [])
                ci.llm_positive_keywords = inf_insights.get('positive_keywords', [])
                ci.llm_negative_keywords = inf_insights.get('negative_keywords', [])
                ci.save()
        except Exception:
            refund_workspace_deduction(
                receipt,
                description=f"Refund AI proposal insights failure for campaign #{campaign.id}",
                reference=f"refund_{ref}",
            )
            raise

        return Response(CampaignSerializer(campaign).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def update_influencer_insights(self, request, pk=None):
        """Updates LLM insights and qualitative adjustments for a specific CampaignInfluencer in this campaign."""
        campaign = self.get_object()
        stage_err = self._ensure_campaign_editable(campaign)
        if stage_err is not None:
            return stage_err
        campaign_influencer_id = request.data.get('campaign_influencer_id')
        
        try:
            ci = CampaignInfluencer.objects.get(id=campaign_influencer_id, campaign=campaign)
        except CampaignInfluencer.DoesNotExist:
            return Response({"detail": "Campaign influencer not found."}, status=status.HTTP_404_NOT_FOUND)
            
        ci.llm_summary = request.data.get('llm_summary', ci.llm_summary)
        ci.llm_public_opinion = request.data.get('llm_public_opinion', ci.llm_public_opinion)
        ci.llm_prediction = request.data.get('llm_prediction', ci.llm_prediction)
        ci.llm_top_positive_comments = request.data.get('llm_top_positive_comments', ci.llm_top_positive_comments)
        ci.llm_top_negative_comments = request.data.get('llm_top_negative_comments', ci.llm_top_negative_comments)
        ci.llm_positive_keywords = request.data.get('llm_positive_keywords', ci.llm_positive_keywords)
        ci.llm_negative_keywords = request.data.get('llm_negative_keywords', ci.llm_negative_keywords)
        ci.save()
        
        return Response(CampaignSerializer(campaign).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def generate_execution_insights(self, request, pk=None):
        """Triggers the DeepSeek LLM service to generate qualitative execution insights for this campaign."""
        from apps.billing.models import CreditLedger
        from apps.billing.services import wallet
        from apps.billing.services.enforcement import (
            build_insufficient_credits_response,
            deduct_for_workspace_tracked,
            make_ledger_ref,
            refund_workspace_deduction,
            require_workspace_credits,
            should_use_personal_credits,
        )

        campaign = self.get_object()
        use_personal = should_use_personal_credits(request)
        gate = require_workspace_credits(
            campaign.workspace,
            1,
            action='generate AI execution insights',
            acting_user=request.user,
            use_personal_credits=use_personal,
        )
        if gate is not None:
            return gate

        ref = make_ledger_ref('ai_exec_insights', campaign.id)
        ok, available, receipt = deduct_for_workspace_tracked(
            workspace=campaign.workspace,
            required_credits=1,
            entry_type=CreditLedger.EntryType.AI_INSIGHTS,
            description=f"Generate AI execution insights for campaign #{campaign.id}",
            reference=ref,
            acting_user=request.user,
            use_personal_credits=use_personal,
        )
        if not ok:
            return build_insufficient_credits_response(
                required=1,
                available=available,
                action='generate AI execution insights',
            )

        from apps.sentiment.services.llm_service import LLMService

        try:
            # 1. Generate overall campaign execution insights
            insights = LLMService.generate_execution_insights(campaign)
            campaign.execution_llm_summary = insights.get('summary', '')
            campaign.execution_llm_public_opinion = insights.get('public_opinion', '')
            campaign.execution_llm_next_steps = insights.get('next_steps', '')
            campaign.execution_llm_positive_keywords = insights.get('positive_keywords', [])
            campaign.execution_llm_negative_keywords = insights.get('negative_keywords', [])
            campaign.save()

            # 2. Generate creator-specific execution insights
            for ci in campaign.campaign_influencers.all():
                inf_insights = LLMService.generate_influencer_execution_insights(ci)
                ci.execution_llm_summary = inf_insights.get('summary', '')
                ci.execution_llm_public_opinion = inf_insights.get('public_opinion', '')
                ci.execution_llm_next_steps = inf_insights.get('next_steps', '')
                ci.execution_llm_positive_keywords = inf_insights.get('positive_keywords', [])
                ci.execution_llm_negative_keywords = inf_insights.get('negative_keywords', [])
                ci.save()
        except Exception:
            refund_workspace_deduction(
                receipt,
                description=f"Refund AI execution insights failure for campaign #{campaign.id}",
                reference=f"refund_{ref}",
            )
            raise

        return Response(CampaignSerializer(campaign).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def update_influencer_execution_insights(self, request, pk=None):
        """Updates execution insights and qualitative adjustments for a specific CampaignInfluencer in this campaign."""
        campaign = self.get_object()
        stage_err = self._ensure_campaign_editable(campaign)
        if stage_err is not None:
            return stage_err
        campaign_influencer_id = request.data.get('campaign_influencer_id')
        
        try:
            ci = CampaignInfluencer.objects.get(id=campaign_influencer_id, campaign=campaign)
        except CampaignInfluencer.DoesNotExist:
            return Response({"detail": "Campaign influencer not found."}, status=status.HTTP_404_NOT_FOUND)
            
        ci.execution_llm_summary = request.data.get('execution_llm_summary', ci.execution_llm_summary)
        ci.execution_llm_public_opinion = request.data.get('execution_llm_public_opinion', ci.execution_llm_public_opinion)
        ci.execution_llm_next_steps = request.data.get('execution_llm_next_steps', ci.execution_llm_next_steps)
        ci.execution_llm_positive_keywords = request.data.get('execution_llm_positive_keywords', ci.execution_llm_positive_keywords)
        ci.execution_llm_negative_keywords = request.data.get('execution_llm_negative_keywords', ci.execution_llm_negative_keywords)
        ci.save()
        
        return Response(CampaignSerializer(campaign).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def restart(self, request, pk=None):
        """Restarts a campaign, setting posts back to MONITORING and triggering polling."""
        from django.db import transaction
        from apps.billing.services.enforcement import require_workspace_credits, should_use_personal_credits

        campaign = self.get_object()
        if campaign.status == Campaign.Statuses.COMPLETED:
            return Response(
                {'error': 'Ended campaigns cannot be resumed.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if campaign.end_date and campaign.end_date < timezone.localdate():
            return Response(
                {'error': 'Cannot resume a campaign whose end date has already passed.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        restart_posts_count = TrackedPost.objects.filter(campaign_inf__campaign=campaign).count()
        credit_err = require_workspace_credits(
            campaign.workspace,
            max(1, restart_posts_count),
            action='restart campaign monitoring',
            acting_user=request.user,
            use_personal_credits=should_use_personal_credits(request),
        )
        if credit_err is not None:
            return credit_err

        with transaction.atomic():
            campaign = self.get_object()
            campaign.status = Campaign.Statuses.ACTIVE
            campaign.save()

            # Resume tracked posts and schedule immediate polling
            now = timezone.now()
            posts = TrackedPost.objects.filter(campaign_inf__campaign=campaign)
            post_ids = list(posts.values_list('id', flat=True))
            if post_ids:
                posts.update(
                    status=TrackedPost.Statuses.MONITORING,
                    next_poll_at=now
                )

        from tasks.fetch_tasks import fetch_tracked_post_metrics_task
        for post_id in post_ids:
            fetch_tracked_post_metrics_task.delay(post_id)

        return Response({
            'status': campaign.status,
            'message': 'Campaign restarted successfully. Background monitoring resumed.',
            'campaign': CampaignSerializer(campaign).data
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def add_influencer(self, request, pk=None):
        from apps.influencers.models import GlobalInfluencer, Influencer
        from apps.influencers.utils import link_global_influencer_to_workspace

        campaign_pk = self.get_object().pk
        raw_influencer_id = request.data.get('influencer_id')
        raw_global_id = request.data.get('global_influencer_id')

        try:
            fee = self._parse_non_negative_decimal(request.data.get('fee', '0.00'), field_name='fee')
        except ValueError as exc:
            return Response({'error': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        if not raw_influencer_id and not raw_global_id:
            return Response(
                {'error': 'Either influencer_id or global_influencer_id is required'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            influencer_id = self._parse_positive_int(raw_influencer_id, 'influencer_id') if raw_influencer_id else None
            global_influencer_id = self._parse_positive_int(raw_global_id, 'global_influencer_id') if raw_global_id else None
        except ValueError as exc:
            return Response({'error': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            campaign = Campaign.objects.select_for_update().get(pk=campaign_pk)
            stage_err = self._ensure_campaign_editable(campaign)
            if stage_err is not None:
                return stage_err

            if global_influencer_id:
                global_inf = GlobalInfluencer.objects.filter(pk=global_influencer_id).first()
                if not global_inf:
                    return Response({'error': 'Creator not found in global catalog.'}, status=status.HTTP_404_NOT_FOUND)

                existing_local = Influencer.objects.filter(
                    workspace=campaign.workspace,
                    global_influencer=global_inf,
                ).first()
                if existing_local:
                    influencer_id = existing_local.id
                else:
                    from apps.billing.models import CreditLedger
                    from apps.billing.services.enforcement import (
                        build_insufficient_credits_response,
                        check_and_deduct_for_workspace,
                        make_ledger_ref,
                        should_use_personal_credits,
                    )
                    use_personal = should_use_personal_credits(request)
                    ok, available = check_and_deduct_for_workspace(
                        workspace=campaign.workspace,
                        required_credits=1,
                        entry_type=CreditLedger.EntryType.INFLUENCER_PULL,
                        description=f"Link global creator #{global_inf.id} to campaign #{campaign.id}",
                        reference=make_ledger_ref('campaign_add_global', f"{campaign.id}_{global_inf.id}"),
                        acting_user=request.user,
                        use_personal_credits=use_personal,
                    )
                    if not ok:
                        return build_insufficient_credits_response(
                            required=1,
                            available=available,
                            action='add creator to campaign',
                        )
                    linked = link_global_influencer_to_workspace(campaign.workspace, global_inf)
                    influencer_id = linked.id
            elif not Influencer.objects.filter(pk=influencer_id, workspace=campaign.workspace).exists():
                return Response({'error': 'Influencer not found in this workspace.'}, status=status.HTTP_404_NOT_FOUND)

            ci, created = CampaignInfluencer.objects.get_or_create(
                campaign=campaign,
                influencer_id=influencer_id,
                defaults={'fee': fee}
            )
            if not created:
                ci.fee = fee
                ci.save(update_fields=['fee'])

            self._recalculate_campaign_projections(campaign)
            ci.refresh_from_db()

        return Response(CampaignInfluencerSerializer(ci).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['patch'], url_path='update_influencer')
    def update_influencer(self, request, pk=None):
        campaign_pk = self.get_object().pk
        raw_ci_id = request.data.get('campaign_influencer_id')
        raw_inf_id = request.data.get('influencer_id')
        if not raw_ci_id and not raw_inf_id:
            return Response(
                {'error': 'campaign_influencer_id or influencer_id is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if 'fee' not in request.data or request.data.get('fee') in (None, ''):
            return Response({'error': 'fee is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            ci_id = self._parse_positive_int(raw_ci_id, 'campaign_influencer_id') if raw_ci_id else None
            inf_id = self._parse_positive_int(raw_inf_id, 'influencer_id') if raw_inf_id else None
            fee = self._parse_non_negative_decimal(request.data.get('fee'), field_name='fee')
        except ValueError as exc:
            return Response({'error': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            campaign = Campaign.objects.select_for_update().get(pk=campaign_pk)
            stage_err = self._ensure_campaign_editable(campaign)
            if stage_err is not None:
                return stage_err

            qs = CampaignInfluencer.objects.filter(campaign=campaign)
            ci = qs.filter(pk=ci_id).first() if ci_id else qs.filter(influencer_id=inf_id).first()
            if not ci:
                return Response({'error': 'Creator is not assigned to this campaign.'}, status=status.HTTP_404_NOT_FOUND)

            ci.fee = fee
            ci.save(update_fields=['fee'])
            self._recalculate_campaign_projections(campaign)
            ci.refresh_from_db()

        return Response(CampaignInfluencerSerializer(ci).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def remove_influencer(self, request, pk=None):
        campaign_pk = self.get_object().pk
        raw_ci_id = request.data.get('campaign_influencer_id')
        raw_inf_id = request.data.get('influencer_id')

        if not raw_ci_id and not raw_inf_id:
            return Response(
                {'error': 'campaign_influencer_id or influencer_id is required'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            ci_id = self._parse_positive_int(raw_ci_id, 'campaign_influencer_id') if raw_ci_id else None
            inf_id = self._parse_positive_int(raw_inf_id, 'influencer_id') if raw_inf_id else None
        except ValueError as exc:
            return Response({'error': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            campaign = Campaign.objects.select_for_update().get(pk=campaign_pk)
            stage_err = self._ensure_campaign_editable(campaign)
            if stage_err is not None:
                return stage_err

            qs = CampaignInfluencer.objects.filter(campaign=campaign)
            ci = qs.filter(pk=ci_id).first() if ci_id else qs.filter(influencer_id=inf_id).first()
            if not ci:
                return Response(
                    {'error': 'Creator is not assigned to this campaign.'},
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Stop any scheduled background polling before cascading delete
            TrackedPost.objects.filter(campaign_inf=ci).update(
                status=TrackedPost.Statuses.ARCHIVED,
                next_poll_at=None,
            )
            ci.delete()
            self._recalculate_campaign_projections(campaign)

        return Response({'success': True}, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def capture_link(self, request, pk=None):
        from apps.billing.services.enforcement import require_workspace_credits, should_use_personal_credits

        campaign = self.get_object()
        stage_err = self._ensure_campaign_editable(campaign)
        if stage_err is not None:
            return stage_err
        use_personal = should_use_personal_credits(request)
        serializer = LinkCaptureSerializer(
            data=request.data,
            context={'acting_user_id': request.user.id if use_personal else None},
        )
        serializer.is_valid(raise_exception=True)

        ci_id = serializer.validated_data['campaign_influencer_id']
        if not CampaignInfluencer.objects.filter(pk=ci_id, campaign=campaign).exists():
            return Response(
                {'error': 'Campaign influencer does not belong to this campaign.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        credit_err = require_workspace_credits(
            campaign.workspace,
            1,
            action='capture tracked post',
            acting_user=request.user,
            use_personal_credits=use_personal,
        )
        if credit_err is not None:
            return credit_err

        post = serializer.save()

        return Response(TrackedPostSerializer(post).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['get'], url_path='compare-post/(?P<post_id>[^/.]+)')
    def post_comparison(self, request, post_id=None):
        """Compares a specific post metrics against organic benchmarks."""
        post = TrackedPost.objects.filter(
            Q(pk=post_id) & (
                Q(campaign_inf__campaign__workspace__owner=request.user) |
                Q(campaign_inf__campaign__workspace__memberships__user=request.user)
            )
        ).distinct().first()
        if not post:
            return Response({'error': 'Tracked post not found'}, status=status.HTTP_404_NOT_FOUND)

        comparison = BenchmarkEngine.compare_post_to_benchmark(post)
        return Response(comparison, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get'])
    def sentiment_breakdown(self, request, pk=None):
        campaign = self.get_object()
        posts = TrackedPost.objects.filter(campaign_inf__campaign=campaign)
        
        from django.db.models import Sum
        aggregates = posts.aggregate(
            total_positive=Sum('sentiment_positive', default=0),
            total_neutral=Sum('sentiment_neutral', default=0),
            total_negative=Sum('sentiment_negative', default=0),
            total_brand_pos=Sum('brand_sentiment_pos', default=0),
            total_brand_neg=Sum('brand_sentiment_neg', default=0),
        )
        pos = aggregates['total_positive']
        neu = aggregates['total_neutral']
        neg = aggregates['total_negative']
        
        brand_pos = aggregates['total_brand_pos']
        brand_neg = aggregates['total_brand_neg']

        return Response({
            'overall_sentiment': {
                'positive': pos,
                'neutral': neu,
                'negative': neg,
                'total': pos + neu + neg
            },
            'brand_perception': {
                'positive': brand_pos,
                'negative': brand_neg
            }
        })

    @action(detail=True, methods=['get'])
    def recent_comments(self, request, pk=None):
        """Returns recent comments for all posts in this campaign with creator context."""
        campaign = self.get_object()
        from apps.sentiment.models import Comment

        comments = Comment.objects.filter(
            tracked_post__campaign_inf__campaign=campaign
        ).select_related('tracked_post__campaign_inf__influencer').order_by('-created_at')[:50]

        data = []
        for c in comments:
            inf = c.tracked_post.campaign_inf.influencer
            data.append({
                'id': c.id,
                'author_handle': c.author_handle or 'Anonymous',
                'text': c.text,
                'sentiment': c.sentiment,
                'emotion_category': c.emotion_category,
                'brand_mentioned': c.brand_mentioned,
                'brand_sentiment': c.brand_sentiment,
                'created_at': c.created_at.isoformat() if c.created_at else None,
                'post_id': c.tracked_post.id,
                'post_url': c.tracked_post.post_url,
                'platform': c.tracked_post.platform,
                'influencer_name': inf.display_name,
                'influencer_id': inf.id,
                'influencer_avatar': inf.avatar_url,
            })
        return Response(data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get'])
    def influencer_sentiment_comments(self, request, pk=None):
        """Returns top 20 comments per platform (IG, X, TT) for a specific influencer/sentiment in this campaign."""
        try:
            campaign = self.get_object()
            influencer_id = request.query_params.get('influencer_id')
            sentiment_param = request.query_params.get('sentiment', 'POS').upper()
            
            # map sentiment input
            sentiment = 'POS' if 'POS' in sentiment_param or sentiment_param == 'POSITIVE' else 'NEG'
            
            from apps.sentiment.models import Comment
            
            qs = Comment.objects.filter(
                tracked_post__campaign_inf__campaign=campaign,
                sentiment=sentiment
            )
            
            if influencer_id and influencer_id != 'all' and influencer_id != '':
                try:
                    qs = qs.filter(tracked_post__campaign_inf__influencer_id=int(influencer_id))
                except ValueError:
                    pass
                
            qs = qs.select_related('tracked_post__campaign_inf__influencer').order_by('-created_at')
            
            # Group by platform with robust alias support (IG, TT, X)
            platform_map = {
                'IG': ['IG', 'INSTAGRAM', 'Instagram'],
                'TT': ['TT', 'TIKTOK', 'TikTok'],
                'X': ['X', 'TWITTER', 'Twitter']
            }
            result = {'IG': [], 'TT': [], 'X': []}
            
            for p, aliases in platform_map.items():
                p_comments = qs.filter(tracked_post__platform__in=aliases)[:20]
                for c in p_comments:
                    post = getattr(c, 'tracked_post', None)
                    camp_inf = getattr(post, 'campaign_inf', None) if post else None
                    inf = getattr(camp_inf, 'influencer', None) if camp_inf else None
                    result[p].append({
                        'id': c.id,
                        'author_handle': c.author_handle or 'Anonymous',
                        'text': c.text,
                        'sentiment': c.sentiment,
                        'emotion_category': c.emotion_category,
                        'brand_mentioned': c.brand_mentioned,
                        'brand_sentiment': c.brand_sentiment,
                        'created_at': c.created_at.isoformat() if c.created_at else None,
                        'post_id': getattr(post, 'id', None),
                        'post_url': getattr(post, 'post_url', ''),
                        'platform': getattr(post, 'platform', p),
                        'influencer_name': getattr(inf, 'display_name', 'Creator') if inf else 'Creator',
                        'influencer_id': getattr(inf, 'id', None) if inf else None,
                    })
                    
            return Response(result, status=status.HTTP_200_OK)
        except Exception as e:
            logger.error(f"Error in influencer_sentiment_comments: {str(e)}", exc_info=True)
            return Response({'IG': [], 'TT': [], 'X': [], 'error': 'Unable to retrieve comments.'}, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get'])
    def all_comments(self, request, pk=None):
        """Returns paginated campaign comments filterable by sentiment (POS, NEG, NEU, ALL)."""
        campaign = self.get_object()
        from django.db.models import Count, Q
        from apps.sentiment.models import Comment

        sentiment_raw = (request.query_params.get('sentiment') or 'ALL').strip().upper()
        sentiment_alias = {
            'ALL': 'ALL',
            'POS': 'POS',
            'POSITIVE': 'POS',
            'NEG': 'NEG',
            'NEGATIVE': 'NEG',
            'NEU': 'NEU',
            'NEUTRAL': 'NEU',
        }
        sentiment = sentiment_alias.get(sentiment_raw, 'ALL')

        try:
            page = min(100_000, max(1, int(request.query_params.get('page', 1))))
        except (TypeError, ValueError):
            page = 1
        try:
            page_size = min(200, max(1, int(request.query_params.get('page_size', 100))))
        except (TypeError, ValueError):
            page_size = 100

        base_qs = Comment.objects.filter(
            tracked_post__campaign_inf__campaign=campaign
        )
        agg = base_qs.aggregate(
            total_all=Count('id'),
            total_pos=Count('id', filter=Q(sentiment='POS')),
            total_neg=Count('id', filter=Q(sentiment='NEG')),
            total_neu=Count('id', filter=Q(sentiment='NEU')),
        )

        qs = base_qs
        if sentiment != 'ALL':
            qs = qs.filter(sentiment=sentiment)

        total = (
            agg['total_pos'] if sentiment == 'POS'
            else agg['total_neg'] if sentiment == 'NEG'
            else agg['total_neu'] if sentiment == 'NEU'
            else agg['total_all']
        ) or 0

        max_page = max(1, (total + page_size - 1) // page_size)
        if page > max_page:
            comments = []
            offset = total
        else:
            offset = (page - 1) * page_size
            comments = (
                qs.select_related('tracked_post__campaign_inf__influencer')
                .order_by('-created_at', '-id')[offset:offset + page_size]
            )

        results = []
        for c in comments:
            post = getattr(c, 'tracked_post', None)
            camp_inf = getattr(post, 'campaign_inf', None) if post else None
            inf = getattr(camp_inf, 'influencer', None) if camp_inf else None
            results.append({
                'id': c.id,
                'author_handle': c.author_handle or 'Anonymous',
                'text': c.text,
                'sentiment': c.sentiment,
                'emotion_category': c.emotion_category,
                'brand_mentioned': c.brand_mentioned,
                'brand_sentiment': c.brand_sentiment,
                'created_at': c.created_at.isoformat() if c.created_at else None,
                'post_id': getattr(post, 'id', None),
                'post_url': getattr(post, 'post_url', ''),
                'platform': getattr(post, 'platform', ''),
                'influencer_name': getattr(inf, 'display_name', 'Creator') if inf else 'Creator',
                'influencer_id': getattr(inf, 'id', None) if inf else None,
            })

        return Response({
            'counts': {
                'all': agg['total_all'] or 0,
                'pos': agg['total_pos'] or 0,
                'neg': agg['total_neg'] or 0,
                'neu': agg['total_neu'] or 0,
            },
            'sentiment': sentiment,
            'page': page,
            'page_size': page_size,
            'total': total,
            'has_more': (offset + len(results)) < total,
            'results': results,
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get'])
    def analytics(self, request, pk=None):
        """Returns campaign-specific performance, scraper logs, budget, and active schedules."""
        from django.conf import settings
        from django.shortcuts import get_object_or_404
        from apps.influencers.models import FetchJob

        campaign = get_object_or_404(
            self.get_queryset().prefetch_related(
                'campaign_influencers__tracked_posts',
                'campaign_influencers__influencer'
            ),
            pk=pk,
        )
        posts = TrackedPost.objects.filter(campaign_inf__campaign=campaign)
        post_ids = list(posts.values_list('id', flat=True))

        # 1. Budget & Credit Spend for this campaign (last 24 hours, matching sync job logs)
        from datetime import timedelta
        cap = float(getattr(settings, 'DAILY_CREDIT_BUDGET_CAP', 50.00))
        campaign_budget = float(campaign.budget or 0.0)
        cutoff_24h = timezone.now() - timedelta(hours=24)

        # Scraper jobs for posts in this campaign
        jobs = FetchJob.objects.filter(
            entity_type='POST',
            entity_id__in=post_ids
        ).order_by('-created_at')

        jobs_24h = jobs.filter(created_at__gte=cutoff_24h)
        jobs_credits_24h = float(jobs_24h.aggregate(total=Sum('cost_credits'))['total'] or 0.0)
        completed_jobs_24h = jobs_24h.filter(status='DONE').count()

        total_used = jobs_credits_24h if jobs_credits_24h > 0 else float(completed_jobs_24h * 1.0)
        budget_pct = round((total_used / campaign_budget) * 100, 2) if campaign_budget > 0 else 0.0

        # 2. Scraper logs
        recent_jobs = jobs[:50]
        entity_ids = [job.entity_id for job in recent_jobs]
        posts_dict = {p.id: p for p in posts.filter(id__in=entity_ids).select_related('campaign_inf__influencer')}
        
        jobs_list = []
        for job in recent_jobs:
            post = posts_dict.get(job.entity_id)
            entity_name = f"Post: {post.campaign_inf.influencer.display_name}" if post else "Unknown Post"
            cost_c = float(job.cost_credits)
            if cost_c <= 0 and job.status == 'DONE':
                cost_c = 1.0

            jobs_list.append({
                'id': job.id,
                'entity_type': job.entity_type,
                'entity_name': entity_name,
                'provider': job.provider,
                'status': job.status,
                'cost_credits': cost_c,
                'error_message': job.error_message,
                'created_at': job.created_at.isoformat() if job.created_at else None,
                'completed_at': job.completed_at.isoformat() if job.completed_at else None,
            })

        # 3. Active schedules
        schedules_list = []
        for post in posts.filter(status=TrackedPost.Statuses.MONITORING):
            platform = 'Unknown'
            if 'instagram.com' in post.post_url:
                platform = 'Instagram'
            elif 'tiktok.com' in post.post_url:
                platform = 'TikTok'
            elif 'x.com' in post.post_url or 'twitter.com' in post.post_url:
                platform = 'Twitter/X'

            schedules_list.append({
                'id': post.id,
                'creator': post.campaign_inf.influencer.display_name,
                'campaign': campaign.name,
                'platform': platform,
                'post_url': post.post_url,
                'last_fetched_at': post.last_fetched_at.isoformat() if post.last_fetched_at else None,
                'next_poll_at': post.next_poll_at.isoformat() if post.next_poll_at else None,
            })

        # 4. Overall campaign stats
        completed_jobs = jobs.filter(status='DONE').count()
        failed_jobs = jobs.filter(status='FAIL').count()
        monitoring_posts_count = posts.filter(status=TrackedPost.Statuses.MONITORING).count()

        pos = sum(p.sentiment_positive for p in posts)
        neu = sum(p.sentiment_neutral for p in posts)
        neg = sum(p.sentiment_negative for p in posts)
        brand_pos = sum(p.brand_sentiment_pos for p in posts)
        brand_neg = sum(p.brand_sentiment_neg for p in posts)

        # 5. Creator breakdown
        creators_stats = []
        for ci in campaign.campaign_influencers.all():
            ci_posts = ci.tracked_posts.all()
            ci_views = sum(p.views for p in ci_posts)
            ci_likes = sum(p.likes for p in ci_posts)
            ci_comments = sum(p.comments_count for p in ci_posts)
            ci_pos = sum(p.sentiment_positive for p in ci_posts)
            ci_neg = sum(p.sentiment_negative for p in ci_posts)

            creators_stats.append({
                'id': ci.influencer.id,
                'display_name': ci.influencer.display_name,
                'avatar_url': ci.influencer.avatar_url,
                'fee': float(ci.fee),
                'posts_count': ci_posts.count(),
                'total_views': ci_views,
                'total_likes': ci_likes,
                'total_comments': ci_comments,
                'positive_sentiment_count': ci_pos,
                'negative_sentiment_count': ci_neg,
            })

        return Response({
            'campaign_id': campaign.id,
            'campaign_name': campaign.name,
            'campaign_status': campaign.status,
            'budget_cap': campaign_budget,
            'budget_used_24h': total_used,
            'budget_pct': budget_pct,
            'overall_stats': {
                'total_influencers': campaign.campaign_influencers.count(),
                'total_monitoring_posts': monitoring_posts_count,
                'total_completed_jobs': completed_jobs,
                'total_failed_jobs': failed_jobs,
                'total_posts': posts.count(),
                'sentiment': {
                    'positive': pos,
                    'neutral': neu,
                    'negative': neg,
                    'total': pos + neu + neg,
                    'net_sentiment': MetricsEngine.net_sentiment(pos, neg)
                },
                'brand_perception': {
                    'positive': brand_pos,
                    'negative': brand_neg,
                    'net_brand_sentiment': MetricsEngine.net_sentiment(brand_pos, brand_neg)
                },
                'projections': {
                    'estimated_reach': campaign.estimated_reach,
                    'estimated_views': campaign.estimated_views,
                    'estimated_engagement': campaign.estimated_engagement,
                    'estimated_aar': campaign.estimated_aar,
                    'estimated_cr': campaign.estimated_cr,
                    'estimated_re': campaign.estimated_re,
                }
            },
            'jobs_logs': jobs_list,
            'active_schedules': schedules_list,
            'creators_stats': creators_stats
        }, status=status.HTTP_200_OK)

