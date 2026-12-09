import logging
from django.db import transaction
from django.db.models import Q
from django.http import Http404, HttpResponse
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from apps.accounts.models import Workspace, WorkspaceMembership
from apps.core.services.storage import download_bytes
from apps.reports.models import WorkspaceAsset, WorkspaceBrandKit
from apps.reports.serializers import WorkspaceAssetSerializer, WorkspaceBrandKitSerializer
from apps.reports.services.workspace_store import create_workspace_asset, delete_workspace_asset

logger = logging.getLogger(__name__)

VALID_ASSET_CONTENT_TYPES = {'image/png', 'image/jpeg', 'image/webp', 'image/gif'}


def resolve_workspace_for_user(request, require_admin: bool = False) -> Workspace:
    workspace_id = (
        request.query_params.get('workspace_id')
        or request.data.get('workspace_id')
        or request.headers.get('X-Workspace-ID')
    )
    if not workspace_id:
        raise ValidationError({'workspace_id': 'workspace_id or X-Workspace-ID header is required.'})

    try:
        ws_id_int = int(workspace_id)
    except (TypeError, ValueError):
        raise ValidationError({'workspace_id': 'Invalid workspace_id.'})

    workspace = Workspace.objects.filter(
        Q(owner=request.user) | Q(memberships__user=request.user),
        pk=ws_id_int,
    ).distinct().first()

    if not workspace:
        raise PermissionDenied('You do not have access to this workspace.')

    if require_admin and workspace.owner_id != request.user.id:
        is_admin = WorkspaceMembership.objects.filter(
            workspace=workspace,
            user=request.user,
            role=WorkspaceMembership.Roles.ADMIN,
        ).exists()
        if not is_admin:
            raise PermissionDenied('Only workspace admins or owners can modify Workspace Store.')

    return workspace


class WorkspaceStoreViewSet(viewsets.ViewSet):
    """
    Manages Workspace Store assets (max 3 logos, max 20 media) and Brand Kits
    stored in Supabase Storage.
    """
    permission_classes = (permissions.IsAuthenticated,)
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    @action(detail=False, methods=['get'])
    def summary(self, request):
        workspace = resolve_workspace_for_user(request, require_admin=False)
        assets = WorkspaceAsset.objects.filter(workspace=workspace)
        logos = [a for a in assets if a.asset_type == WorkspaceAsset.AssetTypes.LOGO]
        media = [a for a in assets if a.asset_type == WorkspaceAsset.AssetTypes.MEDIA]
        brand_kits = WorkspaceBrandKit.objects.filter(workspace=workspace)

        return Response({
            'workspace_id': workspace.id,
            'logos': WorkspaceAssetSerializer(logos, many=True).data,
            'logo_count': len(logos),
            'max_logos': WorkspaceAsset.MAX_LOGOS_PER_WORKSPACE,
            'media': WorkspaceAssetSerializer(media, many=True).data,
            'media_count': len(media),
            'max_media': WorkspaceAsset.MAX_MEDIA_PER_WORKSPACE,
            'brand_kits': WorkspaceBrandKitSerializer(brand_kits, many=True).data,
        })

    @action(detail=False, methods=['get', 'post'], url_path='assets')
    def assets_list_create(self, request):
        if request.method == 'GET':
            workspace = resolve_workspace_for_user(request, require_admin=False)
            qs = WorkspaceAsset.objects.filter(workspace=workspace)
            asset_type = request.query_params.get('asset_type')
            if isinstance(asset_type, str) and asset_type.upper() in (
                WorkspaceAsset.AssetTypes.LOGO,
                WorkspaceAsset.AssetTypes.MEDIA,
            ):
                qs = qs.filter(asset_type=asset_type.upper())
            return Response(WorkspaceAssetSerializer(qs, many=True).data)

        workspace = resolve_workspace_for_user(request, require_admin=True)
        raw_type = request.data.get('asset_type')
        if raw_type is None:
            asset_type = WorkspaceAsset.AssetTypes.MEDIA
        elif isinstance(raw_type, str):
            asset_type = raw_type.upper()
        else:
            raise ValidationError({'asset_type': 'asset_type must be a string.'})

        raw_name = request.data.get('name', '')
        name = raw_name if isinstance(raw_name, str) else ''
        file_obj = request.FILES.get('file')

        asset = create_workspace_asset(
            workspace=workspace,
            user=request.user,
            asset_type=asset_type,
            name=name,
            file_obj=file_obj,
        )
        return Response(WorkspaceAssetSerializer(asset).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['delete'], url_path='assets/(?P<asset_id>[0-9]+)')
    def asset_delete(self, request, asset_id=None):
        workspace = resolve_workspace_for_user(request, require_admin=True)
        asset = WorkspaceAsset.objects.filter(pk=int(asset_id), workspace=workspace).first()
        if not asset:
            return Response({'error': 'Asset not found.'}, status=status.HTTP_404_NOT_FOUND)
        delete_workspace_asset(asset)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=['get'], url_path='assets/(?P<asset_id>[0-9]+)/content')
    def asset_content(self, request, asset_id=None):
        asset = WorkspaceAsset.objects.filter(
            Q(workspace__owner=request.user) | Q(workspace__memberships__user=request.user),
            pk=int(asset_id),
        ).distinct().first()
        if not asset:
            raise Http404('Asset not found')

        result = download_bytes(asset.file_path, max_bytes=WorkspaceAsset.MAX_FILE_SIZE_BYTES)
        if result is None:
            raise Http404('Asset file not found')

        file_bytes, _ = result
        safe_ct = asset.content_type if asset.content_type in VALID_ASSET_CONTENT_TYPES else 'application/octet-stream'
        response = HttpResponse(file_bytes, content_type=safe_ct)
        response['Cache-Control'] = 'private, max-age=3600'
        response['X-Content-Type-Options'] = 'nosniff'
        response['Content-Disposition'] = 'inline'
        response['Content-Security-Policy'] = "default-src 'none'; sandbox"
        return response

    @action(detail=False, methods=['get', 'post'], url_path='brand-kits')
    def brand_kits_list_create(self, request):
        if request.method == 'GET':
            workspace = resolve_workspace_for_user(request, require_admin=False)
            kits = WorkspaceBrandKit.objects.filter(workspace=workspace)
            return Response(WorkspaceBrandKitSerializer(kits, many=True).data)

        workspace = resolve_workspace_for_user(request, require_admin=True)
        serializer = WorkspaceBrandKitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            if serializer.validated_data.get('is_default'):
                WorkspaceBrandKit.objects.filter(workspace=workspace, is_default=True).update(is_default=False)
            kit = serializer.save(workspace=workspace)
        return Response(WorkspaceBrandKitSerializer(kit).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['patch', 'delete'], url_path='brand-kits/(?P<kit_id>[0-9]+)')
    def brand_kit_detail(self, request, kit_id=None):
        workspace = resolve_workspace_for_user(request, require_admin=True)
        kit = WorkspaceBrandKit.objects.filter(pk=int(kit_id), workspace=workspace).first()
        if not kit:
            return Response({'error': 'Brand kit not found.'}, status=status.HTTP_404_NOT_FOUND)

        if request.method == 'DELETE':
            kit.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)

        serializer = WorkspaceBrandKitSerializer(kit, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            if serializer.validated_data.get('is_default'):
                WorkspaceBrandKit.objects.filter(workspace=workspace, is_default=True).exclude(pk=kit.pk).update(is_default=False)
            serializer.save()
        return Response(serializer.data)
