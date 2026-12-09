from rest_framework import serializers
from apps.reports.models import GeneratedReport


class GeneratedReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = GeneratedReport
        fields = ('id', 'campaign', 'report_type', 'status', 'file_path', 'generated_at', 'generated_by')
        read_only_fields = ('status', 'file_path', 'generated_by')


import re
from apps.reports.models import ReportDraft, WorkspaceBrandKit, WorkspaceAsset, SlideDeck

HEX_COLOR_RE = re.compile(r'^#[0-9A-Fa-f]{6}$')
ALLOWED_FONT_FAMILIES = ('Inter', 'Poppins', 'Montserrat', 'Roboto', 'Plus Jakarta Sans', 'Arial')

class ReportDraftSerializer(serializers.ModelSerializer):
    class Meta:
        model = ReportDraft
        fields = (
            'id', 'campaign',
            'executive_summary_insight',
            'platform_performance_insight',
            'sentiment_analysis_insight',
            'positive_comments_summary',
            'negative_comments_summary',
            'brand_mentions_insight',
            'brand_positive_qualitative',
            'brand_negative_qualitative',
            'creator_performance_insight',
            'creator_native_vs_campaign_insight',
            'campaign_intelligence_insight',
            'campaign_intelligence_answers',
            'recommendations',
            'updated_at', 'created_at'
        )
        read_only_fields = ('id', 'campaign', 'updated_at', 'created_at')


class WorkspaceBrandKitSerializer(serializers.ModelSerializer):
    class Meta:
        model = WorkspaceBrandKit
        fields = (
            'id', 'workspace', 'name',
            'primary_color', 'secondary_color', 'accent_color',
            'background_color', 'surface_color', 'text_color',
            'font_family', 'is_default', 'created_at', 'updated_at',
        )
        read_only_fields = ('id', 'workspace', 'created_at', 'updated_at')

    def validate(self, attrs):
        for field in ('primary_color', 'secondary_color', 'accent_color', 'background_color', 'surface_color', 'text_color'):
            if field in attrs and not HEX_COLOR_RE.match(str(attrs[field] or '')):
                raise serializers.ValidationError({field: 'Must be a valid 6-digit hex color (e.g. #6366F1).'})
        if 'font_family' in attrs and attrs['font_family'] not in ALLOWED_FONT_FAMILIES:
            raise serializers.ValidationError({'font_family': f"Unsupported font. Allowed: {', '.join(ALLOWED_FONT_FAMILIES)}."})
        return attrs


class WorkspaceAssetSerializer(serializers.ModelSerializer):
    content_url = serializers.SerializerMethodField()

    class Meta:
        model = WorkspaceAsset
        fields = (
            'id', 'workspace', 'asset_type', 'name',
            'file_path', 'content_type', 'file_size',
            'width', 'height', 'uploaded_by', 'created_at', 'content_url',
        )
        read_only_fields = (
            'id', 'workspace', 'file_path', 'content_type',
            'file_size', 'width', 'height', 'uploaded_by', 'created_at', 'content_url',
        )

    def get_content_url(self, obj):
        return f"/api/v1/reports/workspace-store/assets/{obj.id}/content/"


class SlideDeckSerializer(serializers.ModelSerializer):
    class Meta:
        model = SlideDeck
        fields = ('id', 'campaign', 'theme', 'slides', 'updated_by', 'created_at', 'updated_at')
        read_only_fields = ('id', 'campaign', 'updated_by', 'created_at', 'updated_at')

