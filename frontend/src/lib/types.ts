export interface User {
  id: number;
  username: string;
  email: string;
  first_name?: string;
  last_name?: string;
  avatar_url?: string;
  role: 'ADMIN' | 'VIEWER';
  is_email_verified?: boolean;
  has_completed_walkthrough?: boolean;
  created_at: string;
}

export interface Workspace {
  id: number;
  name: string;
  type: 'AGENCY' | 'BRAND';
  owner: number;
  created_at: string;
  is_owner?: boolean;
  user_role?: 'OWNER' | 'ADMIN' | 'VIEWER';
  members_count?: number;
  use_llm_sentiment_analysis?: boolean;
  t1_max_age_hours?: number;
  t1_interval_hours?: number;
  t2_max_age_hours?: number;
  t2_interval_hours?: number;
  t3_max_age_hours?: number;
  t3_interval_hours?: number;
  proposal_theme?: string;
  proposal_primary_color?: string;
  proposal_font_style?: string;
  proposal_show_watermark?: boolean;
  report_theme?: string;
  report_primary_color?: string;
  report_font_style?: string;
  report_show_watermark?: boolean;
}

export interface WorkspaceMember {
  id: number;
  user_id: number;
  email: string;
  username: string;
  role: 'ADMIN' | 'VIEWER';
  is_owner: boolean;
  joined_at: string;
}

export interface WorkspaceInvitation {
  id: number;
  workspace: number;
  workspace_name: string;
  email: string;
  role: 'ADMIN' | 'VIEWER';
  status: 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED';
  invited_by_email: string;
  created_at: string;
  expires_at: string;
  accepted_at?: string;
}

export interface AdminInvitation {
  id: number;
  email: string;
  admin_role: 'SUPER_ADMIN' | 'DEVELOPER' | 'SUPPORT';
  status: 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED';
  invited_by_email: string;
  created_at: string;
  expires_at: string;
  accepted_at?: string;
}

export interface GlobalInfluencerSearchResult {
  id: number;
  display_name: string;
  niche?: string;
  avatar_url?: string;
  ig_handle?: string;
  tiktok_handle?: string;
  x_handle?: string;
  senti_score: number;
  centi_score?: number;
  senti_label: string;
  fake_follower_score?: number;
  consistency_score?: number;
  reach_score?: number;
  authenticity_confidence?: string;
  authenticity_risk_flags?: AuthenticityRiskFlag[];
  platform_metrics?: PlatformMetrics[];
  total_followers: number;
  data_freshness: 'fresh' | 'stale' | 'never_scraped';
  is_data_stale?: boolean;
  age_hours?: number | null;
  age_display?: string;
  last_scraped_at?: string | null;
  scrape_in_progress?: boolean;
  is_in_workspace: boolean;
  workspace_influencer_id?: number | null;
}

export interface ExistingInfluencerMatch {
  id: number;
  global_influencer_id: number | null;
  workspace_influencer_id: number | null;
  is_global: boolean;
  display_name: string;
  niche?: string | null;
  avatar_url?: string | null;
  ig_handle?: string | null;
  tiktok_handle?: string | null;
  x_handle?: string | null;
  senti_score: number;
  senti_label: string;
  matched_platforms: string[];
  matched_handles: string[];
  detail_path: string;
  roster_highlight_path: string;
}

export interface CheckExistingInfluencerResponse {
  exists: boolean;
  code?: string;
  detail?: string;
  message?: string;
  existing_influencer: ExistingInfluencerMatch | null;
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
  platform: 'IG' | 'TT' | 'X' | 'INSTAGRAM' | 'TIKTOK' | 'TWITTER' | string;
  platform_display: string;
  followers: number;
  engagement_rate: number;
  avg_views: number;
  avg_likes: number;
  avg_comments: number;
  avg_shares?: number;
  avg_saves?: number;
  avg_reposts?: number;
  aar?: number;
  cr?: number;
  resonance_efficiency?: number;
  raw_api_response?: any;
  fetched_at: string;
}


export interface AuthenticitySignalBreakdown {
  score: number;
  weight: number;
  label: string;
  detail: string;
  grade: string;
}

