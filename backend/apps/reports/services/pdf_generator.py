import logging
import os
from django.conf import settings
from django.template.loader import render_to_string
from django.utils import timezone
from apps.campaigns.models import Campaign, TrackedPost
from apps.reports.models import GeneratedReport

logger = logging.getLogger(__name__)


class PDFReportGenerator:
    @classmethod
    def generate_campaign_pdf_report(cls, campaign_id, user=None):
        """
        Aggregates campaign performance data, renders it to an HTML template,
        and uses WeasyPrint to output a beautifully formatted PDF report.
        """
        try:
            campaign = Campaign.objects.get(pk=campaign_id)
        except Campaign.DoesNotExist:
            logger.error(f"Campaign {campaign_id} not found for PDF report generation.")
            return None

        # 1. Aggregate metrics across all tracked posts in this campaign
        posts = TrackedPost.objects.filter(campaign_inf__campaign=campaign)
        
        total_views = sum(p.views for p in posts)
        total_likes = sum(p.likes for p in posts)
        total_comments = sum(p.comments_count for p in posts)
        total_shares = sum(p.shares for p in posts)
        total_saves = sum(p.saves for p in posts)
        total_retweets = sum(p.retweets for p in posts)
        
        total_engagement = total_likes + total_comments + total_shares + total_saves + total_retweets
        
        # 2. Sentiment Breakdown
        pos_comments = sum(p.sentiment_positive for p in posts)
        neu_comments = sum(p.sentiment_neutral for p in posts)
        neg_comments = sum(p.sentiment_negative for p in posts)
        
        total_comments_sentiment = pos_comments + neu_comments + neg_comments
        if total_comments_sentiment > 0:
            pos_pct = round((pos_comments / total_comments_sentiment) * 100, 1)
            neu_pct = round((neu_comments / total_comments_sentiment) * 100, 1)
            neg_pct = round((neg_comments / total_comments_sentiment) * 100, 1)
        else:
            pos_pct = neu_pct = neg_pct = 0.0

        # Brand sentiment
        brand_pos = sum(p.brand_sentiment_pos for p in posts)
        brand_neg = sum(p.brand_sentiment_neg for p in posts)

        # 3. Influencer table list
        influencers_data = []
        for ci in campaign.campaign_influencers.all():
            inf = ci.influencer
            # Platform details
            followers_count = sum(pm.followers for pm in inf.platform_metrics.all())
            
            # Post stats for this influencer in this campaign
            inf_posts = posts.filter(campaign_inf=ci)
            inf_views = sum(p.views for p in inf_posts)
            inf_eng = sum(p.likes + p.comments_count + p.shares for p in inf_posts)

            influencers_data.append({
                'name': inf.display_name,
                'fee': ci.fee,
                'followers': followers_count,
                'views': inf_views,
                'engagement': inf_eng,
                'centi_score': inf.centi_score,
                'sentiment': inf.sentiment_rating
            })

        # 4. Context for rendering
        context = {
            'campaign': campaign,
            'total_views': total_views,
            'total_engagement': total_engagement,
            'total_likes': total_likes,
            'total_comments': total_comments,
            'pos_comments': pos_comments,
            'neu_comments': neu_comments,
            'neg_comments': neg_comments,
            'pos_pct': pos_pct,
            'neu_pct': neu_pct,
            'neg_pct': neg_pct,
            'brand_pos': brand_pos,
            'brand_neg': brand_neg,
            'influencers': influencers_data,
            'generated_at': timezone.now().strftime('%B %d, %Y at %I:%M %p'),
            'logo_url': getattr(settings, 'MEDIA_URL', '/media/') + 'logo.png'
        }

        # 5. Render HTML string
        html_content = render_to_string('reports/campaign_report.html', context)

        # 6. Compile to PDF using WeasyPrint
        reports_dir = os.path.join(settings.MEDIA_ROOT, 'reports')
        os.makedirs(reports_dir, exist_ok=True)
        
        filename = f"campaign_{campaign.id}_report_{int(timezone.now().timestamp())}.pdf"
        filepath = os.path.join(reports_dir, filename)

        try:
            from weasyprint import HTML
            HTML(string=html_content).write_pdf(filepath)
            
            # 7. Record in DB
            db_report = GeneratedReport.objects.create(
                campaign=campaign,
                report_type=GeneratedReport.ReportTypes.CAMPAIGN_PERFORMANCE,
                file_path=os.path.join('reports', filename),
                generated_by=user
            )
            logger.info(f"Successfully generated PDF report at: {filepath}")
            return db_report

        except Exception as e:
            logger.error(f"WeasyPrint PDF compilation failed: {str(e)}")
            # Fallback to creating a mock text/html file if weasyprint isn't compiled fully
            # (useful for testing on systems with missing pango/harfbuzz)
            mock_filepath = filepath.replace('.pdf', '.html')
            with open(mock_filepath, 'w') as f:
                f.write(html_content)
            
            db_report = GeneratedReport.objects.create(
                campaign=campaign,
                report_type=GeneratedReport.ReportTypes.CAMPAIGN_PERFORMANCE,
                file_path=os.path.join('reports', filename.replace('.pdf', '.html')),
                generated_by=user
            )
            logger.warning(f"Compiled HTML report fallback saved at: {mock_filepath}")
            return db_report
