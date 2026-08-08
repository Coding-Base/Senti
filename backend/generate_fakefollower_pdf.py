import os
from weasyprint import HTML

html_content = """
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Sentimentri — Audience Authenticity Audit Developer Guide</title>
    <style>
        @page {
            size: A4;
            margin: 2cm 1.8cm 2cm 1.8cm;
            @bottom-right {
                content: counter(page) " of " counter(pages);
                font-family: 'Inter', sans-serif;
                font-size: 8pt;
                color: #8E8AA7;
            }
            @bottom-left {
                content: "Sentimentri v2.0 • Audience Authenticity Audit & Quality Guide";
                font-family: 'Inter', sans-serif;
                font-size: 8pt;
                color: #8E8AA7;
            }
        }
        body {
            font-family: 'Inter', sans-serif;
            background-color: #0E0D1B;
            color: #F5F3FF;
            margin: 0;
            padding: 0;
            line-height: 1.6;
        }
        h1, h2, h3, h4 {
            font-family: 'Inter', sans-serif;
            color: #FFFFFF;
            margin-top: 0;
            font-weight: 800;
        }
        .header {
            border-bottom: 2px solid #2A244D;
            padding-bottom: 20px;
            margin-bottom: 25px;
        }
        .logo-tag {
            background: rgba(139, 92, 246, 0.15);
            color: #8B5CF6;
            border: 1px solid rgba(139, 92, 246, 0.3);
            text-transform: uppercase;
            font-size: 8pt;
            font-weight: 800;
            padding: 4px 12px;
            border-radius: 99px;
            display: inline-block;
            margin-bottom: 12px;
            letter-spacing: 1px;
        }
        .title {
            font-size: 24pt;
            font-weight: 900;
            margin: 0;
            letter-spacing: -0.5px;
            color: #FFFFFF;
        }
        .subtitle {
            font-size: 11pt;
            color: #8E8AA7;
            margin: 6px 0 0 0;
            font-weight: 600;
        }
        .intro-box {
            background-color: #131127;
            border: 1px solid #1B182F;
            border-left: 4px solid #8B5CF6;
            padding: 18px;
            border-radius: 8px;
            margin-bottom: 30px;
            font-size: 10pt;
            color: #D1D5DB;
        }
        .section-title {
            font-size: 14pt;
            font-weight: 800;
            color: #C084FC;
            margin-top: 25px;
            margin-bottom: 15px;
            border-bottom: 1px solid #2A244D;
            padding-bottom: 6px;
            page-break-after: avoid;
        }
        .metric-card {
            background-color: #131127;
            border: 1px solid #1B182F;
            border-radius: 10px;
            padding: 20px;
            margin-bottom: 22px;
            page-break-inside: avoid;
        }
        .formula-box {
            background-color: #0E0D1B;
            border: 1px solid rgba(139, 92, 246, 0.15);
            padding: 12px 18px;
            border-radius: 6px;
            font-family: 'Courier New', Courier, monospace;
            font-size: 9pt;
            color: #A7F3D0;
            margin: 12px 0;
        }
        .description {
            font-size: 9.5pt;
            color: #D1D5DB;
            margin: 0 0 12px 0;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            margin: 15px 0;
            font-size: 9pt;
        }
        th {
            background-color: #1A1635;
            color: #C084FC;
            text-align: left;
            padding: 10px;
            font-weight: 700;
            border: 1px solid #2A244D;
        }
        td {
            padding: 10px;
            border: 1px solid #2A244D;
            color: #D1D5DB;
        }
        tr:nth-child(even) td {
            background-color: #100E22;
        }
        .tag {
            font-weight: bold;
            padding: 2px 6px;
            border-radius: 4px;
            font-size: 8pt;
            text-transform: uppercase;
        }
        .tag-critical {
            background-color: rgba(239, 68, 68, 0.15);
            color: #EF4444;
            border: 1px solid rgba(239, 68, 68, 0.3);
        }
        .tag-warning {
            background-color: rgba(245, 158, 11, 0.15);
            color: #F59E0B;
            border: 1px solid rgba(245, 158, 11, 0.3);
        }
        .tag-info {
            background-color: rgba(59, 130, 246, 0.15);
            color: #3B82F6;
            border: 1px solid rgba(59, 130, 246, 0.3);
        }
        .tag-success {
            background-color: rgba(16, 185, 129, 0.15);
            color: #10B981;
            border: 1px solid rgba(16, 185, 129, 0.3);
        }
        .creator-grid {
            margin-top: 15px;
            page-break-inside: avoid;
        }
        .page-break {
            page-break-before: always;
        }
        .highlight {
            color: #8B5CF6;
            font-weight: bold;
        }
    </style>
</head>
<body>
    <div class="header">
        <div class="logo-tag">Sentimentri v2.0 • Security & Audit</div>
        <h1 class="title">Audience Quality & Authenticity Guide</h1>
        <p class="subtitle">Client reference outlining the 5-Signal scoring system, privacy controls, and audit examples.</p>
    </div>

    <div class="intro-box">
        In modern influencer marketing, follower counts alone are a highly unreliable metric. Bot farms, comment pods, and fake follower packages artificially inflate creator profiles. Sentimentri's <strong>Audience Authenticity Engine</strong> runs a rigorous multi-platform audit using five distinct engagement and velocity signals to output a single <strong>Audience Authenticity Score (0-100%)</strong>.
    </div>

    <h2 class="section-title">1. The 5-Signal Scoring Engine</h2>
    <p class="description">
        Rather than relying on basic follower ratios, Sentimentri parses post-level data across all connected profiles to check for automated patterns.
    </p>

    <!-- S1 -->
    <div class="metric-card">
        <span class="logo-tag" style="background: rgba(16, 185, 129, 0.15); color: #10B981; border-color: rgba(16, 185, 129, 0.3);">Signal S1</span>
        <h3 style="margin-top: 5px;">Platform-Specific Engagement Rate (ER) Anomaly (25% Weight)</h3>
        <p class="description">
            Engagement benchmarks vary significantly by platform. A TikTok account naturally commands a higher ER than an X account. Using flat thresholds leads to false positives. We evaluate ER based on platform-specific ranges:
        </p>
        <table>
            <thead>
                <tr>
                    <th>Platform</th>
                    <th>Healthy ER Range</th>
                    <th>Suspiciously Low</th>
                    <th>Suspiciously High</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td><strong>Instagram (IG)</strong></td>
                    <td>1.0% &ndash; 5.0%</td>
                    <td>&lt; 0.5% (ghost follower risk)</td>
                    <td>&gt; 12.0% (bot farm engagement)</td>
                </tr>
                <tr>
                    <td><strong>TikTok (TT)</strong></td>
                    <td>3.0% &ndash; 10.0%</td>
                    <td>&lt; 1.0% (purchased accounts)</td>
                    <td>&gt; 20.0% (automated loops)</td>
                </tr>
                <tr>
                    <td><strong>Twitter/X (X)</strong></td>
                    <td>0.3% &ndash; 2.0%</td>
                    <td>&lt; 0.1% (inactivity)</td>
                    <td>&gt; 8.0% (repost pods)</td>
                </tr>
            </tbody>
        </table>
    </div>

    <!-- S2 -->
    <div class="metric-card">
        <span class="logo-tag" style="background: rgba(59, 130, 246, 0.15); color: #3B82F6; border-color: rgba(59, 130, 246, 0.3);">Signal S2</span>
        <h3 style="margin-top: 5px;">Likes-to-Comments Ratio (LCR) Audit (20% Weight)</h3>
        <p class="description">
            Genuine human followers discuss and ask questions. Bots usually only click "like" because posting comments requires more advanced APIs. Extremely high LCR ratios are highly indicative of paid likes. Conversely, extremely low LCR values signify comment pods.
        </p>
        <div class="formula-box">
            Likes-to-Comments Ratio (LCR) = Average Likes / Average Comments
        </div>
        <table>
            <thead>
                <tr>
                    <th>LCR Range</th>
                    <th>Authenticity Score</th>
                    <th>Diagnosis</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>5 &ndash; 100</td>
                    <td>90 &ndash; 100</td>
                    <td><span class="tag tag-success">Healthy</span> Balanced organic interaction</td>
                </tr>
                <tr>
                    <td>100 &ndash; 200</td>
                    <td>60 &ndash; 89</td>
                    <td><span class="tag tag-info">Slightly Unbalanced</span> Typical of viral media posts</td>
                </tr>
                <tr>
                    <td>200 &ndash; 500</td>
                    <td>20 &ndash; 59</td>
                    <td><span class="tag tag-warning">Suspicious</span> Potential paid like packages</td>
                </tr>
                <tr>
                    <td>&gt; 500 or 0 Comments</td>
                    <td>0 &ndash; 19</td>
                    <td><span class="tag tag-critical">Critical</span> High likelihood of automated bot likes</td>
                </tr>
                <tr>
                    <td>&lt; 2 (with comments &gt; 10)</td>
                    <td>30 &ndash; 50</td>
                    <td><span class="tag tag-warning">Pod Warning</span> Engagement group or chat pods spamming comments</td>
                </tr>
            </tbody>
        </table>
    </div>

    <div class="page-break"></div>

    <!-- S3 -->
    <div class="metric-card">
        <span class="logo-tag" style="background: rgba(245, 158, 11, 0.15); color: #F59E0B; border-color: rgba(245, 158, 11, 0.3);">Signal S3</span>
        <h3 style="margin-top: 5px;">Comment Quality NLP Signal (25% Weight)</h3>
        <p class="description">
            We analyze comment text from the last 10 organic posts. We use natural language processing (NLP) to classify comments. Emoji-only replies ("🔥🔥🔥") or generic remarks ("Nice post!", "Collab?") are flagged as non-substantive.
        </p>
        <div class="formula-box">
            Substantive Ratio = (Substantive Comments / Total Comments) * 100
        </div>
        <ul>
            <li><strong>Substantive Ratio &gt; 60%:</strong> Score 90-100 (Highly communicative audience)</li>
            <li><strong>Substantive Ratio 40% - 60%:</strong> Score 70-89 (Average conversation patterns)</li>
            <li><strong>Substantive Ratio &lt; 20%:</strong> Score 0-39 (Spam/emoji bots dominant)</li>
            <li><strong>Engagement Pod Flags &gt; 30%:</strong> Deducts 20 points instantly (high frequency of pod comment patterns detected).</li>
        </ul>
    </div>

    <!-- S4 -->
    <div class="metric-card">
        <span class="logo-tag" style="background: rgba(239, 68, 68, 0.15); color: #EF4444; border-color: rgba(239, 68, 68, 0.3);">Signal S4</span>
        <h3 style="margin-top: 5px;">Views-to-Followers Activity Index (15% Weight)</h3>
        <p class="description">
            A creator with 1,000,000 followers whose videos average only 2,000 views is exhibiting clear signs of purchased/dormant followers. Real creators always retain a core active reach percentage.
        </p>
        <div class="formula-box">
            Views-to-Followers Ratio (VFR) = (Average Views / Followers) * 100
        </div>
        <ul>
            <li><strong>VFR &gt; 20%:</strong> Score 90-100 (Extremely active audience pool)</li>
            <li><strong>VFR 5% - 10%:</strong> Score 50-69 (Average active reach index)</li>
            <li><strong>VFR &lt; 1%:</strong> Score 0-19 (Ghost / purchased account indicators)</li>
        </ul>
    </div>

    <!-- S5 -->
    <div class="metric-card">
        <span class="logo-tag" style="background: rgba(139, 92, 246, 0.15); color: #8B5CF6; border-color: rgba(139, 92, 246, 0.3);">Signal S5</span>
        <h3 style="margin-top: 5px;">Engagement Consistency Variance (15% Weight)</h3>
        <p class="description">
            Organic engagement is naturally noisy, fluctuating based on content topic, time of day, and algorithm performance. Bot engagement packages are usually purchased for specific posts, leading to extreme, unnatural spikes. We calculate the Coefficient of Variation (CV) across organic benchmarks.
        </p>
        <div class="formula-box">
            CV = Standard Deviation of Engagement / Mean Engagement
        </div>
        <ul>
            <li><strong>CV &lt; 0.3:</strong> Score 90-100 (Consistent community interaction)</li>
            <li><strong>CV 0.3 - 0.6:</strong> Score 70-89 (Healthy content-driven variation)</li>
            <li><strong>CV &gt; 1.0:</strong> Score 0-39 (Extreme, highly irregular spikes indicating bot runs)</li>
        </ul>
    </div>

    <div class="page-break"></div>

    <h2 class="section-title">2. Client Data Safety & Sensitivity Toggle</h2>
    <p class="description">
        Audience authenticity scores are highly sensitive. Falsely accusing an organic creator of having fake followers can damage relations, while failing to spot a bot farm wastes client budgets. 
    </p>
    <div class="metric-card" style="border-left: 4px solid #F59E0B;">
        <h3>The Visibility Gate Control</h3>
        <p class="description">
            To manage this risk, Sentimentri provides a workspace-wide privacy toggle: **"Show Sensitive Scores"**.
        </p>
        <ul>
            <li><strong>Visibility OFF (Default):</strong> Authenticity scores and signals are blurred in the dashboard. Roster cards show <span class="highlight">"Score Hidden 🔒"</span> in neutral grey. This prevents clients or viewers from seeing unverified ratings.</li>
            <li><strong>Visibility ON:</strong> Authenticity scores, signal breakdowns, platform sub-scores, and warning alerts are revealed to authorized team members.</li>
        </ul>
    </div>

    <h2 class="section-title">3. Creator Audit Case Studies</h2>
    <p class="description">
        Below are three representative creator audits illustrating the engine's capability to dissect audience profiles.
    </p>

    <!-- Example 1 -->
    <div class="metric-card" style="border-left: 4px solid #10B981;">
        <span class="tag tag-success" style="float: right;">94% Authentic</span>
        <h3 style="margin: 0 0 10px 0;">Case A: The Organic Creator (Health: Excellent)</h3>
        <p class="description">
            <strong>Creator Profile:</strong> Lifestyle influencer, 120,000 followers.
        </p>
        <table>
            <thead>
                <tr>
                    <th>Signal</th>
                    <th>Value</th>
                    <th>Score</th>
                    <th>Analysis</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td><strong>S1: ER Anomaly</strong></td>
                    <td>3.4% (IG)</td>
                    <td>95/100</td>
                    <td>Well within the healthy 1.0%-5.0% Instagram benchmark.</td>
                </tr>
                <tr>
                    <td><strong>S2: LCR Ratio</strong></td>
                    <td>35.2</td>
                    <td>95/100</td>
                    <td>Healthy interaction distribution (~35 likes per comment).</td>
                </tr>
                <tr>
                    <td><strong>S3: NLP Quality</strong></td>
                    <td>72% Substantive</td>
                    <td>95/100</td>
                    <td>Comments contain context-rich discussions; no pod flags.</td>
                </tr>
                <tr>
                    <td><strong>S4: Views Ratio</strong></td>
                    <td>22.1%</td>
                    <td>95/100</td>
                    <td>Excellent active viewership ratio.</td>
                </tr>
                <tr>
                    <td><strong>S5: CV Variance</strong></td>
                    <td>0.42</td>
                    <td>80/100</td>
                    <td>Normal fluctuation based on video topic performance.</td>
                </tr>
            </tbody>
        </table>
        <div style="font-size: 8.5pt; color: #10B981; font-weight: bold; margin-top: 10px;">
            Recommendation: Approved for high-fee campaign activations. Highly engaged, authentic community.
        </div>
    </div>

    <div class="page-break"></div>

    <!-- Example 2 -->
    <div class="metric-card" style="border-left: 4px solid #EF4444;">
        <span class="tag tag-critical" style="float: right;">28% Authentic</span>
        <h3 style="margin: 0 0 10px 0;">Case B: The Purchased Follower Profile (Health: Critical Bot Risk)</h3>
        <p class="description">
            <strong>Creator Profile:</strong> Tech reviewer, 650,000 followers.
        </p>
        <table>
            <thead>
                <tr>
                    <th>Signal</th>
                    <th>Value</th>
                    <th>Score</th>
                    <th>Analysis</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td><strong>S1: ER Anomaly</strong></td>
                    <td>0.12% (IG)</td>
                    <td>25/100</td>
                    <td><span class="tag tag-critical">Critical</span> ER is far below the 0.5% threshold for 10K+ accounts.</td>
                </tr>
                <tr>
                    <td><strong>S2: LCR Ratio</strong></td>
                    <td>780.0</td>
                    <td>10/100</td>
                    <td><span class="tag tag-critical">Critical</span> Disproportionate likes vs comments. Likelihood of bot farm.</td>
                </tr>
                <tr>
                    <td><strong>S3: NLP Quality</strong></td>
                    <td>8% Substantive</td>
                    <td>20/100</td>
                    <td>92% of comment feed is emoji-only or automated spam.</td>
                </tr>
                <tr>
                    <td><strong>S4: Views Ratio</strong></td>
                    <td>0.45%</td>
                    <td>10/100</td>
                    <td>Huge follower count with near-zero video views.</td>
                </tr>
                <tr>
                    <td><strong>S5: CV Variance</strong></td>
                    <td>1.25</td>
                    <td>20/100</td>
                    <td>Unnatural, massive engagement spikes only on sponsored posts.</td>
                </tr>
            </tbody>
        </table>
        <div style="font-size: 8.5pt; color: #EF4444; font-weight: bold; margin-top: 10px;">
            Risk Alert: 🚨 CRITICAL: Extreme ghost follower presence and inorganic likes detected. Do not activate.
        </div>
    </div>

    <!-- Example 3 -->
    <div class="metric-card" style="border-left: 4px solid #F59E0B;">
        <span class="tag tag-warning" style="float: right;">43% Authentic</span>
        <h3 style="margin: 0 0 10px 0;">Case C: The Comment Pod Participant (Health: Warning)</h3>
        <p class="description">
            <strong>Creator Profile:</strong> Fashion blogger, 45,000 followers.
        </p>
        <table>
            <thead>
                <tr>
                    <th>Signal</th>
                    <th>Value</th>
                    <th>Score</th>
                    <th>Analysis</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td><strong>S1: ER Anomaly</strong></td>
                    <td>1.8% (IG)</td>
                    <td>95/100</td>
                    <td>ER falls inside normal Instagram thresholds.</td>
                </tr>
                <tr>
                    <td><strong>S2: LCR Ratio</strong></td>
                    <td>1.8</td>
                    <td>40/100</td>
                    <td><span class="tag tag-warning">Warning</span> LCR &lt; 2 indicates abnormal comment volume vs likes.</td>
                </tr>
                <tr>
                    <td><strong>S3: NLP Quality</strong></td>
                    <td>35% Substantive</td>
                    <td>35/100</td>
                    <td>Comment pod flags triggered. Reciprocal commenting patterns.</td>
                </tr>
                <tr>
                    <td><strong>S4: Views Ratio</strong></td>
                    <td>4.2%</td>
                    <td>35/100</td>
                    <td>Relatively low viewership for a 45K account.</td>
                </tr>
                <tr>
                    <td><strong>S5: CV Variance</strong></td>
                    <td>0.31</td>
                    <td>80/100</td>
                    <td>Consistent engagement distribution.</td>
                </tr>
            </tbody>
        </table>
        <div style="font-size: 8.5pt; color: #F59E0B; font-weight: bold; margin-top: 10px;">
            Risk Alert: ⚠️ WARNING: Comment pod activity and recurrent reciprocal commenting detected. Proceed with caution.
        </div>
    </div>

</body>
</html>
"""

output_path = "/app/audience_authenticity_guide.pdf"
HTML(string=html_content).write_pdf(output_path)
print("Audience Authenticity PDF generated successfully at:", output_path)
