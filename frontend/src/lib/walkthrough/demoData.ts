import type {
  Campaign,
  CampaignAnalyticsData,
  CampaignComment,
  GeneratedReport,
  GlobalInfluencerSearchResult,
  Influencer,
  PlatformMetrics,
  TrackedPost,
} from '@/lib/types';

export const DEMO_CREATOR_ID = 999001;
export const DEMO_GLOBAL_CREATOR_ID = 999001;
export const DEMO_CAMPAIGN_ID = 999001;
export const DEMO_CAMPAIGN_INF_ID = 999301;

const DEMO_PLATFORM_METRICS: PlatformMetrics[] = [
  {
    id: 999401,
    platform: 'IG',
    platform_display: 'Instagram',
    followers: 142000,
    avg_views: 58000,
    avg_likes: 6100,
    avg_comments: 380,
    avg_shares: 420,
    engagement_rate: 4.5,
    resonance_efficiency: 8.4,
    fetched_at: '2026-12-28T10:00:00Z',
  },
  {
    id: 999402,
    platform: 'TT',
    platform_display: 'TikTok',
    followers: 215000,
    avg_views: 112000,
    avg_likes: 10900,
    avg_comments: 610,
    avg_shares: 1180,
    engagement_rate: 5.1,
    resonance_efficiency: 8.9,
    fetched_at: '2026-12-28T10:00:00Z',
  },
];

export const DEMO_GLOBAL_CREATOR: GlobalInfluencerSearchResult = {
  id: DEMO_GLOBAL_CREATOR_ID,
  display_name: 'Maya Adeyemi (Demo)',
  niche: 'Technology & Lifestyle',
  ig_handle: 'maya.creates',
  tiktok_handle: 'maya.creates',
  x_handle: 'mayacreates',
  avatar_url: '',
  senti_score: 88,
  centi_score: 88,
  senti_label: 'Elite',
  fake_follower_score: 10.6,
  consistency_score: 91,
  reach_score: 87,
  authenticity_confidence: 'High',
  platform_metrics: DEMO_PLATFORM_METRICS,
  total_followers: 357000,
  data_freshness: 'fresh',
  is_data_stale: false,
  is_in_workspace: false,
  workspace_influencer_id: null,
};

export const DEMO_INFLUENCER: Influencer = {
  id: DEMO_CREATOR_ID,
  workspace: 1,
  global_influencer: DEMO_GLOBAL_CREATOR_ID,
  display_name: 'Maya Adeyemi (Demo)',
  niche: 'Technology & Lifestyle',
  ig_handle: 'maya.creates',
  tiktok_handle: 'maya.creates',
  x_handle: 'mayacreates',
  avatar_url: '',
  senti_score: 88,
  centi_score: 88,
  senti_label: 'Elite',
  sentiment_rating: 'Positive',
  fake_follower_score: 10.6,
  consistency_score: 91,
  reach_score: 87,
  resonance_efficiency: 8.6,
  platform_metrics: DEMO_PLATFORM_METRICS,
  total_followers: 357000,
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-28T10:00:00Z',
};

export const DEMO_INFLUENCER_HISTORY = [
  { month: 'Jul', score: 81 },
  { month: 'Aug', score: 83 },
  { month: 'Sep', score: 85 },
  { month: 'Oct', score: 86 },
  { month: 'Nov', score: 87 },
  { month: 'Dec', score: 88 },
];

