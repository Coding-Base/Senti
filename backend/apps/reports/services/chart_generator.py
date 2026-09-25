import io
import base64
import logging
from collections import OrderedDict

logger = logging.getLogger(__name__)

# Sentimentri Brand Palette
COLORS = {
    'primary': '#059669',       # Emerald green
    'primary_light': '#10b981',
    'primary_dark': '#047857',
    'accent': '#7c3aed',        # Violet accent
    'accent_light': '#8b5cf6',
    'positive': '#10b981',
    'neutral': '#94a3b8',
    'negative': '#ef4444',
    'text_dark': '#1a202c',
    'text_mid': '#4a5568',
    'text_light': '#718096',
    'bg_light': '#f8fafc',
    'bg_card': '#f7fafc',
    'border': '#e2e8f0',
    # Platform colors
    'instagram': '#E1306C',
    'tiktok': '#00f2ea',
    'twitter': '#1DA1F2',
    # Emotion category colors
    'excited': '#f59e0b',
    'happy': '#10b981',
    'curious': '#3b82f6',
    'disappointed': '#f97316',
    'angry': '#ef4444',
    'inspired': '#8b5cf6',
    'neutral_emotion': '#94a3b8',
}


def _fig_to_base64(fig):
    """Convert a matplotlib figure to a base64-encoded PNG string."""
    buf = io.BytesIO()
    fig.savefig(buf, format='png', dpi=150, bbox_inches='tight',
                facecolor=fig.get_facecolor(), edgecolor='none')
    buf.seek(0)
    b64 = base64.b64encode(buf.read()).decode('utf-8')
    buf.close()
    return b64


def _setup_matplotlib():
    """Configure matplotlib for headless server-side rendering."""
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    plt.rcParams.update({
        'font.family': 'sans-serif',
        'font.sans-serif': ['Helvetica Neue', 'Helvetica', 'Arial', 'DejaVu Sans'],
        'font.size': 10,
        'axes.titlesize': 13,
        'axes.labelsize': 10,
        'xtick.labelsize': 9,
        'ytick.labelsize': 9,
        'legend.fontsize': 9,
        'figure.facecolor': 'white',
        'axes.facecolor': 'white',
        'axes.edgecolor': COLORS['border'],
        'axes.grid': True,
        'grid.alpha': 0.3,
        'grid.color': COLORS['border'],
    })
    return plt


