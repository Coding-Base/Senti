import copy
import uuid
from typing import Any, Dict, List, Optional

from apps.reports.models import WorkspaceAsset, WorkspaceBrandKit

CANVAS_WIDTH = 960
CANVAS_HEIGHT = 540

DEFAULT_THEME = {
    'name': 'Senti Executive Dark',
    'primary_color': '#6366F1',
    'secondary_color': '#0EA5E9',
    'accent_color': '#10B981',
    'background_color': '#0F172A',
    'surface_color': '#1E293B',
    'text_color': '#F8FAFC',
    'muted_color': '#94A3B8',
    'font_family': 'Inter',
}

DEFAULT_LIGHT_THEME = {
    'name': 'Senti Executive Light',
    'primary_color': '#6366F1',
    'secondary_color': '#0EA5E9',
    'accent_color': '#10B981',
    'background_color': '#FFFFFF',
    'surface_color': '#F1F5F9',
    'text_color': '#0F172A',
    'muted_color': '#64748B',
    'font_family': 'Inter',
}


def _el_id(prefix: str = 'el') -> str:
    return f"{prefix}_{uuid.uuid4().hex[:8]}"


def _slide_id(key: str) -> str:
    return f"slide_{key}_{uuid.uuid4().hex[:6]}"


def resolve_default_theme(workspace) -> Dict[str, Any]:
    kit = WorkspaceBrandKit.objects.filter(workspace=workspace, is_default=True).first()
    if not kit:
        kit = WorkspaceBrandKit.objects.filter(workspace=workspace).first()
    if not kit:
        if str(getattr(workspace, 'report_theme', 'DARK')).upper() == 'LIGHT':
            return dict(DEFAULT_LIGHT_THEME)
        return dict(DEFAULT_THEME)
    return {
        'brand_kit_id': kit.id,
        'name': kit.name,
        'primary_color': kit.primary_color,
        'secondary_color': kit.secondary_color,
        'accent_color': kit.accent_color,
        'background_color': kit.background_color,
        'surface_color': kit.surface_color,
        'text_color': kit.text_color,
        'muted_color': '#94A3B8',
        'font_family': kit.font_family,
    }