export interface AuthenticityRiskFlag {
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  code: string;
  message: string;
  platform?: string;
}

export interface AuthenticityBreakdown {
  overall_score: number;
  confidence: 'LOW' | 'MEDIUM' | 'HIGH';
  platform_scores: Record<string, number>;
  signal_breakdown: Record<string, AuthenticitySignalBreakdown>;
  risk_flags: AuthenticityRiskFlag[];
  calculated_at: string;
}

export interface Influencer {
  id: number;
  workspace: number;
  global_influencer?: number | null;
  display_name: string;
  niche?: string;
  avatar_url?: string;
  ig_handle?: string;
  tiktok_handle?: string;
  x_handle?: string;
  senti_score?: number;
  senti_label?: string;
  senti_components?: any;
  centi_score: number;
  sentiment_rating: string;
  fake_follower_score: number;
  authenticity_breakdown?: AuthenticityBreakdown;
  authenticity_confidence?: string;
  authenticity_risk_flags?: AuthenticityRiskFlag[];
  consistency_score: number;
  reach_score: number;
  resonance_efficiency?: number;
  platform_metrics: PlatformMetrics[];
  total_followers?: number;
  created_at: string;
  updated_at: string;
  consecutive_fetch_failures?: number;
  last_successful_fetch_at?: string;
  last_fetch_run_at?: string;
  last_fetch_attempt_at?: string;
  last_fetch_error?: string;
  refresh_queued?: boolean;
  scrape_in_progress?: boolean;
  is_stale?: boolean;
  stale_message?: string;
  age_display?: string;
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
  status: 'MONITORING' | 'ARCHIVED' | 'ERROR';
  polling_tier: 'T1' | 'T2' | 'T3' | 'T4';
  next_poll_at?: string;
  published_at?: string;
  created_at: string;
  last_fetched_at?: string;
  consecutive_fetch_failures?: number;
  last_successful_fetch_at?: string;
  last_fetch_run_at?: string;
  last_fetch_error?: string;
}

export interface CampaignInfluencer {
  id: number;
  campaign: number;
  influencer: Influencer;
  fee: number;
  estimated_reach?: number;
  estimated_views?: number;
  estimated_engagement?: number;
  estimated_aar?: number;
  estimated_cr?: number;
  estimated_re?: number;
  assigned_at: string;
  tracked_posts: TrackedPost[];
  llm_summary?: string;
  llm_public_opinion?: string;
  llm_prediction?: string;
  llm_top_positive_comments?: { author: string; text: string }[];
  llm_top_negative_comments?: { author: string; text: string }[];
  llm_positive_keywords?: string[];
  llm_negative_keywords?: string[];
  execution_llm_summary?: string;
  execution_llm_public_opinion?: string;
  execution_llm_next_steps?: string;
  execution_llm_positive_keywords?: string[];
  execution_llm_negative_keywords?: string[];
}

export interface PaginatedResponse<T> {
  count: number;
  total_pages: number;
  current_page: number;
  page_size: number;
  results: T[];
}

export interface Campaign {
  id: number;
  workspace: number;
  name: string;
  brand: number;
  brand_name: string;
  budget: number;
  currency?: string;
  start_date?: string | null;
  end_date?: string | null;
  goal: string;
  roi_estimate?: number;
  estimated_reach?: number;
  estimated_views?: number;
  estimated_engagement?: number;
  estimated_aar?: number;
  estimated_cr?: number;
  estimated_re?: number;
  estimated_cpe?: number;
  estimated_cpm?: number;
  proposal_approved_at?: string;
  proposal_data?: any;
  status: 'DRAFT' | 'PROPOSAL' | 'APPROVED' | 'ACTIVE' | 'STOPPED' | 'COMPLETED' | 'ARCHIVED';
  campaign_influencers: CampaignInfluencer[];
  llm_summary?: string;
  llm_public_opinion?: string;
  llm_prediction?: string;
  llm_top_positive_comments?: { author: string; text: string }[];
  llm_top_negative_comments?: { author: string; text: string }[];
  llm_positive_keywords?: string[];
  llm_negative_keywords?: string[];
  llm_creators_analysis?: { name: string; qualitative_sentiment: string }[];
  execution_llm_summary?: string;
  execution_llm_public_opinion?: string;
  execution_llm_next_steps?: string;
  execution_llm_positive_keywords?: string[];
  execution_llm_negative_keywords?: string[];
  created_at: string;
}

