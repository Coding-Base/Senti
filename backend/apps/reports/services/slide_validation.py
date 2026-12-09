import json
import math
import re
from typing import Any, Dict, List, Set

from rest_framework.exceptions import ValidationError

from apps.reports.models import WorkspaceAsset
from apps.reports.serializers import ALLOWED_FONT_FAMILIES

MAX_DECK_PAYLOAD_BYTES = 512 * 1024  # 512 KB
MAX_SLIDES = 30
MAX_ELEMENTS_PER_SLIDE = 60
MAX_TEXT_LENGTH = 10_000
MAX_TABLE_ROWS = 10
MAX_TABLE_COLS = 10

ALLOWED_ELEMENT_TYPES = {'text', 'shape', 'kpi', 'table', 'chart', 'image'}
HEX_OR_TOKEN_RE = re.compile(r'^(?:#[0-9A-Fa-f]{3}(?:[0-9A-Fa-f]{3})?|\{\{[a-z_]+\}\})$')
HEX_RE = re.compile(r'^#[0-9A-Fa-f]{6}$')
XML_INVALID_RE = re.compile(r'[\x00-\x08\x0b\x0c\x0e-\x1f]')


def strip_xml_control_chars(value: Any) -> str:
    return XML_INVALID_RE.sub('', str(value or ''))


def _validate_finite_num(val: Any, field: str, lo: float, hi: float) -> float:
    if isinstance(val, bool) or not isinstance(val, (int, float)):
        raise ValidationError({field: f'{field} must be a finite number.'})
    f = float(val)
    if not math.isfinite(f) or f < lo or f > hi:
        raise ValidationError({field: f'{field} must be between {lo} and {hi}.'})
    return f


def validate_theme(theme: Any) -> Dict[str, Any]:
    if not isinstance(theme, dict):
        raise ValidationError({'theme': 'theme must be an object.'})

    cleaned = dict(theme)
    for key in ('primary_color', 'secondary_color', 'accent_color', 'background_color', 'surface_color', 'text_color', 'muted_color'):
        if key in cleaned and cleaned[key] is not None:
            if not isinstance(cleaned[key], str) or not HEX_RE.match(cleaned[key].strip()):
                raise ValidationError({'theme': f'{key} must be a 6-digit hex color.'})
            cleaned[key] = cleaned[key].strip()

    if 'font_family' in cleaned and cleaned['font_family'] is not None:
        if cleaned['font_family'] not in ALLOWED_FONT_FAMILIES:
            raise ValidationError({'theme': f"Unsupported font_family '{cleaned['font_family']}'."})

    if 'name' in cleaned and cleaned['name'] is not None:
        cleaned['name'] = strip_xml_control_chars(cleaned['name'])[:120]

    return cleaned


