import os
from django.conf import settings
from django.http import HttpResponse, Http404
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.reports.models import GeneratedReport
from apps.reports.serializers import GeneratedReportSerializer
from apps.campaigns.models import Campaign
from apps.reports.services.csv_exporter import CSVReportExporter


class GeneratedReportViewSet(viewsets.ModelViewSet):
    serializer_class = GeneratedReportSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self):
        return GeneratedReport.objects.filter(campaign__workspace__owner=self.request.user)

    def create(self, request, *args, **kwargs):
        campaign_id = request.data.get('campaign_id')
        if not campaign_id:
            return Response({'error': 'campaign_id is required'}, status=status.HTTP_400_BAD_REQUEST)

        # Check campaign exists and is owned by user
        try:
            campaign = Campaign.objects.get(pk=campaign_id, workspace__owner=request.user)
        except Campaign.DoesNotExist:
            return Response({'error': 'Campaign not found'}, status=status.HTTP_404_NOT_FOUND)

        # Create a placeholder report record for the frontend to track
        report = GeneratedReport.objects.create(
            campaign=campaign,
            report_type=GeneratedReport.ReportTypes.CAMPAIGN_PERFORMANCE,
            status=GeneratedReport.ReportStatus.PENDING,
            generated_by=request.user,
        )

        # Dispatch the heavy PDF work to a Celery worker
        from tasks.report_tasks import generate_pdf_report_task
        generate_pdf_report_task.delay(campaign.id, user_id=request.user.id)

        return Response(GeneratedReportSerializer(report).data, status=status.HTTP_202_ACCEPTED)

    @action(detail=True, methods=['get'])
    def status(self, request, pk=None):
        """Return the current generation status of a report (for frontend polling)."""
        report = self.get_object()
        return Response({
            'id': report.id,
            'status': report.status,
            'file_path': report.file_path or None,
        })

    @action(detail=True, methods=['get'])
    def download(self, request, pk=None):
        report = self.get_object()
        filepath = os.path.join(settings.MEDIA_ROOT, report.file_path)

        if not os.path.exists(filepath):
            raise Http404("Report file does not exist")

        with open(filepath, 'rb') as f:
            response = HttpResponse(f.read(), content_type='application/pdf')
            # Check if it was HTML fallback
            if filepath.endswith('.html'):
                response['Content-Type'] = 'text/html'
            response['Content-Disposition'] = f'attachment; filename="{os.path.basename(filepath)}"'
            return response

    @action(detail=False, methods=['get'], url_path='export-csv/(?P<campaign_id>[^/.]+)')
    def export_csv(self, request, campaign_id=None):
        try:
            campaign = Campaign.objects.get(pk=campaign_id, workspace__owner=request.user)
        except Campaign.DoesNotExist:
            return Response({'error': 'Campaign not found'}, status=status.HTTP_404_NOT_FOUND)

        csv_data = CSVReportExporter.export_campaign_posts_csv(campaign)
        response = HttpResponse(csv_data, content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="campaign_{campaign.id}_raw_metrics.csv"'
        return response
