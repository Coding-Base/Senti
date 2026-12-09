import base64
import io
import logging
import math
import time
from typing import Any, Dict, Optional

from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt

from apps.core.services.storage import download_bytes, upload_bytes
from apps.reports.models import SlideDeck, WorkspaceAsset
from apps.reports.services.pdf_generator import PDFReportGenerator
from apps.reports.services.slide_generator import (
    CANVAS_HEIGHT,
    CANVAS_WIDTH,
    DEFAULT_THEME,
    build_default_slides,
    resolve_deck_with_live_data,
    resolve_default_theme,
)
from apps.reports.services.slide_validation import (
    MAX_TABLE_COLS,
    MAX_TABLE_ROWS,
    strip_xml_control_chars,
)

logger = logging.getLogger(__name__)

SLIDE_WIDTH_IN = 13.333
SLIDE_HEIGHT_IN = 7.5


def _x(val: float) -> Inches:
    return Inches(max(0.0, float(val)) * SLIDE_WIDTH_IN / CANVAS_WIDTH)


def _y(val: float) -> Inches:
    return Inches(max(0.0, float(val)) * SLIDE_HEIGHT_IN / CANVAS_HEIGHT)


def _w(val: float) -> Inches:
    return Inches(max(1.0, float(val)) * SLIDE_WIDTH_IN / CANVAS_WIDTH)


def _h(val: float) -> Inches:
    return Inches(max(1.0, float(val)) * SLIDE_HEIGHT_IN / CANVAS_HEIGHT)


def _resolve_color_str(raw: Optional[str], theme: Dict[str, Any], fallback: str = '#F8FAFC') -> str:
    if not raw or not isinstance(raw, str):
        return fallback
    val = raw.strip()
    if val.startswith('{{') and val.endswith('}}'):
        key = val[2:-2].strip()
        val = str(theme.get(key) or DEFAULT_THEME.get(key) or fallback)
    return val if val.startswith('#') and len(val) in (4, 7) else fallback


def _rgb(hex_str: str, fallback: str = '#F8FAFC') -> RGBColor:
    c = (hex_str or fallback).lstrip('#')
    if len(c) == 3:
        c = ''.join(ch * 2 for ch in c)
    if len(c) != 6:
        c = fallback.lstrip('#')
    try:
        return RGBColor(int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16))
    except ValueError:
        fb = fallback.lstrip('#')
        return RGBColor(int(fb[0:2], 16), int(fb[2:4], 16), int(fb[4:6], 16))


def _decode_base64_image(data_uri_or_b64: str) -> Optional[bytes]:
    if not data_uri_or_b64:
        return None
    raw = data_uri_or_b64
    if ',' in raw and raw.startswith('data:'):
        raw = raw.split(',', 1)[1]
    try:
        return base64.b64decode(raw)
    except Exception:
        return None


def _fit_picture_box(img_bytes: bytes, x: float, y: float, w: float, h: float):
    """Compute centered 'contain' bounding box in inches preserving aspect ratio."""
    try:
        with Image.open(io.BytesIO(img_bytes)) as im:
            iw, ih = im.size
    except Exception:
        return _x(x), _y(y), _w(w), _h(h)

    if iw <= 0 or ih <= 0:
        return _x(x), _y(y), _w(w), _h(h)

    box_w_in = float(w) * SLIDE_WIDTH_IN / CANVAS_WIDTH
    box_h_in = float(h) * SLIDE_HEIGHT_IN / CANVAS_HEIGHT
    scale = min(box_w_in / iw, box_h_in / ih)
    draw_w = iw * scale
    draw_h = ih * scale
    offset_x = float(x) * SLIDE_WIDTH_IN / CANVAS_WIDTH + (box_w_in - draw_w) / 2.0
    offset_y = float(y) * SLIDE_HEIGHT_IN / CANVAS_HEIGHT + (box_h_in - draw_h) / 2.0
    return Inches(offset_x), Inches(offset_y), Inches(draw_w), Inches(draw_h)