export interface UpdateCampaignPayload {
  name?: string;
  brand?: number;
  budget?: number;
  currency?: string;
  start_date?: string | null;
  end_date?: string | null;
  goal?: string;
  roi_estimate?: number;
}

export interface UpdateInfluencerFeePayload {
  campaign_influencer_id?: number;
  influencer_id?: number;
  fee: number;
  campaignId?: string | number;
}

export interface CampaignComment {
  id: number;
  author_handle: string;
  text: string;
  sentiment: 'POS' | 'NEU' | 'NEG' | 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';
  emotion_category: string;
  brand_mentioned: boolean;
  brand_sentiment?: string;
  created_at: string | null;
  post_id: number;
  post_url: string;
  platform: string;
  influencer_name: string;
  influencer_id: number;
  influencer_avatar?: string;
}

export interface CreatorCampaignStat {
  id: number;
  display_name: string;
  avatar_url?: string;
  fee: number;
  posts_count: number;
  total_views: number;
  total_likes: number;
  total_comments: number;
  positive_sentiment_count: number;
  negative_sentiment_count: number;
}

export interface CampaignAnalyticsData {
  campaign_id: number;
  campaign_name: string;
  campaign_status: string;
  budget_cap: number;
  budget_used_24h: number;
  budget_pct: number;
  overall_stats: {
    total_influencers: number;
    total_monitoring_posts: number;
    total_completed_jobs: number;
    total_failed_jobs: number;
    total_posts: number;
    sentiment: {
      positive: number;
      neutral: number;
      negative: number;
      total: number;
    };
    brand_perception: {
      positive: number;
      negative: number;
    };
  };
  jobs_logs: {
    id: number;
    entity_type: string;
    entity_name: string;
    provider: string;
    status: string;
    cost_credits: number;
    error_message: string | null;
    created_at: string;
    completed_at: string | null;
  }[];
  active_schedules: {
    id: number;
    creator: string;
    campaign: string;
    platform: string;
    post_url: string;
    last_fetched_at: string | null;
    next_poll_at: string | null;
  }[];
  creators_stats: CreatorCampaignStat[];
}

export interface GeneratedReport {
  id: number;
  campaign?: number;
  report_type: 'CAMPAIGN_PERFORMANCE' | 'INFLUENCER_BENCHMARK' | 'SENTIMENT_ANALYSIS' | 'CAMPAIGN_PROPOSAL' | 'CAMPAIGN_SLIDES_PPTX';
  file_path: string;
  generated_at: string;
  generated_by?: number;
}

export type AdminRole = 'SUPER_ADMIN' | 'DEVELOPER' | 'SUPPORT';

export interface AdminUser {
  id: number;
  username: string;
  email: string;
  role: 'ADMIN' | 'VIEWER';
  is_platform_admin: boolean;
  admin_role: AdminRole;
  is_active: boolean;
  is_staff: boolean;
  is_superuser: boolean;
  is_email_verified?: boolean;
  signup_ip?: string | null;
  credit_balance?: number;
  subscription_status?: 'none' | 'active' | 'cancelled' | 'expired' | 'past_due';
  plan_name?: string | null;
  date_joined: string;
  last_login: string | null;
  owned_workspaces_count: number;
  memberships_count: number;
}

export interface AdminDashboardKPIs {
  total_users: number;
  new_users_week: number;
  total_workspaces: number;
  total_campaigns: number;
  active_campaigns: number;
  proposal_campaigns: number;
  stopped_campaigns: number;
  completed_campaigns: number;
  total_influencers: number;
  monitoring_posts: number;
  error_posts: number;
  total_reports: number;
  total_comments: number;
  budget: {
    used_24h: number;
    cap: number;
    pct: number;
  };
  jobs_24h: {
    total: number;
    done: number;
    fail: number;
    running: number;
  };
}