export const DEMO_INITIAL_POSTS: TrackedPost[] = [
  {
    id: 999101,
    campaign_inf: DEMO_CAMPAIGN_INF_ID,
    platform: 'IG',
    post_url: 'https://www.instagram.com/reel/demo-glowtech-launch/',
    views: 94200,
    likes: 7840,
    comments_count: 412,
    shares: 630,
    saves: 1120,
    retweets: 0,
    watch_time_avg: 18.4,
    sentiment_positive: 325,
    sentiment_neutral: 68,
    sentiment_negative: 19,
    brand_sentiment_pos: 140,
    brand_sentiment_neg: 5,
    status: 'MONITORING',
    polling_tier: 'T1',
    published_at: '2026-12-20T14:00:00Z',
    created_at: '2026-12-20T14:05:00Z',
    last_successful_fetch_at: '2026-12-28T10:00:00Z',
  },
  {
    id: 999102,
    campaign_inf: DEMO_CAMPAIGN_INF_ID,
    platform: 'TT',
    post_url: 'https://www.tiktok.com/@maya.creates/video/demo-glowtech-789',
    views: 168500,
    likes: 14200,
    comments_count: 685,
    shares: 1490,
    saves: 2310,
    retweets: 0,
    watch_time_avg: 24.1,
    sentiment_positive: 548,
    sentiment_neutral: 109,
    sentiment_negative: 28,
    brand_sentiment_pos: 280,
    brand_sentiment_neg: 8,
    status: 'MONITORING',
    polling_tier: 'T1',
    published_at: '2026-12-22T16:30:00Z',
    created_at: '2026-12-22T16:35:00Z',
    last_successful_fetch_at: '2026-12-28T10:00:00Z',
  },
];

export const DEMO_EXTRA_POST: TrackedPost = {
  id: 999103,
  campaign_inf: DEMO_CAMPAIGN_INF_ID,
  platform: 'IG',
  post_url: 'https://www.instagram.com/p/demo-glowtech-setup/',
  views: 61400,
  likes: 5120,
  comments_count: 294,
  shares: 410,
  saves: 890,
  retweets: 0,
  watch_time_avg: 16.2,
  sentiment_positive: 241,
  sentiment_neutral: 42,
  sentiment_negative: 11,
  brand_sentiment_pos: 112,
  brand_sentiment_neg: 3,
  status: 'MONITORING',
  polling_tier: 'T1',
  published_at: '2026-12-26T11:00:00Z',
  created_at: '2026-12-26T11:05:00Z',
  last_successful_fetch_at: '2026-12-28T10:00:00Z',
};

export const DEMO_COMMENTS: CampaignComment[] = [
  {
    id: 999201,
    author_handle: '@daniel.shoots',
    text: 'The color temperature transition is super clean! Just ordered one for my studio.',
    sentiment: 'POSITIVE',
    emotion_category: 'excitement',
    brand_mentioned: true,
    brand_sentiment: 'POSITIVE',
    created_at: '2026-12-22T17:10:00Z',
    post_id: 999102,
    post_url: 'https://www.tiktok.com/@maya.creates/video/demo-glowtech-789',
    platform: 'TT',
    influencer_name: 'Maya Adeyemi (Demo)',
    influencer_id: DEMO_CREATOR_ID,
  },
  {
    id: 999202,
    author_handle: '@tara.vlogs',
    text: 'Does it come with the magnetic diffuser in the box or is that separate?',
    sentiment: 'NEUTRAL',
    emotion_category: 'curiosity',
    brand_mentioned: true,
    brand_sentiment: 'NEUTRAL',
    created_at: '2026-12-20T15:20:00Z',
    post_id: 999101,
    post_url: 'https://www.instagram.com/reel/demo-glowtech-launch/',
    platform: 'IG',
    influencer_name: 'Maya Adeyemi (Demo)',
    influencer_id: DEMO_CREATOR_ID,
  },
  {
    id: 999203,
    author_handle: '@kemi_tech',
    text: 'Maya never misses with creator gear recs. Battery life actually holds up.',
    sentiment: 'POSITIVE',
    emotion_category: 'trust',
    brand_mentioned: true,
    brand_sentiment: 'POSITIVE',
    created_at: '2026-12-23T09:15:00Z',
    post_id: 999102,
    post_url: 'https://www.tiktok.com/@maya.creates/video/demo-glowtech-789',
    platform: 'TT',
    influencer_name: 'Maya Adeyemi (Demo)',
    influencer_id: DEMO_CREATOR_ID,
  },
  {
    id: 999204,
    author_handle: '@sam_edits',
    text: 'Shipping to Abuja took 4 days which felt a bit slow, but the light itself is great.',
    sentiment: 'NEGATIVE',
    emotion_category: 'frustration',
    brand_mentioned: true,
    brand_sentiment: 'NEGATIVE',
    created_at: '2026-12-21T12:40:00Z',
    post_id: 999101,
    post_url: 'https://www.instagram.com/reel/demo-glowtech-launch/',
    platform: 'IG',
    influencer_name: 'Maya Adeyemi (Demo)',
    influencer_id: DEMO_CREATOR_ID,
  },
];

