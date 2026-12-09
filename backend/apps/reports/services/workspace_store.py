import io
import os
import re
import uuid
from typing import Tuple

from django.db import transaction
from PIL import Image, UnidentifiedImageError
from rest_framework.exceptions import ValidationError

from apps.accounts.models import Workspace
from apps.core.services.storage import delete_bytes, upload_bytes
from apps.reports.models import WorkspaceAsset

ALLOWED_IMAGE_FORMATS = {
    'PNG': ('image/png', 'png'),
    'JPEG': ('image/jpeg', 'jpg'),
    'WEBP': ('image/webp', 'webp'),
    'GIF': ('image/gif', 'gif'),
}

MAX_IMAGE_WIDTH = 4096
MAX_IMAGE_HEIGHT = 4096
MAX_IMAGE_PIXELS = 16_777_216  # 16.7 MP

_CONTROL_CHAR_RE = re.compile(r'[\x00-\x1f\x7f]')


def _sanitize_asset_name(raw_name: str, fallback: str) -> str:
    base = os.path.basename(str(raw_name or '').replace('\\', '/')).strip()
    clean = _CONTROL_CHAR_RE.sub('', base).strip()
    return (clean or fallback)[:255]


def validate_and_sanitize_image(file_obj) -> Tuple[bytes, str, str, int, int]:
    """
    Validate uploaded image size, dimensions, and magic-byte format via Pillow,
    then re-encode into a clean buffer to strip EXIF metadata and polyglot payloads.
    Returns (clean_bytes, content_type, extension, width, height).
    """
    if file_obj is None:
        raise ValidationError({'file': 'An image file is required.'})

    if file_obj.size and file_obj.size > WorkspaceAsset.MAX_FILE_SIZE_BYTES:
        raise ValidationError({'file': 'File exceeds the 5 MB maximum size limit.'})

    raw_bytes = file_obj.read(WorkspaceAsset.MAX_FILE_SIZE_BYTES + 1)
    if not raw_bytes:
        raise ValidationError({'file': 'Uploaded file is empty.'})
    if len(raw_bytes) > WorkspaceAsset.MAX_FILE_SIZE_BYTES:
        raise ValidationError({'file': 'File exceeds the 5 MB maximum size limit.'})

    prev_max_pixels = Image.MAX_IMAGE_PIXELS
    Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img_format = (img.format or '').upper()
            if img_format not in ALLOWED_IMAGE_FORMATS:
                raise ValidationError(
                    {'file': 'Unsupported image format. Allowed: PNG, JPEG, WEBP, GIF.'}
                )
            width, height = img.size
            if width <= 0 or height <= 0 or width > MAX_IMAGE_WIDTH or height > MAX_IMAGE_HEIGHT:
                raise ValidationError(
                    {'file': f'Image dimensions must be between 1x1 and {MAX_IMAGE_WIDTH}x{MAX_IMAGE_HEIGHT}px.'}
                )
            if width * height > MAX_IMAGE_PIXELS:
                raise ValidationError({'file': 'Image exceeds maximum pixel count (16.7 MP).'})

            img.load()
            out_buf = io.BytesIO()
            if img_format == 'JPEG':
                if img.mode in ('RGBA', 'LA', 'P'):
                    img = img.convert('RGB')
                img.save(out_buf, format='JPEG', quality=92, optimize=True)
            elif img_format == 'PNG':
                if img.mode not in ('RGBA', 'RGB', 'LA', 'L', 'P'):
                    img = img.convert('RGBA')
                img.save(out_buf, format='PNG', optimize=True)
            elif img_format == 'WEBP':
                img.save(out_buf, format='WEBP', quality=92)
            else:  # GIF
                img.save(out_buf, format='GIF')
            clean_bytes = out_buf.getvalue()
    except ValidationError:
        raise
    except (Image.DecompressionBombError, Image.DecompressionBombWarning):
        raise ValidationError({'file': 'Image exceeds maximum allowed pixel dimensions.'})
    except (UnidentifiedImageError, Exception):
        raise ValidationError({'file': 'Invalid or corrupted image file.'})
    finally:
        Image.MAX_IMAGE_PIXELS = prev_max_pixels

    if len(clean_bytes) > WorkspaceAsset.MAX_FILE_SIZE_BYTES:
        raise ValidationError({'file': 'Processed image exceeds the 5 MB maximum size limit.'})

    content_type, ext = ALLOWED_IMAGE_FORMATS[img_format]
    return clean_bytes, content_type, ext, width, height


def _check_cap(workspace: Workspace, asset_type: str) -> None:
    existing_count = WorkspaceAsset.objects.filter(
        workspace=workspace,
        asset_type=asset_type,
    ).count()

    if asset_type == WorkspaceAsset.AssetTypes.LOGO and existing_count >= WorkspaceAsset.MAX_LOGOS_PER_WORKSPACE:
        raise ValidationError({
            'detail': (
                f'Maximum of {WorkspaceAsset.MAX_LOGOS_PER_WORKSPACE} logos reached for this workspace. '
                'Please delete an existing logo before uploading a new one.'
            )
        })

    if asset_type == WorkspaceAsset.AssetTypes.MEDIA and existing_count >= WorkspaceAsset.MAX_MEDIA_PER_WORKSPACE:
        raise ValidationError({
            'detail': (
                f'Maximum of {WorkspaceAsset.MAX_MEDIA_PER_WORKSPACE} media assets reached for this workspace. '
                'Please delete an existing asset before uploading a new one.'
            )
        })


def create_workspace_asset(*, workspace: Workspace, user, asset_type: str, name: str, file_obj) -> WorkspaceAsset:
    """
    Validate & re-encode image, upload to Supabase Storage outside the DB lock,
    then atomically enforce caps and persist the WorkspaceAsset record.
    Cleans up storage if cap is exceeded concurrently or DB write fails.
    """
    if asset_type not in (WorkspaceAsset.AssetTypes.LOGO, WorkspaceAsset.AssetTypes.MEDIA):
        raise ValidationError({'asset_type': 'Invalid asset_type. Must be LOGO or MEDIA.'})

    # Fast pre-check before processing/uploading
    _check_cap(workspace, asset_type)

    clean_bytes, content_type, ext, width, height = validate_and_sanitize_image(file_obj)
    clean_name = _sanitize_asset_name(
        name or getattr(file_obj, 'name', ''),
        f'{asset_type.lower()}.{ext}',
    )

    object_key = f"workspace_store/{workspace.id}/{asset_type.lower()}/{uuid.uuid4().hex}.{ext}"
    stored_path = upload_bytes(object_key, clean_bytes, content_type=content_type)

    try:
        with transaction.atomic():
            Workspace.objects.select_for_update().get(pk=workspace.pk)
            _check_cap(workspace, asset_type)
            return WorkspaceAsset.objects.create(
                workspace=workspace,
                asset_type=asset_type,
                name=clean_name,
                file_path=stored_path,
                content_type=content_type,
                file_size=len(clean_bytes),
                width=width,
                height=height,
                uploaded_by=user,
            )
    except Exception:
        delete_bytes(stored_path)
        raise


def delete_workspace_asset(asset: WorkspaceAsset) -> None:
    """Remove asset from storage and delete the database record."""
    file_path = asset.file_path
    asset.delete()
    if file_path:
        delete_bytes(file_path)