def _extract_binding_value(context: Dict[str, Any], binding: str) -> Any:
    """Resolve dot/bracket binding paths like 'campaign.name' or 'kpis.total_views_fmt'."""
    if not binding:
        return None
    campaign = context.get('campaign')
    brand_name = campaign.brand.name if campaign and getattr(campaign, 'brand', None) else 'Brand'
    start_str = campaign.start_date.strftime('%b %d, %Y') if campaign and getattr(campaign, 'start_date', None) else ''
    end_str = campaign.end_date.strftime('%b %d, %Y') if campaign and getattr(campaign, 'end_date', None) else ''
    date_range = f"{start_str} – {end_str}".strip(' –') or 'Campaign Period'

    flat_map = {
        'campaign.name': campaign.name if campaign else 'Campaign Report',
        'campaign.brand': brand_name,
        'campaign.goal': getattr(campaign, 'goal', '') or 'Brand Awareness & Engagement',
        'campaign.date_range': date_range,
        'campaign.duration': context.get('campaign_duration', ''),
        'kpi.total_views': context.get('total_views_fmt', '0'),
        'kpi.total_engagement': context.get('total_engagement_fmt', '0'),
        'kpi.engagement_rate': context.get('engagement_rate_str', '0.0%'),
        'kpi.net_sentiment': context.get('net_sentiment_str', '0.0%'),
        'kpi.total_posts': str(context.get('total_posts', 0)),
        'kpi.total_influencers': str(context.get('total_influencers', 0)),
        'kpi.pos_pct': context.get('pos_pct_str', '0.0%'),
        'kpi.neu_pct': context.get('neu_pct_str', '0.0%'),
        'kpi.neg_pct': context.get('neg_pct_str', '0.0%'),
        'kpi.brand_pos_pct': context.get('brand_pos_pct_str', '0.0%'),
        'kpi.brand_neg_pct': context.get('brand_neg_pct_str', '0.0%'),
        'kpi.avg_centi_score': context.get('avg_centi_score_str', 'N/A'),
        'insight.executive_summary': context.get('insight_executive_summary', ''),
        'insight.platform_performance': context.get('insight_platform_performance', ''),
        'insight.sentiment_analysis': context.get('insight_sentiment_analysis', ''),
        'insight.positive_comments': context.get('positive_comments_summary', ''),
        'insight.negative_comments': context.get('negative_comments_summary', ''),
        'insight.brand_mentions': context.get('insight_brand_mentions', ''),
        'insight.brand_positive': context.get('brand_positive_qualitative', ''),
        'insight.brand_negative': context.get('brand_negative_qualitative', ''),
        'insight.creator_performance': context.get('insight_creator_performance', ''),
        'insight.creator_benchmarks': context.get('insight_creator_native_vs_campaign', ''),
        'insight.campaign_intelligence': context.get('insight_campaign_intelligence', ''),
    }
    if binding in flat_map:
        return flat_map[binding]

    if binding == 'table.platforms':
        rows = [['Platform', 'Posts', 'Views', 'Engagement', 'Eng. Rate']]
        for p in (context.get('platform_data') or [])[:6]:
            rows.append([
                str(p.get('platform_name') or p.get('platform', '')).title(),
                str(p.get('posts_count', p.get('posts', 0))),
                str(p.get('views_fmt', p.get('views', 0))),
                str(p.get('engagement_fmt', p.get('engagement', 0))),
                str(p.get('engagement_rate_str') or f"{p.get('engagement_rate', 0)}%"),
            ])
        return rows

    if binding == 'table.creators':
        rows = [['Creator', 'Posts', 'Views', 'Engagement', 'Senti Score']]
        for inf in (context.get('influencers') or [])[:7]:
            rows.append([
                str(inf.get('name', 'Creator')),
                str(inf.get('posts_count', 0)),
                str(inf.get('views_fmt', inf.get('views', 0))),
                str(inf.get('engagement_fmt', inf.get('engagement', 0))),
                str(inf.get('centi_score_str', inf.get('centi_score', 'N/A'))),
            ])
        return rows

    if binding == 'table.benchmarks':
        rows = [['Creator', 'Sponsored Eng.', 'Organic Avg.', 'Lift']]
        for inf in (context.get('influencers') or [])[:6]:
            bm = inf.get('benchmark') or {}
            rows.append([
                str(inf.get('name', 'Creator')),
                str(bm.get('sponsored_eng_fmt', '0')),
                str(bm.get('organic_avg_eng_fmt', '0')),
                str(bm.get('diff_pct_str', '0.0%')),
            ])
        return rows

    if binding == 'list.recommendations':
        recs = context.get('recommendations') or []
        lines = []
        for idx, rec in enumerate(recs[:4], start=1):
            if isinstance(rec, dict):
                lines.append(f"{idx}. {rec.get('title', 'Recommendation')}: {rec.get('body', '')}")
            else:
                lines.append(f"{idx}. {rec}")
        return "\n\n".join(lines) or "No recommendations generated yet."

    return None


