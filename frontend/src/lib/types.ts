export interface User {
  id: number;
  username: string;
  email: string;
  role: 'ADMIN' | 'VIEWER';
  created_at: string;
}

export interface Workspace {
  id: number;
  name: string;
  type: 'AGENCY' | 'BRAND';
  owner: number;
  created_at: string;
}

export interface Brand {
  id: number;
  workspace: number;
  name: string;
  logo_url?: string;
  created_at: string;
}

export interface PlatformMetrics {
  id: number;
  platform: 'IG' | 'TT' | 'X';
  platform_display: string;
  followers: number;
  engagement_rate: number;
  avg_views: number;
  avg_likes: number;
  avg_comments: number;
  raw_api_response?: any;
  fetched_at: string;
}


export interface Influencer {
  id: number;
  workspace: number;
  display_name: string;
  niche?: string;
  avatar_url?: string;
  ig_handle?: string;
  tiktok_handle?: string;
  x_handle?: string;
  centi_score: number;
  sentiment_rating: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';
  fake_follower_score: number;
  platform_metrics: PlatformMetrics[];
  total_followers: number;
  created_at: string;
  updated_at: string;
}

export interface TrackedPost {
  id: number;
  campaign_inf: number;
  platform: 'IG' | 'TT' | 'X';
  post_url: string;
  views: number;
  likes: number;
  comments_count: number;
  shares: number;
  saves: number;
  retweets: number;
  watch_time_avg: number;
  sentiment_positive: number;
  sentiment_neutral: number;
  sentiment_negative: number;
  brand_sentiment_pos: number;
  brand_sentiment_neg: number;
  status: 'MONITORING' | 'ARCHIVED';
  polling_tier: 'T1' | 'T2' | 'T3' | 'T4';
  next_poll_at?: string;
  created_at: string;
  last_fetched_at?: string;
}

export interface CampaignInfluencer {
  id: number;
  campaign: number;
  influencer: Influencer;
  fee: number;
  assigned_at: string;
  tracked_posts: TrackedPost[];
}

export interface Campaign {
  id: number;
  workspace: number;
  name: string;
  brand: number;
  brand_name: string;
  budget: number;
  start_date: string;
  end_date: string;
  goal?: string;
  status: 'DRAFT' | 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
  campaign_influencers: CampaignInfluencer[];
  created_at: string;
}

export interface GeneratedReport {
  id: number;
  campaign?: number;
  report_type: 'CAMPAIGN_PERFORMANCE' | 'INFLUENCER_BENCHMARK' | 'SENTIMENT_ANALYSIS';
  file_path: string;
  generated_at: string;
  generated_by?: number;
}