export const DEMO_PROPOSAL_AI = {
  llm_summary:
    'GlowTech Studio Light Launch pairs a high-trust Technology & Lifestyle creator (Maya Adeyemi, Senti Score 88) with strong authentic audience overlap (89.4% AAR). Projected CPE of ₦18.42 outperforms the category benchmark by 24%.',
  llm_public_opinion:
    'Audience sentiment around Maya’s past hardware reviews averages 78% positive, with high purchase-intent questions in comments around battery life and accessories.',
  llm_prediction:
    'Expect 280K–340K organic views across TikTok and Instagram Reels within the first 7 days, with TikTok driving ~62% of total shares and saves.',
  llm_positive_keywords: ['color accuracy', 'portable', 'battery life', 'creator setup', 'worth it'],
  llm_negative_keywords: ['shipping time', 'price point'],
  llm_creators_analysis: [
    {
      name: 'Maya Adeyemi (Demo)',
      qualitative_sentiment:
        'High-retention short-form tutorials with minimal pod/bot inflation; audience responds strongly to hands-on lighting demos.',
    },
  ],
};

export const DEMO_EXEC_AI = {
  execution_llm_summary:
    'Campaign performance exceeded proposal projections: 262.7K+ views (324.1K with the 3rd deliverable), 80.1% positive audience sentiment, and a 9.2% engagement rate across IG Reels and TikTok.',
  execution_llm_public_opinion:
    'Comment analysis shows strong product desirability ("just ordered", "color transition is clean") alongside recurring questions about magnetic diffuser inclusion.',
  execution_llm_next_steps:
    '1. Repurpose the top-performing TikTok tutorial into paid Spark Ads.\n2. Pin a comment clarifying diffuser bundle contents.\n3. Lock Maya for Q1 retainer while CPE remains 26% below benchmark.',
  execution_llm_positive_keywords: ['clean lighting', 'just ordered', 'studio quality', 'battery holds up', 'reliable rec'],
  execution_llm_negative_keywords: ['shipping speed', 'diffuser included?'],
};

export function buildDemoCampaign(opts: {
  status: 'PROPOSAL' | 'ACTIVE' | 'STOPPED' | 'COMPLETED';
  hasAddedPost: boolean;
  hasProposalAudit: boolean;
  hasExecAudit: boolean;
}): Campaign {
  const posts = opts.hasAddedPost ? [...DEMO_INITIAL_POSTS, DEMO_EXTRA_POST] : [...DEMO_INITIAL_POSTS];

  return {
    id: DEMO_CAMPAIGN_ID,
    workspace: 1,
    brand: 1,
    name: 'GlowTech Studio Light Launch (Demo)',
    brand_name: 'GlowTech Labs',
    status: opts.status,
    budget: 350000,
    currency: 'NGN',
    start_date: '2026-12-18',
    end_date: '2026-12-31',
    goal: 'Product Launch & Purchase Intent',
    estimated_reach: 319158,
    estimated_views: 285000,
    estimated_engagement: 19000,
    estimated_aar: 89.4,
    estimated_cpe: 18.42,
    estimated_cpm: 1228.07,
    llm_summary: opts.hasProposalAudit ? DEMO_PROPOSAL_AI.llm_summary : undefined,
    llm_public_opinion: opts.hasProposalAudit ? DEMO_PROPOSAL_AI.llm_public_opinion : undefined,
    llm_prediction: opts.hasProposalAudit ? DEMO_PROPOSAL_AI.llm_prediction : undefined,
    llm_positive_keywords: opts.hasProposalAudit ? DEMO_PROPOSAL_AI.llm_positive_keywords : [],
    llm_negative_keywords: opts.hasProposalAudit ? DEMO_PROPOSAL_AI.llm_negative_keywords : [],
    llm_creators_analysis: opts.hasProposalAudit ? DEMO_PROPOSAL_AI.llm_creators_analysis : [],
    execution_llm_summary: opts.hasExecAudit ? DEMO_EXEC_AI.execution_llm_summary : undefined,
    execution_llm_public_opinion: opts.hasExecAudit ? DEMO_EXEC_AI.execution_llm_public_opinion : undefined,
    execution_llm_next_steps: opts.hasExecAudit ? DEMO_EXEC_AI.execution_llm_next_steps : undefined,
    execution_llm_positive_keywords: opts.hasExecAudit ? DEMO_EXEC_AI.execution_llm_positive_keywords : [],
    execution_llm_negative_keywords: opts.hasExecAudit ? DEMO_EXEC_AI.execution_llm_negative_keywords : [],
    campaign_influencers: [
      {
        id: DEMO_CAMPAIGN_INF_ID,
        campaign: DEMO_CAMPAIGN_ID,
        influencer: DEMO_INFLUENCER,
        fee: 250000,
        assigned_at: '2026-12-18T09:00:00Z',
        tracked_posts: posts,
      },
    ],
    created_at: '2026-12-18T09:00:00Z',
  };
}