class PPTXReportGenerator:
    """Compiles a campaign's SlideDeck JSON + live data into a hybrid native .pptx."""

    @classmethod
    def generate_campaign_pptx_report(cls, report) -> bool:
        campaign = report.campaign
        if not campaign:
            logger.error("Report %s has no campaign attached.", report.id)
            return False

        deck = SlideDeck.objects.filter(campaign=campaign).first()
        theme = dict(DEFAULT_THEME)
        theme.update(resolve_default_theme(campaign.workspace))
        if deck and isinstance(deck.theme, dict):
            theme.update(deck.theme)

        chart_theme = 'LIGHT' if str(theme.get('background_color', '')).upper() in ('#FFFFFF', '#F8FAFC', '#F1F5F9') else 'DARK'
        context = PDFReportGenerator.generate_campaign_report_context(campaign, include_charts=True)
        # Re-generate charts matching the deck theme if light theme is active
        if chart_theme == 'LIGHT':
            try:
                from apps.reports.services.chart_generator import ChartGenerator
                charts = context.get('charts') or {}
                charts['sentiment_donut'] = ChartGenerator.generate_sentiment_donut_chart(
                    context.get('pos_comments', 0),
                    context.get('neu_comments', 0),
                    context.get('neg_comments', 0),
                    theme='LIGHT',
                )
                charts['platform_comparison'] = ChartGenerator.generate_platform_comparison_chart(
                    context.get('platform_data') or [], theme='LIGHT'
                )
                infs = context.get('influencers') or []
                bm_data = [{
                    'name': inf.get('name', ''),
                    'sponsored_eng': (inf.get('benchmark') or {}).get('sponsored_eng', 0),
                    'organic_avg_eng': (inf.get('benchmark') or {}).get('organic_avg_eng', 0),
                    'diff_pct': (inf.get('benchmark') or {}).get('diff_pct', 0),
                } for inf in infs if (inf.get('benchmark') or {}).get('organic_avg_eng', 0) > 0]
                charts['benchmark_comparison'] = ChartGenerator.generate_benchmark_comparison_chart(bm_data, theme='LIGHT')
                context['charts'] = charts
            except Exception as exc:
                logger.warning("Failed to re-theme charts for PPTX: %s", exc)

        if deck and deck.slides:
            slides_data = resolve_deck_with_live_data(deck.slides, context)
        else:
            default_logo = WorkspaceAsset.objects.filter(
                workspace=campaign.workspace,
                asset_type=WorkspaceAsset.AssetTypes.LOGO,
            ).first()
            slides_data = build_default_slides(campaign, context, default_logo=default_logo)

        prs = Presentation()
        prs.slide_width = Inches(SLIDE_WIDTH_IN)
        prs.slide_height = Inches(SLIDE_HEIGHT_IN)
        blank_layout = prs.slide_layouts[6]

        bg_rgb = _rgb(_resolve_color_str(theme.get('background_color'), theme, '#0F172A'))
        font_family = str(theme.get('font_family') or 'Inter')

        for slide_spec in slides_data:
            if not isinstance(slide_spec, dict):
                continue
            slide = prs.slides.add_slide(blank_layout)
            bg = slide.background
            fill = bg.fill
            fill.solid()
            fill.fore_color.rgb = bg_rgb

            elements = slide_spec.get('elements')
            if not isinstance(elements, list):
                continue
            for el in elements:
                if not isinstance(el, dict):
                    continue
                cls._render_element(slide, el, theme, font_family, context, campaign.workspace_id)

        out = io.BytesIO()
        prs.save(out)
        pptx_bytes = out.getvalue()

        filename = f"campaign_{campaign.id}_slides_{int(time.time())}.pptx"
        object_path = f"reports/{filename}"
        stored_path = upload_bytes(
            object_path,
            pptx_bytes,
            content_type='application/vnd.openxmlformats-officedocument.presentationml.presentation',
        )
        report.file_path = stored_path
        report.save(update_fields=['file_path'])
        return True

    @staticmethod
    def _safe_num(val: Any, default: float, lo: float = -2000.0, hi: float = 4000.0) -> float:
        try:
            f = float(val)
            if not math.isfinite(f):
                return default
            return max(lo, min(hi, f))
        except (TypeError, ValueError):
            return default

    @classmethod
    def _render_element(cls, slide, el: Dict[str, Any], theme: Dict[str, Any], font_family: str, context: Dict[str, Any], workspace_id: int):
        el_type = el.get('type')
        x = cls._safe_num(el.get('x'), 40.0)
        y = cls._safe_num(el.get('y'), 40.0)
        w = cls._safe_num(el.get('w'), 200.0, 8.0, 4000.0)
        h = cls._safe_num(el.get('h'), 80.0, 8.0, 4000.0)
        raw_style = el.get('style')
        style = raw_style if isinstance(raw_style, dict) else {}

        if el_type == 'shape':
            radius = float(style.get('borderRadius', 0) or 0)
            shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if radius > 0 else MSO_SHAPE.RECTANGLE
            shp = slide.shapes.add_shape(shape_type, _x(x), _y(y), _w(w), _h(h))
            fill_hex = _resolve_color_str(style.get('fill'), theme, theme.get('primary_color', '#6366F1'))
            shp.fill.solid()
            shp.fill.fore_color.rgb = _rgb(fill_hex)
            shp.line.fill.background()
            return

        if el_type == 'kpi':
            card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, _x(x), _y(y), _w(w), _h(h))
            card_fill = _resolve_color_str(style.get('fill'), theme, theme.get('surface_color', '#1E293B'))
            card.fill.solid()
            card.fill.fore_color.rgb = _rgb(card_fill)
            card.line.fill.background()

            accent_hex = _resolve_color_str(style.get('accentColor'), theme, theme.get('primary_color', '#6366F1'))
            bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, _x(x), _y(y), _w(w), _h(4))
            bar.fill.solid()
            bar.fill.fore_color.rgb = _rgb(accent_hex)
            bar.line.fill.background()

            tb = slide.shapes.add_textbox(_x(x + 14), _y(y + 14), _w(max(40, w - 28)), _h(max(30, h - 24)))
            tf = tb.text_frame
            tf.word_wrap = True
            p_lbl = tf.paragraphs[0]
            p_lbl.text = strip_xml_control_chars(el.get('label', 'METRIC')).upper()
            p_lbl.font.name = font_family
            p_lbl.font.size = Pt(10)
            p_lbl.font.bold = True
            p_lbl.font.color.rgb = _rgb(_resolve_color_str(theme.get('muted_color'), theme, '#94A3B8'))

            p_val = tf.add_paragraph()
            p_val.text = strip_xml_control_chars(el.get('value', '0'))
            p_val.font.name = font_family
            p_val.font.size = Pt(24)
            p_val.font.bold = True
            p_val.font.color.rgb = _rgb(_resolve_color_str(theme.get('text_color'), theme, '#F8FAFC'))
            return

        if el_type == 'text':
            if style.get('fill'):
                bg_shp = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, _x(x), _y(y), _w(w), _h(h))
                bg_shp.fill.solid()
                bg_shp.fill.fore_color.rgb = _rgb(_resolve_color_str(style.get('fill'), theme, '#1E293B'))
                bg_shp.line.fill.background()

            pad = float(style.get('padding', 4) or 4)
            tb = slide.shapes.add_textbox(_x(x + pad), _y(y + pad), _w(max(20, w - pad * 2)), _h(max(20, h - pad * 2)))
            tf = tb.text_frame
            tf.word_wrap = True
            tf.vertical_anchor = MSO_ANCHOR.TOP

            font_size = float(style.get('fontSize', 14) or 14)
            is_bold = str(style.get('fontWeight', 'normal')).lower() == 'bold'
            text_color = _rgb(_resolve_color_str(style.get('color'), theme, '#F8FAFC'))
            align_str = str(style.get('textAlign', 'left')).lower()
            align = PP_ALIGN.CENTER if align_str == 'center' else (PP_ALIGN.RIGHT if align_str == 'right' else PP_ALIGN.LEFT)

            lines = strip_xml_control_chars(el.get('text', '')).split('\n')
            for idx, line in enumerate(lines):
                p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
                p.text = line
                p.alignment = align
                p.font.name = font_family
                p.font.size = Pt(max(8, min(72, font_size * 0.78)))
                p.font.bold = is_bold
                p.font.color.rgb = text_color
            return

        if el_type == 'table':
            rows = el.get('rows') or []
            if not rows or not isinstance(rows, list):
                return
            valid_rows = [r for r in rows[:MAX_TABLE_ROWS] if isinstance(r, list)]
            num_rows = len(valid_rows)
            num_cols = min(MAX_TABLE_COLS, max((len(r) for r in valid_rows), default=0))
            if num_rows == 0 or num_cols == 0:
                return

            tbl_shape = slide.shapes.add_table(num_rows, num_cols, _x(x), _y(y), _w(w), _h(h))
            table = tbl_shape.table
            header_rgb = _rgb(_resolve_color_str(style.get('headerFill'), theme, '#6366F1'))
            body_rgb = _rgb(_resolve_color_str(style.get('fill'), theme, '#1E293B'))
            text_rgb = _rgb(_resolve_color_str(style.get('color'), theme, '#F8FAFC'))
            font_pt = max(8.0, cls._safe_num(style.get('fontSize'), 11.0, 6.0, 72.0) * 0.8)

            for r_idx in range(num_rows):
                row_vals = valid_rows[r_idx]
                for c_idx in range(num_cols):
                    cell = table.cell(r_idx, c_idx)
                    cell.text = strip_xml_control_chars(row_vals[c_idx]) if c_idx < len(row_vals) else ''
                    cell.fill.solid()
                    cell.fill.fore_color.rgb = header_rgb if r_idx == 0 else body_rgb
                    for p in cell.text_frame.paragraphs:
                        p.font.name = font_family
                        p.font.size = Pt(font_pt)
                        p.font.bold = (r_idx == 0)
                        p.font.color.rgb = _rgb('#FFFFFF') if r_idx == 0 else text_rgb
            return

        if el_type == 'chart':
            chart_key = el.get('chartKey')
            charts = context.get('charts') or {}
            b64 = charts.get(chart_key)
            img_bytes = _decode_base64_image(b64)
            if img_bytes:
                px, py, pw, ph = _fit_picture_box(img_bytes, x, y, w, h)
                slide.shapes.add_picture(io.BytesIO(img_bytes), px, py, width=pw, height=ph)
            return

        if el_type == 'image':
            asset_id = el.get('assetId')
            if isinstance(asset_id, bool) or not isinstance(asset_id, int) or asset_id <= 0:
                return
            asset = WorkspaceAsset.objects.filter(pk=asset_id, workspace_id=workspace_id).first()
            if not asset:
                return
            res = download_bytes(asset.file_path, max_bytes=WorkspaceAsset.MAX_FILE_SIZE_BYTES)
            if not res:
                return
            img_bytes, _ = res
            px, py, pw, ph = _fit_picture_box(img_bytes, x, y, w, h)
            slide.shapes.add_picture(io.BytesIO(img_bytes), px, py, width=pw, height=ph)
