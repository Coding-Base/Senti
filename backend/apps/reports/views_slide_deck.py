import logging
from django.db.models import Q
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from apps.accounts.models import WorkspaceMembership
from apps.campaigns.models import Campaign
from apps.reports.models import GeneratedReport, SlideDeck, WorkspaceAsset
from apps.reports.serializers import GeneratedReportSerializer
from apps.reports.services.pdf_generator import PDFReportGenerator
from apps.reports.services.slide_generator import (
    DEFAULT_THEME,
    build_default_slides,
    resolve_deck_with_live_data,
    resolve_default_theme,
)
from apps.reports.services.slide_validation import validate_slides, validate_theme

logger = logging.getLogger(__name__)


def _get_campaign_for_user(request, campaign_id, require_admin: bool = False) -> Campaign:
    try:
        cid = int(campaign_id)
    except (TypeError, ValueError):
        raise ValidationError({'campaign_id': 'Invalid campaign_id.'})

    campaign = (
        Campaign.objects.select_related('workspace', 'brand')
        .filter(Q(workspace__owner=request.user) | Q(workspace__memberships__user=request.user), pk=cid)
        .distinct()
        .first()
    )
    if not campaign:
        raise PermissionDenied('Campaign not found or access denied.')

    if require_admin and campaign.workspace.owner_id != request.user.id:
        is_admin = WorkspaceMembership.objects.filter(
            workspace=campaign.workspace,
            user=request.user,
            role=WorkspaceMembership.Roles.ADMIN,
        ).exists()
        if not is_admin:
            raise PermissionDenied('Only workspace admins or owners can modify slide decks.')

    return campaign


class SlideDeckViewSet(viewsets.ViewSet):
    permission_classes = (permissions.IsAuthenticated,)

    @action(detail=False, methods=['get', 'patch'], url_path='(?P<campaign_id>[^/.]+)')
    def deck_detail(self, request, campaign_id=None):
        if request.method == 'GET':
            campaign = _get_campaign_for_user(request, campaign_id, require_admin=False)
            context = PDFReportGenerator.generate_campaign_report_context(campaign, include_charts=True)

            deck = SlideDeck.objects.filter(campaign=campaign).first()
            default_theme = resolve_default_theme(campaign.workspace)
            if not deck:
                default_logo = WorkspaceAsset.objects.filter(
                    workspace=campaign.workspace,
                    asset_type=WorkspaceAsset.AssetTypes.LOGO,
                ).first()
                slides = build_default_slides(campaign, context, default_logo=default_logo)
                deck_id = None
                updated_at = None
            else:
                slides = deck.slides or []
                deck_id = deck.id
                updated_at = deck.updated_at

            theme = dict(DEFAULT_THEME)
            theme.update(default_theme)
            if deck and isinstance(deck.theme, dict):
                theme.update(deck.theme)

            resolved_slides = resolve_deck_with_live_data(slides, context)
            return Response({
                'id': deck_id,
                'campaign': {
                    'id': campaign.id,
                    'name': campaign.name,
                    'workspace_id': campaign.workspace_id,
                    'brand_name': campaign.brand.name if campaign.brand else None,
                },
                'theme': theme,
                'slides': resolved_slides,
                'charts': context.get('charts') or {},
                'updated_at': updated_at,
            })

        campaign = _get_campaign_for_user(request, campaign_id, require_admin=True)
        deck, _ = SlideDeck.objects.get_or_create(
            campaign=campaign,
            defaults={'theme': resolve_default_theme(campaign.workspace), 'slides': []},
        )
        if 'theme' in request.data:
            deck.theme = validate_theme(request.data['theme'])
        if 'slides' in request.data:
            deck.slides = validate_slides(request.data['slides'], campaign.workspace_id)
        deck.updated_by = request.user
        deck.save()
        return Response({
            'id': deck.id,
            'theme': deck.theme,
            'slides': deck.slides,
            'updated_at': deck.updated_at,
        })

    @action(detail=False, methods=['post'], url_path='(?P<campaign_id>[^/.]+)/reset')
    def reset_deck(self, request, campaign_id=None):
        campaign = _get_campaign_for_user(request, campaign_id, require_admin=True)
        context = PDFReportGenerator.generate_campaign_report_context(campaign, include_charts=True)
        default_logo = WorkspaceAsset.objects.filter(
            workspace=campaign.workspace,
            asset_type=WorkspaceAsset.AssetTypes.LOGO,
        ).first()
        fresh_slides = build_default_slides(campaign, context, default_logo=default_logo)
        slide_id = request.data.get('slide_id')

        deck, _ = SlideDeck.objects.get_or_create(
            campaign=campaign,
            defaults={'theme': resolve_default_theme(campaign.workspace), 'slides': fresh_slides},
        )

        if slide_id:
            target = next((s for s in (deck.slides or []) if s.get('id') == slide_id), None)
            target_key = target.get('key') if target else None
            replacement = next((s for s in fresh_slides if s.get('key') == target_key), None)
            if replacement:
                replacement['id'] = slide_id
                deck.slides = [replacement if s.get('id') == slide_id else s for s in (deck.slides or [])]
        else:
            deck.slides = fresh_slides
            deck.theme = resolve_default_theme(campaign.workspace)

        deck.updated_by = request.user
        deck.save()
        return Response({
            'id': deck.id,
            'theme': deck.theme,
            'slides': deck.slides,
            'charts': context.get('charts') or {},
            'updated_at': deck.updated_at,
        })

    @action(detail=False, methods=['post'], url_path='(?P<campaign_id>[^/.]+)/export')
    def export_pptx(self, request, campaign_id=None):
        campaign = _get_campaign_for_user(request, campaign_id, require_admin=True)
        report = GeneratedReport.objects.create(
            campaign=campaign,
            report_type=GeneratedReport.ReportTypes.CAMPAIGN_SLIDES_PPTX,
            status=GeneratedReport.ReportStatus.PENDING,
            generated_by=request.user,
        )
        from tasks.report_tasks import generate_pdf_report_task
        generate_pdf_report_task.delay(report.id)
        return Response(GeneratedReportSerializer(report).data, status=status.HTTP_202_ACCEPTED)