export const DEMO_ANALYTICS_DATA: CampaignAnalyticsData = {
  campaign_id: DEMO_CAMPAIGN_ID,
  campaign_name: 'GlowTech Studio Light Launch (Demo)',
  campaign_status: 'ACTIVE',
  budget_cap: 100,
  budget_used_24h: 12.5,
  budget_pct: 12.5,
  active_schedules: [],
  creators_stats: [],
  overall_stats: {
    total_influencers: 1,
    total_completed_jobs: 18,
    total_monitoring_posts: 3,
    total_failed_jobs: 0,
    total_posts: 3,
    sentiment: {
      positive: 1114,
      neutral: 219,
      negative: 58,
      total: 1391,
    },
    brand_perception: {
      positive: 80.1,
      negative: 4.2,
    },
  },
  jobs_logs: [
    {
      id: 401,
      entity_type: 'TrackedPost',
      entity_name: 'TikTok · @maya.creates/video/demo-glowtech-789',
      provider: 'Apify / Sentiment LLM',
      status: 'DONE',
      cost_credits: 4.5,
      error_message: null,
      created_at: '2026-12-28T11:45:00Z',
      completed_at: '2026-12-28T11:45:12Z',
    },
    {
      id: 400,
      entity_type: 'TrackedPost',
      entity_name: 'IG Reel · demo-glowtech-launch',
      provider: 'Apify / Sentiment LLM',
      status: 'DONE',
      cost_credits: 4.0,
      error_message: null,
      created_at: '2026-12-28T09:45:00Z',
      completed_at: '2026-12-28T09:45:09Z',
    },
    {
      id: 399,
      entity_type: 'CommentBatch',
      entity_name: 'Comment Sentiment Batch #12',
      provider: 'DeepSeek V3',
      status: 'DONE',
      cost_credits: 4.0,
      error_message: null,
      created_at: '2026-12-28T07:45:00Z',
      completed_at: '2026-12-28T07:45:05Z',
    },
  ],
};

export const DEMO_REPORTS: GeneratedReport[] = [
  {
    id: 999501,
    campaign: DEMO_CAMPAIGN_ID,
    report_type: 'CAMPAIGN_PROPOSAL',
    file_path: '/reports/999501/download/',
    generated_at: '2026-12-18T10:30:00Z',
  },
  {
    id: 999502,
    campaign: DEMO_CAMPAIGN_ID,
    report_type: 'CAMPAIGN_PERFORMANCE',
    file_path: '/reports/999502/download/',
    generated_at: '2026-12-28T12:15:00Z',
  },
];