def validate_slides(slides: Any, workspace_id: int) -> List[Dict[str, Any]]:
    if not isinstance(slides, list):
        raise ValidationError({'slides': 'slides must be a list.'})
    if len(slides) > MAX_SLIDES:
        raise ValidationError({'slides': f'Deck cannot exceed {MAX_SLIDES} slides.'})

    referenced_asset_ids: Set[int] = set()
    cleaned_slides: List[Dict[str, Any]] = []

    for s_idx, slide in enumerate(slides):
        if not isinstance(slide, dict):
            raise ValidationError({'slides': f'Slide at index {s_idx} must be an object.'})
        elements = slide.get('elements', [])
        if not isinstance(elements, list):
            raise ValidationError({'slides': f'Slide {s_idx} elements must be a list.'})
        if len(elements) > MAX_ELEMENTS_PER_SLIDE:
            raise ValidationError({'slides': f'Slide {s_idx} exceeds {MAX_ELEMENTS_PER_SLIDE} elements.'})

        cleaned_elements: List[Dict[str, Any]] = []
        for e_idx, el in enumerate(elements):
            if not isinstance(el, dict):
                raise ValidationError({'slides': f'Element {e_idx} on slide {s_idx} must be an object.'})
            el_type = el.get('type')
            if el_type not in ALLOWED_ELEMENT_TYPES:
                raise ValidationError({'slides': f'Unsupported element type: {el_type}'})

            c_el = dict(el)
            c_el['x'] = _validate_finite_num(el.get('x', 0), 'x', -2000, 4000)
            c_el['y'] = _validate_finite_num(el.get('y', 0), 'y', -2000, 4000)
            c_el['w'] = _validate_finite_num(el.get('w', 100), 'w', 8, 4000)
            c_el['h'] = _validate_finite_num(el.get('h', 40), 'h', 8, 4000)

            if 'text' in c_el and c_el['text'] is not None:
                c_el['text'] = strip_xml_control_chars(c_el['text'])[:MAX_TEXT_LENGTH]
            if 'label' in c_el and c_el['label'] is not None:
                c_el['label'] = strip_xml_control_chars(c_el['label'])[:200]
            if 'value' in c_el and c_el['value'] is not None:
                c_el['value'] = strip_xml_control_chars(c_el['value'])[:200]

            if el_type == 'table' and 'rows' in c_el and c_el['rows'] is not None:
                if not isinstance(c_el['rows'], list):
                    raise ValidationError({'slides': 'Table rows must be a list.'})
                c_rows = []
                for row in c_el['rows'][:MAX_TABLE_ROWS]:
                    if not isinstance(row, list):
                        raise ValidationError({'slides': 'Each table row must be a list.'})
                    c_rows.append([strip_xml_control_chars(cell)[:500] for cell in row[:MAX_TABLE_COLS]])
                c_el['rows'] = c_rows

            if el_type == 'image' and c_el.get('assetId') is not None:
                aid = c_el['assetId']
                if isinstance(aid, bool) or not isinstance(aid, int) or aid <= 0:
                    raise ValidationError({'slides': 'Image assetId must be a positive integer.'})
                referenced_asset_ids.add(aid)

            style = c_el.get('style')
            if style is not None:
                if not isinstance(style, dict):
                    raise ValidationError({'slides': 'Element style must be an object.'})
                c_style = dict(style)
                for color_key in ('fill', 'color', 'accentColor', 'headerFill'):
                    if color_key in c_style and c_style[color_key] is not None:
                        val = str(c_style[color_key]).strip()
                        if not HEX_OR_TOKEN_RE.match(val):
                            raise ValidationError({'slides': f'Invalid color value for {color_key}.'})
                        c_style[color_key] = val
                if 'fontSize' in c_style and c_style['fontSize'] is not None:
                    c_style['fontSize'] = _validate_finite_num(c_style['fontSize'], 'fontSize', 6, 144)
                if 'borderRadius' in c_style and c_style['borderRadius'] is not None:
                    c_style['borderRadius'] = _validate_finite_num(c_style['borderRadius'], 'borderRadius', 0, 200)
                if 'padding' in c_style and c_style['padding'] is not None:
                    c_style['padding'] = _validate_finite_num(c_style['padding'], 'padding', 0, 120)
                if 'opacity' in c_style and c_style['opacity'] is not None:
                    c_style['opacity'] = _validate_finite_num(c_style['opacity'], 'opacity', 0, 1)
                c_el['style'] = c_style

            cleaned_elements.append(c_el)

        c_slide = dict(slide)
        c_slide['title'] = strip_xml_control_chars(slide.get('title', f'Slide {s_idx + 1}'))[:120]
        c_slide['elements'] = cleaned_elements
        cleaned_slides.append(c_slide)

    if referenced_asset_ids:
        owned_count = WorkspaceAsset.objects.filter(
            id__in=referenced_asset_ids,
            workspace_id=workspace_id,
        ).count()
        if owned_count != len(referenced_asset_ids):
            raise ValidationError({'slides': 'One or more referenced assets do not belong to this workspace.'})

    if len(json.dumps(cleaned_slides).encode('utf-8')) > MAX_DECK_PAYLOAD_BYTES:
        raise ValidationError({'slides': 'Slide deck payload exceeds maximum allowed size (512 KB).'})

    return cleaned_slides
