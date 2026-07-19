from rest_framework import serializers
from apps.reports.models import GeneratedReport


class GeneratedReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = GeneratedReport
        fields = ('id', 'campaign', 'report_type', 'status', 'file_path', 'generated_at', 'generated_by')
        read_only_fields = ('status', 'file_path', 'generated_by')
