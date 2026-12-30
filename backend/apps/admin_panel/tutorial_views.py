import re
from urllib.parse import parse_qs, urlparse

from rest_framework import generics, permissions, serializers, viewsets

from apps.admin_panel.models import AdminAuditLog, TutorialVideo
from apps.admin_panel.permissions import RequireSupportOrAbove

YOUTUBE_ID_RE = re.compile(r'^[A-Za-z0-9_-]{11}$')


def extract_youtube_id(raw_url: str) -> str | None:
    """Extract and validate an 11-character YouTube video ID from common URL formats."""
    value = (raw_url or '').strip()
    if not value:
        return None
    if YOUTUBE_ID_RE.match(value):
        return value

    parsed = urlparse(value)
    if parsed.scheme not in ('http', 'https'):
        return None

    host = (parsed.netloc or '').lower()
    if host.startswith('www.'):
        host = host[4:]

    if host == 'youtu.be':
        candidate = parsed.path.lstrip('/').split('/')[0]
        return candidate if YOUTUBE_ID_RE.match(candidate) else None

    if host in ('youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com'):
        if parsed.path == '/watch':
            candidate = (parse_qs(parsed.query).get('v') or [''])[0]
            return candidate if YOUTUBE_ID_RE.match(candidate) else None
        for prefix in ('/embed/', '/shorts/', '/live/', '/v/'):
            if parsed.path.startswith(prefix):
                candidate = parsed.path[len(prefix):].split('/')[0]
                return candidate if YOUTUBE_ID_RE.match(candidate) else None

    return None


class TutorialVideoSerializer(serializers.ModelSerializer):
    youtube_id = serializers.CharField(read_only=True)
    embed_url = serializers.SerializerMethodField()
    thumbnail_url = serializers.SerializerMethodField()

    class Meta:
        model = TutorialVideo
        fields = (
            'id',
            'title',
            'youtube_url',
            'youtube_id',
            'embed_url',
            'thumbnail_url',
            'description',
            'category',
            'display_order',
            'is_published',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'youtube_id', 'embed_url', 'thumbnail_url', 'created_at', 'updated_at')

    def get_embed_url(self, obj: TutorialVideo) -> str:
        return f'https://www.youtube-nocookie.com/embed/{obj.youtube_id}'

    def get_thumbnail_url(self, obj: TutorialVideo) -> str:
        return f'https://img.youtube.com/vi/{obj.youtube_id}/hqdefault.jpg'

    def validate_youtube_url(self, value: str) -> str:
        yt_id = extract_youtube_id(value)
        if not yt_id:
            raise serializers.ValidationError(
                'Please enter a valid YouTube link (youtube.com/watch?v=..., youtu.be/..., or /shorts/...).'
            )
        return value.strip()

    def create(self, validated_data):
        yt_id = extract_youtube_id(validated_data['youtube_url'])
        validated_data['youtube_id'] = yt_id
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if 'youtube_url' in validated_data:
            validated_data['youtube_id'] = extract_youtube_id(validated_data['youtube_url'])
        return super().update(instance, validated_data)


class PublicTutorialListView(generics.ListAPIView):
    """Returns published tutorial videos for authenticated dashboard users."""

    serializer_class = TutorialVideoSerializer
    permission_classes = (permissions.IsAuthenticated,)
    pagination_class = None

    def get_queryset(self):
        return TutorialVideo.objects.filter(is_published=True).order_by('display_order', '-created_at')


class AdminTutorialVideoViewSet(viewsets.ModelViewSet):
    """Admin CRUD for managing YouTube tutorial videos."""

    serializer_class = TutorialVideoSerializer
    permission_classes = (RequireSupportOrAbove,)
    pagination_class = None
    queryset = TutorialVideo.objects.all().order_by('display_order', '-created_at')

    def perform_create(self, serializer):
        instance = serializer.save(created_by=self.request.user)
        AdminAuditLog.log_action(
            admin_user=self.request.user,
            action=AdminAuditLog.Actions.CREATE,
            entity_type='TutorialVideo',
            entity_id=instance.id,
            description=f'Created tutorial video "{instance.title}" ({instance.youtube_id})',
            request=self.request,
        )

    def perform_update(self, serializer):
        instance = serializer.save()
        AdminAuditLog.log_action(
            admin_user=self.request.user,
            action=AdminAuditLog.Actions.UPDATE,
            entity_type='TutorialVideo',
            entity_id=instance.id,
            description=f'Updated tutorial video "{instance.title}"',
            request=self.request,
        )

    def perform_destroy(self, instance):
        vid_id = instance.id
        title = instance.title
        instance.delete()
        AdminAuditLog.log_action(
            admin_user=self.request.user,
            action=AdminAuditLog.Actions.DELETE,
            entity_type='TutorialVideo',
            entity_id=vid_id,
            description=f'Deleted tutorial video "{title}"',
            request=self.request,
        )
