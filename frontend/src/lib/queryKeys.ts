// sentimetri/frontend/src/lib/queryKeys.ts

export const queryKeys = {
  // Session & Auth
  auth: {
    me: ['auth', 'me'] as const,
    invite: (token: string) => ['auth', 'invite', token] as const,
  },

  // Multi-Tenant Workspaces & Brands
  workspaces: {
    all: ['workspaces'] as const,
    list: () => ['workspaces', 'list'] as const,
    detail: (id: number) => ['workspaces', 'detail', id] as const,
    brands: (workspaceId: number) => ['workspaces', workspaceId, 'brands'] as const,
    members: (workspaceId: number) => ['workspaces', workspaceId, 'members'] as const,
    invitations: (workspaceId: number) => ['workspaces', workspaceId, 'invitations'] as const,
    aiCreditUsage: (workspaceId: number) => ['workspaces', workspaceId, 'ai-credit-usage'] as const,
  },

  // Campaigns Domain
  campaigns: {
    all: ['campaigns'] as const,
    lists: () => ['campaigns', 'list'] as const,
    list: (workspaceId?: number, filters?: Record<string, unknown>) =>
      ['campaigns', 'list', { workspaceId, ...filters }] as const,
    details: () => ['campaigns', 'detail'] as const,
    detail: (id: number | string) => ['campaigns', 'detail', String(id)] as const,
    analytics: (id: number | string) => ['campaigns', 'detail', String(id), 'analytics'] as const,
    comments: (id: number | string, filters?: Record<string, unknown>) =>
      ['campaigns', 'detail', String(id), 'comments', filters ?? {}] as const,
    proposalSummary: (id: number | string) => ['campaigns', 'detail', String(id), 'proposal-summary'] as const,
    sentimentComments: (id: number | string, influencerId: string, sentiment: string) =>
      ['campaigns', 'detail', String(id), 'sentiment-comments', { influencerId, sentiment }] as const,
    comparePost: (postId: number | string) => ['campaigns', 'compare-post', String(postId)] as const,
    report: (id: number | string) => ['campaigns', 'detail', String(id), 'report'] as const,
  },

  // Influencers Domain
  influencers: {
    all: ['influencers'] as const,
    lists: () => ['influencers', 'list'] as const,
    list: (workspaceId?: number, filters?: Record<string, unknown>) =>
      ['influencers', 'list', { workspaceId, ...filters }] as const,
    globalCatalogAll: ['influencers', 'global-catalog'] as const,
    globalCatalog: (workspaceId?: number | null, filters?: Record<string, unknown>) =>
      ['influencers', 'global-catalog', { workspaceId: workspaceId ?? null, ...filters }] as const,
    checkExistingAll: ['influencers', 'check-existing'] as const,
    checkExisting: (
      workspaceId: number | null | undefined,
      ig: string,
      tt: string,
      x: string
    ) => ['influencers', 'check-existing', workspaceId ?? null, ig, tt, x] as const,
    globalHighlight: (globalId: number | null, workspaceId?: number | null) =>
      ['influencers', 'global-highlight', globalId, workspaceId ?? null] as const,
    detail: (id: number | string) => ['influencers', 'detail', String(id)] as const,
    detailScoped: (id: number | string, isGlobal: boolean, workspaceId?: number | null) =>
      ['influencers', isGlobal ? 'global-detail' : 'detail', String(id), { workspaceId: workspaceId ?? null }] as const,
    benchmarks: (id: number | string) => ['influencers', 'detail', String(id), 'benchmarks'] as const,
    benchmarksScoped: (id: number | string, isGlobal: boolean, workspaceId?: number | null) =>
      ['influencers', isGlobal ? 'global-detail' : 'detail', String(id), 'benchmarks', { workspaceId: workspaceId ?? null }] as const,
    history: (id: number | string) => ['influencers', 'detail', String(id), 'history'] as const,
    historyScoped: (id: number | string, isGlobal: boolean, workspaceId?: number | null) =>
      ['influencers', isGlobal ? 'global-detail' : 'detail', String(id), 'history', { workspaceId: workspaceId ?? null }] as const,
    workspaceSettings: (workspaceId?: number | null) =>
      ['influencers', 'workspace-settings', workspaceId ?? null] as const,
    systemAnalytics: ['influencers', 'system-analytics'] as const,
  },

  // Notifications
  notifications: {
    all: ['notifications'] as const,
    list: (workspaceId?: number) => ['notifications', { workspaceId }] as const,
  },

  // Search
  search: {
    all: ['search'] as const,
    global: (query: string, workspaceId?: number | null) =>
      ['search', 'global', { query, workspaceId: workspaceId ?? null }] as const,
  },

  // Reports
  reports: {
    all: ['reports'] as const,
    list: (workspaceId?: number) => ['reports', 'list', { workspaceId }] as const,
    status: (reportId: number | string) => ['reports', 'status', String(reportId)] as const,
  },

  // Admin Portal Domain
  admin: {
    all: ['admin'] as const,
    me: ['admin', 'me'] as const,
    overview: ['admin', 'overview'] as const,
    notifications: ['admin', 'notifications'] as const,
    auditLogs: (filters?: Record<string, unknown>) => ['admin', 'audit-logs', filters] as const,
    campaigns: (filters?: Record<string, unknown>) => ['admin', 'campaigns', filters] as const,
    pipelineCostsOverview: ['admin', 'campaigns', 'pipeline-costs'] as const,
    campaignCosts: (id: string | number) => ['admin', 'campaigns', String(id), 'pipeline-costs'] as const,
    configs: ['admin', 'configs'] as const,
    environment: ['admin', 'system', 'environment'] as const,
    influencers: (filters?: Record<string, unknown>) => ['admin', 'influencers', filters] as const,
    influencerStalenessConfig: ['admin', 'influencers', 'staleness-config'] as const,
    reports: (filters?: Record<string, unknown>) => ['admin', 'reports', filters] as const,
    systemHealth: ['admin', 'system-health'] as const,
    apiSpend: (filters?: Record<string, unknown>) => ['admin', 'api-spend', filters] as const,
    dbStats: ['admin', 'db-stats'] as const,
    errorQueue: (filters?: Record<string, unknown>) => ['admin', 'error-queue', filters] as const,
    metrics: ['admin', 'metrics'] as const,
    celeryMetrics: ['admin', 'metrics', 'celery'] as const,
    performanceMetrics: ['admin', 'metrics', 'performance'] as const,
    polling: (filters?: Record<string, unknown>) => ['admin', 'polling', filters] as const,
    pollingQueue: (filters?: Record<string, unknown>) => ['admin', 'polling', 'queue', filters ?? {}] as const,
    pollingDefaults: ['admin', 'polling', 'defaults'] as const,
    scraperJobs: (filters?: Record<string, unknown>) => ['admin', 'scraper-jobs', filters] as const,
    usersAll: ['admin', 'users'] as const,
    users: (filters?: Record<string, unknown>) => ['admin', 'users', filters] as const,
    invitations: ['admin', 'invitations'] as const,
    userWallet: (userId: number | string) => ['admin', 'users', String(userId), 'wallet'] as const,
    workspaces: (filters?: Record<string, unknown>) => ['admin', 'workspaces', filters] as const,
    invite: (token: string) => ['admin', 'invite', token] as const,
    billing: {
      all: ['admin', 'billing'] as const,
      overview: ['admin', 'billing', 'overview'] as const,
      plans: ['admin', 'billing', 'plans'] as const,
      topupConfig: ['admin', 'billing', 'topup-config'] as const,
      transactionsAll: ['admin', 'billing', 'transactions'] as const,
      transactions: (filters?: Record<string, unknown>) =>
        ['admin', 'billing', 'transactions', filters ?? {}] as const,
      blockedDomainsAll: ['admin', 'billing', 'blocked-domains'] as const,
      blockedDomains: (filters?: Record<string, unknown>) =>
        ['admin', 'billing', 'blocked-domains', filters ?? {}] as const,
      ipBlacklistAll: ['admin', 'billing', 'ip-blacklist'] as const,
      ipBlacklist: (filters?: Record<string, unknown>) =>
        ['admin', 'billing', 'ip-blacklist', filters ?? {}] as const,
    },
  },

  // Public & Authenticated Billing Domain
  billing: {
    all: ['billing'] as const,
    plans: ['billing', 'plans'] as const,
    topupConfig: ['billing', 'topup-config'] as const,
    wallet: ['billing', 'wallet'] as const,
    walletByWorkspace: (workspaceId?: number | null) => ['billing', 'wallet', { workspaceId: workspaceId ?? null }] as const,
    ledgerAll: ['billing', 'ledger'] as const,
    ledger: (filters?: Record<string, unknown>) => ['billing', 'ledger', filters ?? {}] as const,
  },
} as const;

export type QueryKeys = typeof queryKeys;