def build_default_slides(campaign, context: Dict[str, Any], default_logo: Optional[WorkspaceAsset] = None) -> List[Dict[str, Any]]:
    """Generate the initial 8-slide 16:9 End-of-Campaign Performance deck."""
    slides: List[Dict[str, Any]] = []

    # 1. Cover Slide
    cover_elements = [
        {
            'id': _el_id('shape'),
            'type': 'shape',
            'x': 0, 'y': 0, 'w': 14, 'h': 540,
            'style': {'fill': '{{primary_color}}', 'borderRadius': 0, 'opacity': 1},
        },
        {
            'id': _el_id('text'),
            'type': 'text',
            'x': 64, 'y': 110, 'w': 560, 'h': 32,
            'text': 'CAMPAIGN PERFORMANCE REPORT',
            'style': {'fontSize': 13, 'fontWeight': 'bold', 'color': '{{accent_color}}', 'letterSpacing': 2},
        },
        {
            'id': _el_id('text'),
            'type': 'text',
            'x': 64, 'y': 152, 'w': 720, 'h': 110,
            'text': _extract_binding_value(context, 'campaign.name'),
            'dataBinding': 'campaign.name',
            'locked': False,
            'style': {'fontSize': 40, 'fontWeight': 'bold', 'color': '{{text_color}}'},
        },
        {
            'id': _el_id('text'),
            'type': 'text',
            'x': 64, 'y': 276, 'w': 640, 'h': 40,
            'text': f"Prepared for {_extract_binding_value(context, 'campaign.brand')}  •  {_extract_binding_value(context, 'campaign.date_range')}",
            'style': {'fontSize': 16, 'fontWeight': 'normal', 'color': '{{muted_color}}'},
        },
        {
            'id': _el_id('kpi'),
            'type': 'kpi',
            'x': 64, 'y': 370, 'w': 200, 'h': 100,
            'label': 'TOTAL VIEWS',
            'value': _extract_binding_value(context, 'kpi.total_views'),
            'dataBinding': 'kpi.total_views',
            'locked': False,
            'style': {'fill': '{{surface_color}}', 'borderRadius': 12, 'accentColor': '{{primary_color}}'},
        },
        {
            'id': _el_id('kpi'),
            'type': 'kpi',
            'x': 284, 'y': 370, 'w': 200, 'h': 100,
            'label': 'ENGAGEMENT RATE',
            'value': _extract_binding_value(context, 'kpi.engagement_rate'),
            'dataBinding': 'kpi.engagement_rate',
            'locked': False,
            'style': {'fill': '{{surface_color}}', 'borderRadius': 12, 'accentColor': '{{secondary_color}}'},
        },
        {
            'id': _el_id('kpi'),
            'type': 'kpi',
            'x': 504, 'y': 370, 'w': 200, 'h': 100,
            'label': 'NET SENTIMENT',
            'value': _extract_binding_value(context, 'kpi.net_sentiment'),
            'dataBinding': 'kpi.net_sentiment',
            'locked': False,
            'style': {'fill': '{{surface_color}}', 'borderRadius': 12, 'accentColor': '{{accent_color}}'},
        },
    ]
    if default_logo:
        cover_elements.append({
            'id': _el_id('img'),
            'type': 'image',
            'x': 750, 'y': 48, 'w': 150, 'h': 70,
            'assetId': default_logo.id,
            'name': default_logo.name,
            'style': {'objectFit': 'contain', 'borderRadius': 8},
        })
    slides.append({'id': _slide_id('cover'), 'key': 'cover', 'title': 'Cover', 'elements': cover_elements})

    # 2. Executive Summary
    slides.append({
        'id': _slide_id('summary'),
        'key': 'summary',
        'title': 'Executive Summary',
        'elements': [
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 48, 'y': 32, 'w': 600, 'h': 40,
                'text': '01. Executive Summary',
                'style': {'fontSize': 26, 'fontWeight': 'bold', 'color': '{{text_color}}'},
            },
            {
                'id': _el_id('kpi'),
                'type': 'kpi',
                'x': 48, 'y': 92, 'w': 204, 'h': 96,
                'label': 'TOTAL VIEWS',
                'value': _extract_binding_value(context, 'kpi.total_views'),
                'dataBinding': 'kpi.total_views',
                'locked': False,
                'style': {'fill': '{{surface_color}}', 'borderRadius': 12, 'accentColor': '{{primary_color}}'},
            },
            {
                'id': _el_id('kpi'),
                'type': 'kpi',
                'x': 268, 'y': 92, 'w': 204, 'h': 96,
                'label': 'TOTAL ENGAGEMENT',
                'value': _extract_binding_value(context, 'kpi.total_engagement'),
                'dataBinding': 'kpi.total_engagement',
                'locked': False,
                'style': {'fill': '{{surface_color}}', 'borderRadius': 12, 'accentColor': '{{secondary_color}}'},
            },
            {
                'id': _el_id('kpi'),
                'type': 'kpi',
                'x': 488, 'y': 92, 'w': 204, 'h': 96,
                'label': 'POSTS TRACKED',
                'value': _extract_binding_value(context, 'kpi.total_posts'),
                'dataBinding': 'kpi.total_posts',
                'locked': False,
                'style': {'fill': '{{surface_color}}', 'borderRadius': 12, 'accentColor': '{{accent_color}}'},
            },
            {
                'id': _el_id('kpi'),
                'type': 'kpi',
                'x': 708, 'y': 92, 'w': 204, 'h': 96,
                'label': 'NET SENTIMENT',
                'value': _extract_binding_value(context, 'kpi.net_sentiment'),
                'dataBinding': 'kpi.net_sentiment',
                'locked': False,
                'style': {'fill': '{{surface_color}}', 'borderRadius': 12, 'accentColor': '{{accent_color}}'},
            },
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 48, 'y': 212, 'w': 864, 'h': 280,
                'text': _extract_binding_value(context, 'insight.executive_summary'),
                'dataBinding': 'insight.executive_summary',
                'locked': False,
                'style': {'fontSize': 15, 'fontWeight': 'normal', 'color': '{{text_color}}', 'fill': '{{surface_color}}', 'borderRadius': 12, 'padding': 20},
            },
        ],
    })

    # 3. Platform Performance
    slides.append({
        'id': _slide_id('platforms'),
        'key': 'platforms',
        'title': 'Platform Performance',
        'elements': [
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 48, 'y': 32, 'w': 600, 'h': 40,
                'text': '02. Platform Performance',
                'style': {'fontSize': 26, 'fontWeight': 'bold', 'color': '{{text_color}}'},
            },
            {
                'id': _el_id('table'),
                'type': 'table',
                'x': 48, 'y': 92, 'w': 440, 'h': 250,
                'rows': _extract_binding_value(context, 'table.platforms'),
                'dataBinding': 'table.platforms',
                'locked': False,
                'style': {'fill': '{{surface_color}}', 'headerFill': '{{primary_color}}', 'color': '{{text_color}}', 'fontSize': 12},
            },
            {
                'id': _el_id('chart'),
                'type': 'chart',
                'x': 508, 'y': 92, 'w': 404, 'h': 250,
                'chartKey': 'platform_comparison',
                'title': 'Platform Comparison',
                'locked': False,
                'style': {'fill': '{{surface_color}}', 'borderRadius': 12},
            },
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 48, 'y': 360, 'w': 864, 'h': 136,
                'text': _extract_binding_value(context, 'insight.platform_performance'),
                'dataBinding': 'insight.platform_performance',
                'locked': False,
                'style': {'fontSize': 14, 'color': '{{text_color}}', 'fill': '{{surface_color}}', 'borderRadius': 12, 'padding': 16},
            },
        ],
    })

    # 4. Sentiment Analysis
    slides.append({
        'id': _slide_id('sentiment'),
        'key': 'sentiment',
        'title': 'Sentiment Analysis',
        'elements': [
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 48, 'y': 32, 'w': 600, 'h': 40,
                'text': '03. Audience Sentiment Analysis',
                'style': {'fontSize': 26, 'fontWeight': 'bold', 'color': '{{text_color}}'},
            },
            {
                'id': _el_id('chart'),
                'type': 'chart',
                'x': 48, 'y': 92, 'w': 400, 'h': 260,
                'chartKey': 'sentiment_donut',
                'title': 'Sentiment Breakdown',
                'locked': False,
                'style': {'fill': '{{surface_color}}', 'borderRadius': 12},
            },
            {
                'id': _el_id('shape'),
                'type': 'shape',
                'x': 468, 'y': 92, 'w': 444, 'h': 124,
                'style': {'fill': '{{surface_color}}', 'borderRadius': 12},
            },
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 482, 'y': 100, 'w': 416, 'h': 22,
                'text': 'Positive Drivers',
                'style': {'fontSize': 11, 'fontWeight': 'bold', 'color': '{{accent_color}}'},
            },
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 482, 'y': 122, 'w': 416, 'h': 88,
                'text': _extract_binding_value(context, 'insight.positive_comments'),
                'dataBinding': 'insight.positive_comments',
                'locked': False,
                'style': {'fontSize': 12, 'color': '{{text_color}}', 'padding': 2},
            },
            {
                'id': _el_id('shape'),
                'type': 'shape',
                'x': 468, 'y': 228, 'w': 444, 'h': 124,
                'style': {'fill': '{{surface_color}}', 'borderRadius': 12},
            },
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 482, 'y': 236, 'w': 416, 'h': 22,
                'text': 'Negative / Friction Drivers',
                'style': {'fontSize': 11, 'fontWeight': 'bold', 'color': '#EF4444'},
            },
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 482, 'y': 258, 'w': 416, 'h': 88,
                'text': _extract_binding_value(context, 'insight.negative_comments'),
                'dataBinding': 'insight.negative_comments',
                'locked': False,
                'style': {'fontSize': 12, 'color': '{{text_color}}', 'padding': 2},
            },
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 48, 'y': 370, 'w': 864, 'h': 126,
                'text': _extract_binding_value(context, 'insight.sentiment_analysis'),
                'dataBinding': 'insight.sentiment_analysis',
                'locked': False,
                'style': {'fontSize': 14, 'color': '{{text_color}}', 'fill': '{{surface_color}}', 'borderRadius': 12, 'padding': 16},
            },
        ],
    })

    # 5. Brand Mentions
    slides.append({
        'id': _slide_id('brand'),
        'key': 'brand',
        'title': 'Brand Mentions',
        'elements': [
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 48, 'y': 32, 'w': 600, 'h': 40,
                'text': '04. Brand Mentions & Perception',
                'style': {'fontSize': 26, 'fontWeight': 'bold', 'color': '{{text_color}}'},
            },
            {
                'id': _el_id('kpi'),
                'type': 'kpi',
                'x': 48, 'y': 92, 'w': 272, 'h': 100,
                'label': 'POSITIVE BRAND MENTIONS',
                'value': _extract_binding_value(context, 'kpi.brand_pos_pct'),
                'dataBinding': 'kpi.brand_pos_pct',
                'locked': False,
                'style': {'fill': '{{surface_color}}', 'borderRadius': 12, 'accentColor': '{{accent_color}}'},
            },
            {
                'id': _el_id('kpi'),
                'type': 'kpi',
                'x': 340, 'y': 92, 'w': 272, 'h': 100,
                'label': 'NEGATIVE BRAND MENTIONS',
                'value': _extract_binding_value(context, 'kpi.brand_neg_pct'),
                'dataBinding': 'kpi.brand_neg_pct',
                'locked': False,
                'style': {'fill': '{{surface_color}}', 'borderRadius': 12, 'accentColor': '#EF4444'},
            },
            {
                'id': _el_id('kpi'),
                'type': 'kpi',
                'x': 632, 'y': 92, 'w': 280, 'h': 100,
                'label': 'AVG SENTI SCORE',
                'value': _extract_binding_value(context, 'kpi.avg_centi_score'),
                'dataBinding': 'kpi.avg_centi_score',
                'locked': False,
                'style': {'fill': '{{surface_color}}', 'borderRadius': 12, 'accentColor': '{{primary_color}}'},
            },
            {
                'id': _el_id('shape'),
                'type': 'shape',
                'x': 48, 'y': 212, 'w': 420, 'h': 280,
                'style': {'fill': '{{surface_color}}', 'borderRadius': 12},
            },
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 64, 'y': 224, 'w': 388, 'h': 24,
                'text': 'Brand Strengths',
                'style': {'fontSize': 13, 'fontWeight': 'bold', 'color': '{{accent_color}}'},
            },
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 64, 'y': 252, 'w': 388, 'h': 228,
                'text': _extract_binding_value(context, 'insight.brand_positive'),
                'dataBinding': 'insight.brand_positive',
                'locked': False,
                'style': {'fontSize': 13, 'color': '{{text_color}}', 'padding': 2},
            },
            {
                'id': _el_id('shape'),
                'type': 'shape',
                'x': 492, 'y': 212, 'w': 420, 'h': 280,
                'style': {'fill': '{{surface_color}}', 'borderRadius': 12},
            },
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 508, 'y': 224, 'w': 388, 'h': 24,
                'text': 'Brand Watchouts',
                'style': {'fontSize': 13, 'fontWeight': 'bold', 'color': '#EF4444'},
            },
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 508, 'y': 252, 'w': 388, 'h': 228,
                'text': _extract_binding_value(context, 'insight.brand_negative'),
                'dataBinding': 'insight.brand_negative',
                'locked': False,
                'style': {'fontSize': 13, 'color': '{{text_color}}', 'padding': 2},
            },
        ],
    })

    # 6. Creator Performance Matrix
    slides.append({
        'id': _slide_id('creators'),
        'key': 'creators',
        'title': 'Creator Performance',
        'elements': [
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 48, 'y': 32, 'w': 600, 'h': 40,
                'text': '05. Creator Performance Matrix',
                'style': {'fontSize': 26, 'fontWeight': 'bold', 'color': '{{text_color}}'},
            },
            {
                'id': _el_id('table'),
                'type': 'table',
                'x': 48, 'y': 92, 'w': 864, 'h': 260,
                'rows': _extract_binding_value(context, 'table.creators'),
                'dataBinding': 'table.creators',
                'locked': False,
                'style': {'fill': '{{surface_color}}', 'headerFill': '{{primary_color}}', 'color': '{{text_color}}', 'fontSize': 12},
            },
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 48, 'y': 370, 'w': 864, 'h': 126,
                'text': _extract_binding_value(context, 'insight.creator_performance'),
                'dataBinding': 'insight.creator_performance',
                'locked': False,
                'style': {'fontSize': 14, 'color': '{{text_color}}', 'fill': '{{surface_color}}', 'borderRadius': 12, 'padding': 16},
            },
        ],
    })

    # 7. Native vs Campaign Benchmarks
    slides.append({
        'id': _slide_id('benchmarks'),
        'key': 'benchmarks',
        'title': 'Native Benchmarks',
        'elements': [
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 48, 'y': 32, 'w': 680, 'h': 40,
                'text': '06. Native vs. Campaign Benchmarks',
                'style': {'fontSize': 26, 'fontWeight': 'bold', 'color': '{{text_color}}'},
            },
            {
                'id': _el_id('table'),
                'type': 'table',
                'x': 48, 'y': 92, 'w': 440, 'h': 250,
                'rows': _extract_binding_value(context, 'table.benchmarks'),
                'dataBinding': 'table.benchmarks',
                'locked': False,
                'style': {'fill': '{{surface_color}}', 'headerFill': '{{secondary_color}}', 'color': '{{text_color}}', 'fontSize': 12},
            },
            {
                'id': _el_id('chart'),
                'type': 'chart',
                'x': 508, 'y': 92, 'w': 404, 'h': 250,
                'chartKey': 'benchmark_comparison',
                'title': 'Sponsored vs Organic Lift',
                'locked': False,
                'style': {'fill': '{{surface_color}}', 'borderRadius': 12},
            },
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 48, 'y': 360, 'w': 864, 'h': 136,
                'text': _extract_binding_value(context, 'insight.creator_benchmarks'),
                'dataBinding': 'insight.creator_benchmarks',
                'locked': False,
                'style': {'fontSize': 14, 'color': '{{text_color}}', 'fill': '{{surface_color}}', 'borderRadius': 12, 'padding': 16},
            },
        ],
    })

    # 8. Recommendations
    slides.append({
        'id': _slide_id('recommendations'),
        'key': 'recommendations',
        'title': 'Recommendations',
        'elements': [
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 48, 'y': 32, 'w': 600, 'h': 40,
                'text': '07. Strategic Recommendations',
                'style': {'fontSize': 26, 'fontWeight': 'bold', 'color': '{{text_color}}'},
            },
            {
                'id': _el_id('text'),
                'type': 'text',
                'x': 48, 'y': 92, 'w': 864, 'h': 400,
                'text': _extract_binding_value(context, 'list.recommendations'),
                'dataBinding': 'list.recommendations',
                'locked': False,
                'style': {'fontSize': 15, 'color': '{{text_color}}', 'fill': '{{surface_color}}', 'borderRadius': 12, 'padding': 22},
            },
        ],
    })

    return slides


def resolve_deck_with_live_data(slides: List[Dict[str, Any]], context: Dict[str, Any]) -> List[Dict[str, Any]]:
    """
    Refresh data-bound elements from live campaign context unless locked=True.
    Preserves user layout, coordinates, colors, and manually locked text/values.
    """
    resolved = copy.deepcopy(slides or []) if isinstance(slides, list) else []
    for slide in resolved:
        if not isinstance(slide, dict):
            continue
        elements = slide.get('elements')
        if not isinstance(elements, list):
            continue
        for el in elements:
            if not isinstance(el, dict) or el.get('locked'):
                continue
            binding = el.get('dataBinding')
            if not binding:
                continue
            fresh = _extract_binding_value(context, binding)
            if fresh is None:
                continue
            el_type = el.get('type')
            if el_type == 'kpi':
                el['value'] = str(fresh)
            elif el_type == 'table' and isinstance(fresh, list):
                el['rows'] = fresh
            elif el_type == 'text':
                el['text'] = str(fresh)
    return resolved