export interface AdminDashboardData {
  kpis: AdminDashboardKPIs;
  scraper_trend_7d: {
    date: string;
    success: number;
    failed: number;
    cost: number;
  }[];
  recent_failed_jobs: any[];
  recent_audits: AdminAuditLog[];
  unread_notifications: AdminNotification[];
}

export interface AdminNotification {
  id: number;
  title: string;
  message: string;
  category: 'DEV_ALERT' | 'SUPPORT_ALERT' | 'FINANCIAL_ALERT';
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  is_read: boolean;
  created_at: string;
  link?: string;
}

export interface AdminAuditLog {
  id: number;
  admin_email: string;
  admin_username: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'RETRY' | 'CONFIG_CHANGE' | 'LOGIN' | 'EXPORT';
  entity_type: string;
  entity_id: number | null;
  description: string;
  metadata: any;
  ip_address: string | null;
  created_at: string;
}

export interface SystemConfig {
  id: number;
  key: string;
  value: string;
  value_type: 'string' | 'int' | 'float' | 'bool' | 'json';
  description: string;
  is_sensitive: boolean;
  updated_at: string;
  updated_by_email?: string;
}

export interface AdminSystemHealth {
  overall: 'HEALTHY' | 'DEGRADED' | 'CRITICAL';
  timestamp: string;
  database: {
    status: 'HEALTHY' | 'UNHEALTHY' | 'UNKNOWN';
    vendor?: string;
    host?: string;
    name?: string;
    error?: string;
  };
  redis: {
    status: 'HEALTHY' | 'UNHEALTHY' | 'UNKNOWN';
    url?: string;
    used_memory_human?: string;
    error?: string;
  };
  celery: {
    status: 'HEALTHY' | 'WARNING' | 'UNHEALTHY' | 'UNKNOWN';
    worker_count?: number;
    workers?: { name: string; queues: string[] }[];
    error?: string;
    message?: string;
  };
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface TokenResponse {
  access: string;
  refresh: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  role?: 'ADMIN' | 'VIEWER';
  workspace_name: string;
  workspace_type?: 'AGENCY' | 'BRAND';
}

export interface RegisterResponse {
  id: number;
  email: string;
  role: string;
}

// ── Google OAuth types ────────────────────────────────────────────────────────

export interface GoogleAuthResponse {
  access: string;
  refresh: string;
  is_new_user: boolean;
  trial_granted: boolean;
}

export interface GoogleAuthPendingResponse {
  status: 'needs_workspace';
  google_token: string;
  email: string;
  display_name: string;
}

export type GoogleAuthResult = GoogleAuthResponse | GoogleAuthPendingResponse;

export interface GoogleCompleteOnboardingPayload {
  pending_token: string;
  workspace_name: string;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  token: string;
  new_password: string;
}

export interface PasswordResetResponse {
  detail: string;
}


export interface AcceptInvitePayload {
  token: string;
  password?: string;
  full_name?: string;
}

export interface InviteDetails {
  valid: boolean;
  token: string;
  email: string;
  workspace_id: number;
  workspace_name: string;
  workspace_type: string;
  role: string;
  inviter_name: string;
  user_exists: boolean;
  is_current_user: boolean;
  already_member: boolean;
}

export interface AcceptInviteResponse {
  message: string;
  tokens: {
    access: string;
    refresh: string;
  };
  active_workspace_id: number;
  user?: User;
  workspaces?: Workspace[];
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time?: string;
  read: boolean;
  type: 'info' | 'success' | 'alert';
  url?: string;
  created_at?: string;
}

export interface NotificationsResponse {
  unread_count: number;
  results: NotificationItem[];
}

export interface MarkNotificationReadPayload {
  id?: string;
  all_ids?: string[];
}

export interface SearchResultItem {
  id: string | number;
  title: string;
  subtitle: string;
  type: 'campaign' | 'influencer' | 'report' | 'nav';
  url: string;
  badge?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Billing, Plans, Credits & Anti-Abuse Types
// ─────────────────────────────────────────────────────────────────────────────

export interface SubscriptionPlan {
  id: number;
  name: string;
  slug: string;
  description: string;
  price_ngn: string;
  price_usd: string;
  currency: string;
  credits_per_cycle: number;
  cycle_days: number;
  is_free_trial: boolean;
  is_active: boolean;
  sort_order: number;
  price_kobo: number;
}

export interface AdminSubscriptionPlan extends SubscriptionPlan {
  is_archived: boolean;
  paystack_plan_code: string;
  subscriber_count: number;
  created_at: string;
  updated_at: string;
}

export interface CreditTopUpPack {
  id: number;
  name: string;
  credits: number;
  custom_price_kobo?: number | null;
  custom_price_usd_cents?: number | null;
  price_kobo: number;
  price_ngn: string;
  price_usd_cents?: number;
  price_usd?: string;
  sort_order: number;
  is_active: boolean;
}

export interface CreditTopUpConfig {
  id: number;
  rate_per_credit_kobo: number;
  rate_per_credit_usd_cents: number;
  currency: string;
  min_credits: number;
  max_credits: number;
  is_active: boolean;
  packs: CreditTopUpPack[];
  all_packs?: CreditTopUpPack[];
  updated_at: string;
}

export interface UserWallet {
  id: number;
  email: string;
  plan: SubscriptionPlan | null;
  credit_balance: number;
  subscription_credits?: number;
  topup_credits?: number;
  free_trial_claimed: boolean;
  subscription_status: 'none' | 'active' | 'cancelled' | 'expired' | 'past_due';
  current_period_start: string | null;
  current_period_end: string | null;
  cancelled_at: string | null;
  workspace_id?: number | null;
  workspace_name?: string | null;
  is_workspace_owner?: boolean;
  billing_owner_email?: string;
  created_at: string;
  updated_at: string;
}

export interface CreditLedgerEntry {
  id: number;
  entry_type: string;
  entry_type_display: string;
  credits_change: number;
  balance_after: number;
  description: string;
  reference: string;
  metadata: Record<string, any>;
  created_at: string;
}

export interface PaymentTransactionItem {
  id: number;
  reference: string;
  transaction_type: 'subscription' | 'topup';
  transaction_type_display: string;
  amount_kobo: number;
  amount_ngn: string;
  currency: string;
  credits_purchased: number;
  status: 'initialized' | 'pending' | 'success' | 'failed' | 'reversed';
  status_display: string;
  verified_at: string | null;
  created_at: string;
  user_email?: string;
  plan_name?: string | null;
}

export interface AdminUserWalletDetail {
  wallet: UserWallet;
  subscription_credits: number;
  topup_credits: number;
  ledger: CreditLedgerEntry[];
  transactions: PaymentTransactionItem[];
}

export interface AdminBillingOverview {
  total_revenue_kobo: number;
  total_revenue_ngn: string;
  subscription_revenue_ngn: string;
  topup_revenue_ngn: string;
  successful_transactions: number;
  active_paid_subscribers: number;
  total_credits_in_circulation: number;
  blocked_domains_count: number;
  active_ip_bans_count: number;
}

export interface BlockedEmailDomain {
  id: number;
  domain: string;
  reason: string;
  added_by_email: string | null;
  created_at: string;
}

export interface IPBlacklistEntry {
  id: number;
  ip_address: string;
  cidr_range: string;
  reason: string;
  is_active: boolean;
  expires_at: string | null;
  is_expired: boolean;
  added_by_email: string | null;
  created_at: string;
}

export interface PlatformPollingDefaults {
  id: number;
  active_campaign_poll_interval_hours: number;
  t1_max_age_hours: number;
  t1_interval_hours: number;
  t2_max_age_hours: number;
  t2_interval_hours: number;
  t3_max_age_hours: number;
  t3_interval_hours: number;
  updated_at: string;
  updated_by_email: string | null;
}

export interface TutorialVideo {
  id: number;
  title: string;
  youtube_url: string;
  youtube_id: string;
  embed_url: string;
  thumbnail_url: string;
  description: string;
  category: string;
  display_order: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}



