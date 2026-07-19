import logging
from celery import shared_task
from django.contrib.auth import get_user_model
from apps.reports.services.pdf_generator import PDFReportGenerator

logger = logging.getLogger(__name__)
User = get_user_model()


@shared_task(queue='reports')
def generate_pdf_report_task(campaign_id, user_id=None):
    """Asynchronously compiles and generates WeasyPrint PDF reports."""
    user = None
    if user_id:
        try:
            user = User.objects.get(pk=user_id)
        except User.DoesNotExist:
            pass

    logger.info(f"Triggered PDF report generation task for campaign {campaign_id}")
    report = PDFReportGenerator.generate_campaign_pdf_report(campaign_id, user)
    return bool(report)