class ChartGenerator:
    """Generates server-side charts as base64-encoded PNG images for PDF report embedding."""

    @classmethod
    def generate_engagement_velocity_chart(cls, daily_data):
        """
        Generate a daily engagement line chart across the campaign period.
        
        Args:
            daily_data: dict with keys as date strings (YYYY-MM-DD) and values as dicts
                        with optional keys 'IG', 'TT', 'X', 'total'
        
        Returns:
            base64-encoded PNG string
        """
        plt = _setup_matplotlib()
        
        if not daily_data:
            return cls._generate_empty_chart(plt, "No engagement timeline data available")
        
        sorted_dates = sorted(daily_data.keys())
        
        fig, ax = plt.subplots(figsize=(10, 4))
        fig.set_facecolor('white')
        
        # Plot per-platform lines if data exists
        platforms = {'IG': ('Instagram', COLORS['instagram']), 
                     'TT': ('TikTok', COLORS['tiktok']),
                     'X': ('Twitter/X', COLORS['twitter'])}
        
        has_platform_data = False
        for platform_key, (label, color) in platforms.items():
            values = [daily_data[d].get(platform_key, 0) for d in sorted_dates]
            if any(v > 0 for v in values):
                has_platform_data = True
                ax.plot(range(len(sorted_dates)), values, color=color, 
                        linewidth=2, marker='o', markersize=4, label=label, alpha=0.85)
        
        # Always plot total engagement line
        total_values = [daily_data[d].get('total', 0) for d in sorted_dates]
        ax.plot(range(len(sorted_dates)), total_values, color=COLORS['primary'],
                linewidth=2.5, marker='s', markersize=5, label='Total', zorder=5)
        
        # Fill under total curve
        ax.fill_between(range(len(sorted_dates)), total_values, alpha=0.08, color=COLORS['primary'])
        
        # X-axis labels (show every nth date to avoid crowding)
        n = max(1, len(sorted_dates) // 10)
        tick_positions = list(range(0, len(sorted_dates), n))
        ax.set_xticks(tick_positions)
        ax.set_xticklabels([sorted_dates[i] for i in tick_positions], rotation=45, ha='right')
        
        ax.set_title('Daily Engagement Volume', fontweight='bold', color=COLORS['text_dark'], pad=12)
        ax.set_ylabel('Engagement Actions', color=COLORS['text_mid'])
        ax.legend(loc='upper left', framealpha=0.9, edgecolor=COLORS['border'])
        ax.spines['top'].set_visible(False)
        ax.spines['right'].set_visible(False)
        
        plt.tight_layout()
        b64 = _fig_to_base64(fig)
        plt.close(fig)
        return b64

    @classmethod
    def generate_sentiment_donut_chart(cls, positive, neutral, negative):
        """
        Generate a donut chart showing sentiment distribution.
        
        Returns:
            base64-encoded PNG string
        """
        plt = _setup_matplotlib()
        
        total = positive + neutral + negative
        if total == 0:
            return cls._generate_empty_chart(plt, "No sentiment data available")
        
        fig, ax = plt.subplots(figsize=(5, 5))
        fig.set_facecolor('white')
        
        values = [positive, neutral, negative]
        colors = [COLORS['positive'], COLORS['neutral'], COLORS['negative']]
        labels = [
            f"Positive\n{positive:,} ({round(positive/total*100, 1)}%)",
            f"Neutral\n{neutral:,} ({round(neutral/total*100, 1)}%)",
            f"Negative\n{negative:,} ({round(negative/total*100, 1)}%)"
        ]
        
        wedges, texts = ax.pie(
            values, colors=colors, startangle=90,
            wedgeprops={'width': 0.4, 'edgecolor': 'white', 'linewidth': 2}
        )
        
        # Center text
        ax.text(0, 0.05, f'{total:,}', ha='center', va='center',
                fontsize=22, fontweight='bold', color=COLORS['text_dark'])
        ax.text(0, -0.12, 'TOTAL', ha='center', va='center',
                fontsize=8, color=COLORS['text_light'], fontweight='bold')
        
        # Legend
        ax.legend(wedges, labels, loc='center left', bbox_to_anchor=(1, 0.5),
                  frameon=False, fontsize=10)
        
        ax.set_title('Comment Sentiment Distribution', fontweight='bold',
                      color=COLORS['text_dark'], pad=15, fontsize=13)
        
        plt.tight_layout()
        b64 = _fig_to_base64(fig)
        plt.close(fig)
        return b64

    @classmethod
    def generate_emotion_category_chart(cls, emotion_counts):
        """
        Generate a horizontal bar chart for emotion category distribution.
        
        Args:
            emotion_counts: dict e.g. {'EXCITED': 12, 'HAPPY': 45, 'CURIOUS': 8, ...}
        
        Returns:
            base64-encoded PNG string
        """
        plt = _setup_matplotlib()
        
        if not emotion_counts or all(v == 0 for v in emotion_counts.values()):
            return cls._generate_empty_chart(plt, "No emotion category data available")
        
        emotion_config = OrderedDict([
            ('EXCITED', ('Excited', COLORS['excited'])),
            ('HAPPY', ('Happy', COLORS['happy'])),
            ('CURIOUS', ('Curious', COLORS['curious'])),
            ('INSPIRED', ('Inspired', COLORS['inspired'])),
            ('NEUTRAL', ('Neutral', COLORS['neutral_emotion'])),
            ('DISAPPOINTED', ('Disappointed', COLORS['disappointed'])),
            ('ANGRY', ('Angry', COLORS['angry'])),
        ])
        
        labels = []
        values = []
        colors = []
        for key, (label, color) in emotion_config.items():
            count = emotion_counts.get(key, 0)
            if count > 0:
                labels.append(label)
                values.append(count)
                colors.append(color)
        
        if not values:
            return cls._generate_empty_chart(plt, "No emotion category data available")
        
        fig, ax = plt.subplots(figsize=(8, max(3, len(labels) * 0.6)))
        fig.set_facecolor('white')
        
        y_pos = range(len(labels))
        bars = ax.barh(y_pos, values, color=colors, height=0.6, edgecolor='white', linewidth=0.5)
        
        ax.set_yticks(y_pos)
        ax.set_yticklabels(labels, fontweight='medium', color=COLORS['text_dark'])
        ax.invert_yaxis()
        ax.set_xlabel('Comment Count', color=COLORS['text_mid'])
        ax.set_title('Audience Emotion Breakdown', fontweight='bold',
                      color=COLORS['text_dark'], pad=12)
        ax.spines['top'].set_visible(False)
        ax.spines['right'].set_visible(False)
        
        # Value labels on bars
        for bar, val in zip(bars, values):
            ax.text(bar.get_width() + max(values) * 0.02, bar.get_y() + bar.get_height() / 2,
                    f'{val:,}', va='center', fontsize=9, color=COLORS['text_mid'], fontweight='bold')
        
        plt.tight_layout()
        b64 = _fig_to_base64(fig)
        plt.close(fig)
        return b64

    @classmethod
    def generate_platform_comparison_chart(cls, platform_data):
        """
        Generate a grouped bar chart comparing metrics across platforms.
        
        Args:
            platform_data: list of dicts with keys: 'platform', 'views', 'engagement', 'posts_count'
        
        Returns:
            base64-encoded PNG string
        """
        plt = _setup_matplotlib()
        import numpy as np
        
        if not platform_data:
            return cls._generate_empty_chart(plt, "No platform data available")
        
        fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10, 4))
        fig.set_facecolor('white')
        
        platform_colors = {
            'IG': COLORS['instagram'],
            'TT': COLORS['tiktok'],
            'X': COLORS['twitter']
        }
        platform_labels = {'IG': 'Instagram', 'TT': 'TikTok', 'X': 'Twitter/X'}
        
        names = [platform_labels.get(p['platform'], p['platform']) for p in platform_data]
        colors = [platform_colors.get(p['platform'], COLORS['primary']) for p in platform_data]
        
        # Views chart
        views = [p['views'] for p in platform_data]
        bars1 = ax1.bar(names, views, color=colors, edgecolor='white', linewidth=1, width=0.5)
        ax1.set_title('Views by Platform', fontweight='bold', color=COLORS['text_dark'], pad=10)
        ax1.spines['top'].set_visible(False)
        ax1.spines['right'].set_visible(False)
        for bar, val in zip(bars1, views):
            ax1.text(bar.get_x() + bar.get_width() / 2, bar.get_height(),
                     f'{val:,}', ha='center', va='bottom', fontsize=9, fontweight='bold',
                     color=COLORS['text_mid'])
        
        # Engagement chart
        engagement = [p['engagement'] for p in platform_data]
        bars2 = ax2.bar(names, engagement, color=colors, edgecolor='white', linewidth=1, width=0.5)
        ax2.set_title('Engagement by Platform', fontweight='bold', color=COLORS['text_dark'], pad=10)
        ax2.spines['top'].set_visible(False)
        ax2.spines['right'].set_visible(False)
        for bar, val in zip(bars2, engagement):
            ax2.text(bar.get_x() + bar.get_width() / 2, bar.get_height(),
                     f'{val:,}', ha='center', va='bottom', fontsize=9, fontweight='bold',
                     color=COLORS['text_mid'])
        
        plt.tight_layout()
        b64 = _fig_to_base64(fig)
        plt.close(fig)
        return b64

    @classmethod
    def generate_creator_comparison_chart(cls, creators_data):
        """
        Generate a horizontal bar chart ranking creators by total engagement.
        
        Args:
            creators_data: list of dicts with keys: 'name', 'engagement', 'centi_score'
        
        Returns:
            base64-encoded PNG string
        """
        plt = _setup_matplotlib()
        
        if not creators_data:
            return cls._generate_empty_chart(plt, "No creator data available")
        
        # Sort by engagement descending
        sorted_creators = sorted(creators_data, key=lambda x: x['engagement'], reverse=True)[:15]
        
        fig, ax = plt.subplots(figsize=(9, max(3, len(sorted_creators) * 0.55)))
        fig.set_facecolor('white')
        
        names = [c['name'] for c in sorted_creators]
        engagements = [c['engagement'] for c in sorted_creators]
        centi_scores = [c.get('centi_score', 0) for c in sorted_creators]
        
        y_pos = range(len(names))
        
        # Add alternating row backgrounds
        for i in y_pos:
            if i % 2 == 0:
                ax.axhspan(i - 0.5, i + 0.5, color=COLORS.get('bg_light', '#f8fafc'), zorder=0, alpha=0.6)
                
        # Use brand accent color for all bars
        bar_color = COLORS.get('accent', '#7c3aed')
        
        bars = ax.barh(y_pos, engagements, color=bar_color, height=0.45, 
                       edgecolor='white', linewidth=0, zorder=3)
        
        ax.set_yticks(y_pos)
        ax.set_yticklabels(names, fontweight='medium', color=COLORS['text_dark'], fontsize=10)
        ax.invert_yaxis()
        
        # Remove all borders for cleaner look
        for spine in ax.spines.values():
            spine.set_visible(False)
            
        ax.set_xlabel('Total Engagement', color=COLORS['text_mid'], fontsize=10)
        ax.set_title('Creator Performance Ranking', fontweight='bold',
                      color=COLORS['text_dark'], pad=15, fontsize=14)
        
        # Remove x ticks or style them
        ax.tick_params(axis='both', which='both', length=0)
        
        # Value labels + centi score badges
        max_eng = max(engagements) if engagements else 1
        ax.set_xlim(0, max_eng * 1.35)
        for bar, val, score in zip(bars, engagements, centi_scores):
            label_text = f'{val:,}  (Centi: {score}/100)'
            ax.text(bar.get_width() + max_eng * 0.02, bar.get_y() + bar.get_height() / 2,
                    label_text, va='center', fontsize=9, color=COLORS['text_mid'], fontweight='medium')
        
        plt.tight_layout()
        b64 = _fig_to_base64(fig)
        plt.close(fig)
        return b64

    @classmethod
    def generate_benchmark_comparison_chart(cls, creators_benchmark_data):
        """
        Generate a grouped bar chart comparing sponsored vs organic performance.
        
        Args:
            creators_benchmark_data: list of dicts with keys:
                'name', 'sponsored_eng', 'organic_avg_eng', 'diff_pct'
        
        Returns:
            base64-encoded PNG string
        """
        plt = _setup_matplotlib()
        import numpy as np
        
        if not creators_benchmark_data:
            return cls._generate_empty_chart(plt, "No benchmark comparison data available")
        
        data = creators_benchmark_data[:8]  # Limit to 8 creators for readability
        
        fig, ax = plt.subplots(figsize=(10, 4.5))
        fig.set_facecolor('white')
        
        names = [d['name'] for d in data]
        sponsored = [d['sponsored_eng'] for d in data]
        organic = [d['organic_avg_eng'] for d in data]
        
        x = np.arange(len(names))
        width = 0.35
        
        bars1 = ax.bar(x - width / 2, sponsored, width, label='Campaign (Sponsored)',
                       color=COLORS['accent'], edgecolor='white', linewidth=1)
        bars2 = ax.bar(x + width / 2, organic, width, label='Organic Baseline',
                       color=COLORS['neutral'], edgecolor='white', linewidth=1)
        
        ax.set_xticks(x)
        ax.set_xticklabels(names, rotation=30, ha='right')
        ax.set_ylabel('Total Engagement', color=COLORS['text_mid'])
        ax.set_title('Sponsored vs Organic Engagement Benchmark', fontweight='bold',
                      color=COLORS['text_dark'], pad=12)
        ax.legend(framealpha=0.9, edgecolor=COLORS['border'])
        ax.spines['top'].set_visible(False)
        ax.spines['right'].set_visible(False)
        
        # Diff labels
        for i, d in enumerate(data):
            diff = d.get('diff_pct', 0)
            color = COLORS['positive'] if diff >= 0 else COLORS['negative']
            sign = '+' if diff >= 0 else ''
            y_pos = max(sponsored[i], organic[i])
            ax.text(i, y_pos * 1.03, f'{sign}{diff}%', ha='center', fontsize=8,
                    fontweight='bold', color=color)
        
        plt.tight_layout()
        b64 = _fig_to_base64(fig)
        plt.close(fig)
        return b64

    @classmethod
    def generate_budget_breakdown_chart(cls, influencer_fees):
        """
        Generate a pie chart showing budget allocation across influencers.
        
        Args:
            influencer_fees: list of dicts with keys: 'name', 'fee'
        
        Returns:
            base64-encoded PNG string
        """
        plt = _setup_matplotlib()
        
        if not influencer_fees or all(f['fee'] == 0 for f in influencer_fees):
            return cls._generate_empty_chart(plt, "No budget allocation data available")
        
        # Filter out zero-fee entries
        data = [f for f in influencer_fees if f['fee'] > 0]
        if not data:
            return cls._generate_empty_chart(plt, "No budget allocation data available")
        
        fig, ax = plt.subplots(figsize=(6, 5))
        fig.set_facecolor('white')
        
        names = [d['name'] for d in data]
        fees = [float(d['fee']) for d in data]
        total_fee = sum(fees)
        
        # Generate color palette
        try:
            import matplotlib
            if hasattr(matplotlib, 'colormaps'):
                cmap = matplotlib.colormaps.get_cmap('Set3')
            else:
                cmap = plt.get_cmap('Set3')
        except Exception:
            cmap = plt.get_cmap('tab10')
        colors = [cmap(i % 10) for i in range(len(data))]
        
        labels = [f"{n}\n${f:,.0f} ({f/total_fee*100:.1f}%)" for n, f in zip(names, fees)]
        
        wedges, texts = ax.pie(
            fees, colors=colors, startangle=140,
            wedgeprops={'edgecolor': 'white', 'linewidth': 2}
        )
        
        ax.legend(wedges, labels, loc='center left', bbox_to_anchor=(1, 0.5),
                  frameon=False, fontsize=9)
        ax.set_title('Influencer Fee Allocation', fontweight='bold',
                      color=COLORS['text_dark'], pad=15, fontsize=13)
        
        plt.tight_layout()
        b64 = _fig_to_base64(fig)
        plt.close(fig)
        return b64

    @classmethod
    def generate_sentiment_ratio_bars_chart(cls, creators_sentiment_data):
        """
        Generate a stacked horizontal bar chart showing positive, neutral, negative sentiment ratio per creator.
        """
        plt = _setup_matplotlib()
        
        if not creators_sentiment_data:
            return cls._generate_empty_chart(plt, "No sentiment ratio data available")
            
        fig, ax = plt.subplots(figsize=(9, max(3.3, len(creators_sentiment_data) * 0.65)))
        fig.set_facecolor('white')
        
        names = [c['name'] for c in creators_sentiment_data]
        positives = [c.get('positive', 0) for c in creators_sentiment_data]
        neutrals = [c.get('neutral', 0) for c in creators_sentiment_data]
        negatives = [c.get('negative', 0) for c in creators_sentiment_data]
        
        y_pos = range(len(names))
        
        # Plot stacked bars
        bars_pos = ax.barh(y_pos, positives, label='Positive', color=COLORS['positive'], height=0.55)
        bars_neu = ax.barh(y_pos, neutrals, left=positives, label='Neutral', color=COLORS['neutral'], height=0.55)
        left_neg = [p + n for p, n in zip(positives, neutrals)]
        bars_neg = ax.barh(y_pos, negatives, left=left_neg, label='Negative', color=COLORS['negative'], height=0.55)
        
        ax.set_yticks(y_pos)
        ax.set_yticklabels(names, fontweight='medium', color=COLORS['text_dark'])
        ax.invert_yaxis()
        ax.set_xlabel('Sentiment Percentage (%)', color=COLORS['text_mid'])
        ax.set_xlim(0, 100)
        ax.set_title('Creator Audience Sentiment Ratio', fontweight='bold', color=COLORS['text_dark'], pad=12)
        ax.legend(loc='lower center', bbox_to_anchor=(0.5, -0.25), ncol=3, framealpha=0.9, edgecolor=COLORS['border'])
        ax.spines['top'].set_visible(False)
        ax.spines['right'].set_visible(False)
        
        # Add labels in the middle of bars
        for i, (pos, neu, neg) in enumerate(zip(positives, neutrals, negatives)):
            if pos > 8:
                ax.text(pos / 2, i, f'{int(pos)}%', va='center', ha='center', color='white', fontsize=8, fontweight='bold')
            if neu > 8:
                ax.text(pos + neu / 2, i, f'{int(neu)}%', va='center', ha='center', color='white', fontsize=8, fontweight='bold')
            if neg > 8:
                ax.text(pos + neu + neg / 2, i, f'{int(neg)}%', va='center', ha='center', color='white', fontsize=8, fontweight='bold')
                 
        plt.tight_layout()
        b64 = _fig_to_base64(fig)
        plt.close(fig)
        return b64

    @classmethod
    def generate_native_vs_campaign_chart(cls, influencers_data):
        """
        Creates a grouped bar chart comparing each creator's native (organic) post averages vs their campaign post metrics.
        """
        plt = _setup_matplotlib()
        import numpy as np
        
        if not influencers_data:
            return cls._generate_empty_chart(plt, "No native vs campaign data available")
            
        data = influencers_data[:8]
        
        fig, ax = plt.subplots(figsize=(10, 4.5))
        fig.set_facecolor('white')
        
        names = [d.get('name', 'Unknown') for d in data]
        campaign = []
        organic = []
        diffs = []
        
        for d in data:
            if 'benchmark' in d and isinstance(d['benchmark'], dict):
                bm = d['benchmark']
                organic.append(bm.get('organic_avg_eng', 0))
                campaign.append(bm.get('sponsored_avg_eng', 0))
                diffs.append(bm.get('diff_pct', 0))
            else:
                organic.append(d.get('benchmark.organic_avg_eng', 0))
                campaign.append(d.get('benchmark.sponsored_avg_eng', 0))
                diffs.append(d.get('benchmark.diff_pct', 0))
            
        x = np.arange(len(names))
        width = 0.35
        
        # emerald (#10b981) for campaign, slate (#94a3b8) for organic
        bars_organic = ax.bar(x - width / 2, organic, width, label='Organic Baseline',
                              color='#94a3b8', edgecolor='white', linewidth=1)
        bars_campaign = ax.bar(x + width / 2, campaign, width, label='Campaign Content',
                               color='#10b981', edgecolor='white', linewidth=1)
                               
        ax.set_xticks(x)
        ax.set_xticklabels(names, rotation=30, ha='right')
        ax.set_ylabel('Avg Engagement', color=COLORS['text_mid'])
        ax.set_title('Native vs Campaign Content Performance', fontweight='bold',
                      color=COLORS['text_dark'], pad=12)
        ax.legend(framealpha=0.9, edgecolor=COLORS['border'])
        ax.spines['top'].set_visible(False)
        ax.spines['right'].set_visible(False)
        
        for i, diff in enumerate(diffs):
            color = COLORS['positive'] if diff >= 0 else COLORS['negative']
            sign = '+' if diff > 0 else ''
            y_pos = max(campaign[i], organic[i])
            ax.text(i, y_pos * 1.05, f'{sign}{diff}%', ha='center', fontsize=8,
                    fontweight='bold', color=color)
                    
        plt.tight_layout()
        b64 = _fig_to_base64(fig)
        plt.close(fig)
        return b64

    @classmethod
    def _generate_empty_chart(cls, plt, message):
        """Generate a placeholder chart with a message when no data is available."""
        fig, ax = plt.subplots(figsize=(8, 3))
        fig.set_facecolor('white')
        ax.text(0.5, 0.5, message, ha='center', va='center',
                fontsize=12, color=COLORS['text_light'], style='italic')
        ax.set_xlim(0, 1)
        ax.set_ylim(0, 1)
        ax.axis('off')
        plt.tight_layout()
        b64 = _fig_to_base64(fig)
        plt.close(fig)
        return b64
