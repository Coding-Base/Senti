export interface WalkthroughStep {
  id: string;
  title: string;
  description: string;
  route: string;
  targetSelector?: string;
  requiredTab?: 'proposal' | 'execution' | 'analytics';
  requiredCampaignStatus?: 'PROPOSAL' | 'ACTIVE';
}

export const WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: 'influencer-roster',
    title: '1. Find & Profile Creators',
    description:
      'Search verified creators by niche, tier, or Senti Score—or click "Request creator" to analyze any handle.',
    route: '/influencers',
    targetSelector: '[data-tour="influencer-profile-btn"]',
  },
  {
    id: 'proposal-and-audit',
    title: '2. Build a Proposal & Run AI Audit',
    description:
      'Review projected reach, engagement, and CPE, then run "Generate insights" to audit creator fit before launching.',
    route: '/campaigns/demo',
    targetSelector: '[data-tour="proposal-insights"]',
    requiredTab: 'proposal',
    requiredCampaignStatus: 'PROPOSAL',
  },
  {
    id: 'live-campaign',
    title: '3. Track Live Campaigns & Controls',
    description:
      'Use the header controls to add post links, pause or end monitoring, and watch live sentiment and creator metrics.',
    route: '/campaigns/demo',
    targetSelector: '[data-tour="campaign-header-actions"]',
    requiredTab: 'execution',
    requiredCampaignStatus: 'ACTIVE',
  },
  {
    id: 'reports-export',
    title: '4. Export Reports & CSV Data',
    description:
      'Download client-ready Proposal PDFs, Executive Reports, PowerPoint decks, or raw CSV data from Reports and Export.',
    route: '/reports',
    targetSelector: '[data-tour="reports-export-panel"]',
  },
  {
    id: 'tutorial-hub',
    title: '5. Watch Video Tutorials Anytime',
    description:
      'Explore step-by-step video guides on the Tutorial page to master every workflow at your own pace.',
    route: '/tutorial',
    targetSelector: '[data-tour="tutorial-hub-header"]',
  },
];
