export interface WalkthroughStep {
  id: string;
  chapter: number;
  chapterTitle: string;
  title: string;
  description: string;
  actionHint?: string;
  route: string;
  targetSelector?: string;
  requiredTab?: 'proposal' | 'execution' | 'analytics';
  requiredCampaignStatus?: 'PROPOSAL' | 'ACTIVE';
  requiredView?: 'posts' | 'targets' | 'sentiment' | 'creators' | 'platform' | 'comments';
}

export const WALKTHROUGH_STEPS: WalkthroughStep[] = [
  // Chapter 1: Influencer Profiling
  {
    id: 'influencer-roster',
    chapter: 1,
    chapterTitle: 'Influencer Profiling',
    title: 'Discover & Profile Creators',
    description:
      'Welcome to Senti! Every workflow starts in the Influencer Roster. Here you can search the Global Catalog by niche, tier (Nano to Mega), platform (Instagram, TikTok, X), and Senti Score—or click "Request creator" to profile any handle on demand.',
    actionHint: 'We have pre-loaded a sample creator, Maya Adeyemi (@maya.creates), so you can explore without spending credits.',
    route: '/influencers',
    targetSelector: '[data-tour="influencer-profile-btn"]',
  },
  {
    id: 'influencer-profile',
    chapter: 1,
    chapterTitle: 'Influencer Profiling',
    title: 'Reading Senti Score & Authenticity',
    description:
      'Inside a creator profile, Senti computes their Senti Score (0–100), Authentic Audience % (filtering out bots/pods), Engagement Rate, and historical sentiment. Maya scores 88 (Elite) with 89.4% authentic audience—ideal for a product launch.',
    actionHint: 'Explore the Score trend, Platform profile, and Authenticity tabs, then click Next to use Maya in a campaign.',
    route: '/influencers/demo',
    targetSelector: '[data-tour="influencer-score-card"]',
  },

  // Chapter 2: Creating a Campaign Proposal & AI Proposal Audit
  {
    id: 'campaign-wizard',
    chapter: 2,
    chapterTitle: 'Campaign Proposal & AI Audit',
    title: 'Build a Campaign Proposal',
    description:
      'In the 3-step Campaign Wizard, you define the campaign name, brand, budget, currency, dates, and goals—then select creators from your roster and set their agreed fees. Senti automatically forecasts reach, views, engagement, and CPE/CPM.',
    actionHint: 'We pre-filled "GlowTech Studio Light Launch" with Maya Adeyemi (₦250,000 fee). Click Next to inspect the Proposal.',
    route: '/campaigns/new',
    targetSelector: '[data-tour="campaign-wizard-card"]',
  },
  {
    id: 'proposal-kpis',
    chapter: 2,
    chapterTitle: 'Campaign Proposal & AI Audit',
    title: 'Review Projected KPIs & Roster',
    description:
      'On the Proposal tab, you see combined Estimated Reach (319.2K), Projected Views (285K), Estimated Engagement (19K), and Cost Efficiency (₦18.42 CPE). You can also add/remove creators or adjust agreed fees before sending to the client.',
    route: '/campaigns/demo',
    targetSelector: '[data-tour="proposal-kpis"]',
    requiredTab: 'proposal',
    requiredCampaignStatus: 'PROPOSAL',
  },
  {
    id: 'proposal-ai-audit',
    chapter: 2,
    chapterTitle: 'Campaign Proposal & AI Audit',
    title: 'Run the AI Proposal Audit',
    description:
      'Before pitching a client, click "Generate insights" in the AI proposal analysis panel. Senti audits the creator lineup to forecast public opinion, highlight positive/negative keyword risks, and generate per-creator strategy notes.',
    actionHint: 'Click "Generate insights" on the panel below to see the AI Proposal Audit in action!',
    route: '/campaigns/demo',
    targetSelector: '[data-tour="proposal-insights"]',
    requiredTab: 'proposal',
    requiredCampaignStatus: 'PROPOSAL',
  },
  {
    id: 'proposal-approve',
    chapter: 2,
    chapterTitle: 'Campaign Proposal & AI Audit',
    title: 'Export Proposal PDF & Launch',
    description:
      'You can download a client-ready "Proposal PDF" anytime from the header. Once the client signs off, click "Approve and launch" to transition the campaign into live execution and unlock deliverable tracking.',
    actionHint: 'Try clicking "Proposal PDF" or "Approve and launch" (or click Next to continue).',
    route: '/campaigns/demo',
    targetSelector: '[data-tour="campaign-approve-btn"]',
    requiredTab: 'proposal',
    requiredCampaignStatus: 'PROPOSAL',
  },

  // Chapter 3: Campaign Execution, All Buttons & Live Metrics
  {
    id: 'header-buttons',
    chapter: 3,
    chapterTitle: 'Execution & Campaign Controls',
    title: 'Every Campaign Button Explained',
    description:
      'Once active, the Campaign Header gives you full control: "Edit campaign" updates details; "Executive PDF" compiles the performance report; "Pause/Resume" toggles automatic background polling; "Preview report" opens the interactive deck; "Slide Studio (.pptx)" exports PowerPoint slides; "End campaign" finalizes monitoring; "Add post link" submits creator deliverables; and "More actions" copies the campaign link.',
    route: '/campaigns/demo',
    targetSelector: '[data-tour="campaign-header-actions"]',
    requiredTab: 'execution',
    requiredCampaignStatus: 'ACTIVE',
  },
  {
    id: 'add-post-link',
    chapter: 3,
    chapterTitle: 'Execution & Campaign Controls',
    title: 'Track Deliverables with "Add post link"',
    description:
      'When Maya publishes a sponsored IG Reel, TikTok, or X post, click "Add post link" to submit the URL. Senti immediately ingests views, likes, comments, shares, saves, and runs comment-level sentiment analysis.',
    actionHint: 'Click "Add post link" in the header to simulate adding a 3rd deliverable and watch the metrics update!',
    route: '/campaigns/demo',
    targetSelector: '[data-tour="add-post-btn"]',
    requiredTab: 'execution',
    requiredCampaignStatus: 'ACTIVE',
    requiredView: 'posts',
  },
  {
    id: 'live-metrics-views',
    chapter: 3,
    chapterTitle: 'Execution & Campaign Controls',
    title: 'Watch Live Metrics & Sub-Views',
    description:
      'Use the sub-tabs to inspect "Posts", "Targets vs actual" (projected vs. real delivery), "Sentiment by creator", "Creator performance", "Platform performance", and "Live comments". The top-level "Analytics" tab also shows API credits used and background polling logs.',
    actionHint: 'Switch between the sub-views below to explore live charts and comments.',
    route: '/campaigns/demo',
    targetSelector: '[data-tour="execution-subtabs"]',
    requiredTab: 'execution',
    requiredCampaignStatus: 'ACTIVE',
    requiredView: 'targets',
  },

  // Chapter 4: AI Executive Performance Audit
  {
    id: 'exec-ai-audit',
    chapter: 4,
    chapterTitle: 'AI Executive Audit',
    title: 'Run the AI Executive Performance Audit',
    description:
      'At the end of (or during) a campaign, run the AI Executive Audit on the Live Results tab. Senti synthesizes actual views, sentiment ratios, top audience keywords, and concrete next steps for your executive report.',
    actionHint: 'Click "Run performance audit" in the Performance insights panel to generate the audit.',
    route: '/campaigns/demo',
    targetSelector: '[data-tour="exec-insights"]',
    requiredTab: 'execution',
    requiredCampaignStatus: 'ACTIVE',
    requiredView: 'posts',
  },

  // Chapter 5: Downloading Deliverables
  {
    id: 'campaign-deliverables',
    chapter: 5,
    chapterTitle: 'Downloading Deliverables',
    title: 'Download Executive PDF & Slide Studio (.pptx)',
    description:
      'From the Campaign Header, click "Executive PDF" for a polished PDF report, "Preview report" for a web presentation, or "Slide Studio (.pptx)" to download an editable PowerPoint deck for your client.',
    actionHint: 'Click "Executive PDF" or "Slide Studio (.pptx)" now to download real sample files!',
    route: '/campaigns/demo',
    targetSelector: '[data-tour="campaign-deliverables"]',
    requiredTab: 'execution',
    requiredCampaignStatus: 'ACTIVE',
  },
  {
    id: 'reports-export',
    chapter: 5,
    chapterTitle: 'Downloading Deliverables',
    title: 'Reports Hub & Raw CSV Export',
    description:
      'Finally, the Reports & Export page centralizes all compiled PDFs across campaigns and lets you export raw post-level metrics to CSV for spreadsheets or BI tools. You can replay this walkthrough anytime from Settings → General!',
    actionHint: 'Try clicking "Export CSV" or "Download" on a sample report, then click Finish Tutorial.',
    route: '/reports',
    targetSelector: '[data-tour="reports-export-panel"]',
  },
];
