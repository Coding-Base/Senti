import logging
from celery import shared_task
from django.contrib.auth import get_user_model
from apps.reports.services.pdf_generator import PDFReportGenerator

logger = logging.getLogger(__name__)
User = get_user_model()


@shared_task(queue='reports')
def generate_pdf_report_task(report_id):
    """Asynchronously generates WeasyPrint PDF reports and updates status."""
    from apps.reports.models import GeneratedReport
    from apps.reports.services.pdf_generator import PDFReportGenerator
    
    logger.info(f"Triggered PDF report generation task for report {report_id}")
    try:
        report = GeneratedReport.objects.get(pk=report_id)
        report.status = GeneratedReport.ReportStatus.PROCESSING
        report.save()
        
        success = PDFReportGenerator.generate_campaign_pdf_report(report)
        if success:
            report.status = GeneratedReport.ReportStatus.COMPLETED
        else:
            report.status = GeneratedReport.ReportStatus.FAILED
        report.save()
        return success
    except Exception as e:
        logger.error(f"Failed generating report {report_id}: {str(e)}")
        GeneratedReport.objects.filter(pk=report_id).update(status=GeneratedReport.ReportStatus.FAILED)
        return False

