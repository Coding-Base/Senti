# Migration Plan: Migrating Client Fetch Requests to TanStack React Query (v5)

## 1. Executive Summary & Objectives

### 1.1 Overview
This migration plan details the end-to-end strategy for transitioning all client-side data fetching and mutation logic in the Senti platform (`sentimetri/frontend`) to **TanStack React Query v5** (the latest major version). 

Currently, the application executes network calls via custom wrappers (`api` and `adminApi`) invoked primarily within `useEffect` hooks, lifecycle callbacks, and Zustand stores. This architecture introduces boilerplate state management (`isLoading`, `error`, `data`), lacks request deduplication, creates potential race conditions during rapid user input, and complicates cache invalidation across interdependent views.

### 1.2 Core Objectives
1. **Zero Data Fetching in `useEffect`**: Strict elimination of all HTTP requests inside `useEffect` hooks across every dashboard page, admin view, and component.
2. **Latest TanStack Query Architecture**: Fully leverage modern TanStack React Query v5 features: object-syntax queries, suspense-ready queries, `isPending`/`isFetching` discrimination, mutation garbage collection, and custom hook encapsulation.
3. **Declarative Server State**: Disentangle server state from client UI state, freeing Zustand to focus exclusively on client-only concerns (e.g., sidebar toggling, active session token, UI preferences).
4. **Resilient Caching & Invalidation**: Standardize hierarchical query keys via a unified Query Key Factory matching backend Django endpoints, ensuring instantaneous UI updates, automatic background revalidation, and optimistic mutations where applicable.
5. **No Regressions**: Deliver an incremental, phase-by-phase migration path that keeps the application fully functional at every stage.

---

## 2. Codebase Audit & Current State Analysis

### 2.1 Dependencies & Environment
- **Framework**: Next.js 16.2.10 (App Router), React 19.2.4, TypeScript 5.
- **Current Library**: `@tanstack/react-query` (`^5.62.0`) is present in `package.json`, but no global `QueryClientProvider` is configured in the root layouts.
- **Client Wrappers**:
  - `src/lib/api.ts`: Wraps native `fetch` with token-based authorization (`access_token`) and error handling for the main tenant application.
  - `src/lib/adminApi.ts`: Extends `createApiClient` for `/api/v1/admin` with dedicated credentials (`admin_access_token`).

### 2.2 Inventory of Files Requiring Migration

The audit identified **40 files** directly interacting with `api` or `adminApi`:

#### A. Shell & Global State
| File | Current Fetching Mechanism | Migration Target |
| :--- | :--- | :--- |
| `src/components/layout/DashboardTopBar.tsx` | `useEffect` + `setInterval(30s)` polling `/notifications/`, `useEffect` debounced search for `/campaigns/` and `/influencers/` | `useQuery` with `refetchInterval: 30000`, `useQuery` with debounced search term |
| `src/app/(dashboard)/layout.tsx` | `useEffect` calls `fetchUserAndWorkspaces()` and `fetchBrands()` | Custom query hooks `useCurrentUser()`, `useWorkspaces()`, `useBrands()` |
| `src/stores/authStore.ts` | Imperative API calls inside store (`/auth/me/`, `/auth/workspaces/`) | Keep session token/localStorage in store; move user/workspace server data to React Query; purge cache on `logout()` |
| `src/stores/workspaceStore.ts` | Imperative API calls inside store (`/auth/brands/`) | Replace with `useBrands()` query and `useCreateBrand()` mutation |
| `src/stores/adminAuthStore.ts` | Imperative API calls for admin login/profile | Move profile fetching to `useAdminProfile()` query; purge cache on `logout()` |

#### B. User Dashboard & Tenant Features
| Area / Page | Current Pattern | Target Custom Hooks |
| :--- | :--- | :--- |
| `src/app/(dashboard)/dashboard/page.tsx` | `useEffect` calling `Promise.allSettled` for `/campaigns/` and `/influencers/` | `useCampaigns()`, `useInfluencers()` |
| `src/app/(dashboard)/campaigns/page.tsx` | `useEffect` with `fetchCampaigns` callback, manual pagination & filter state | `useCampaigns(filters)` with `keepPreviousData` (placeholderData) |
| `src/app/(dashboard)/campaigns/new/page.tsx` | Imperative `api.post` and `api.get` for brand & influencer selection | `useCreateCampaign()` mutation, `useInfluencers()` |
| `src/app/(dashboard)/campaigns/[id]/page.tsx` | Heavy sub-component orchestration | Consumes decomposed campaign query hooks |
| `src/app/(dashboard)/campaigns/[id]/useCampaignDetail.ts` | **776-line hook** with multiple `useEffect` triggers (`loadCampaign`, `loadCampaignAnalytics`, comment fetches, mutation handlers) | Decompose into `useCampaign(id)`, `useCampaignAnalytics(id)`, `useCampaignComments(id)`, and specific mutation hooks |
| `src/app/(dashboard)/campaigns/[id]/report-preview/page.tsx` | `useEffect` fetching report details and preview data | `useCampaignReport(id)` |
| `src/app/(dashboard)/influencers/page.tsx` | `useEffect` fetching `/influencers/`, manual bulk update states | `useInfluencers()`, `useRecalculateInfluencer()` |
| `src/app/(dashboard)/influencers/[id]/page.tsx` | `useEffect` fetching influencer metrics, manual post refresh handlers | `useInfluencer(id)`, `useRefreshInfluencerMetrics()` |
| `src/app/(dashboard)/analytics/page.tsx` | `useEffect` fetching `/influencers/system/analytics/` | `useSystemAnalytics()` |
| `src/app/(dashboard)/reports/page.tsx` | `useEffect` fetching generated reports list | `useReports()`, `useGenerateReport()` |
| `src/app/(dashboard)/settings/page.tsx` | `useEffect` loading workspace & brand settings | `useWorkspaceSettings()`, `useUpdateWorkspace()` |
| `src/app/(dashboard)/settings/members/page.tsx` | `useEffect` loading workspace members and invite links | `useWorkspaceMembers()`, `useInviteMember()` |
| `src/app/(dashboard)/profile/page.tsx` | `useEffect` loading user profile details | `useCurrentUser()` |

#### C. Authentication & Onboarding
| Page | Current Pattern | Target Custom Hooks |
| :--- | :--- | :--- |
| `src/app/(auth)/login/page.tsx` | Form submit calling `api.post('/auth/token/')` | `useLogin()` mutation |
| `src/app/(auth)/register/page.tsx` | Form submit calling `api.post('/auth/register/')` | `useRegister()` mutation |
| `src/app/(auth)/invite/accept/page.tsx` | `useEffect` fetching invite metadata, form submit accepting invite | `useInviteDetails(token)`, `useAcceptInvite()` mutation |

#### D. Admin Command Center (`adminApi`)
| Page / Component | Current Pattern | Target Custom Hooks |
| :--- | :--- | :--- |
| `src/components/admin/AdminHeader.tsx` | `useEffect` fetching system status/alerts | `useAdminSystemStatus()` |
| `src/app/admin/page.tsx` | `useEffect` calling `/admin/dashboard/overview/` | `useAdminOverview()` |
| `src/app/admin/audit-logs/page.tsx` | `useEffect` with filter/search loading `/admin/audit-logs/` | `useAdminAuditLogs(filters)` |
| `src/app/admin/campaigns/page.tsx` | `useEffect` loading all tenant campaigns | `useAdminCampaigns(filters)` |
| `src/app/admin/campaigns/[id]/costs/page.tsx` | `useEffect` fetching campaign operational costs | `useAdminCampaignCosts(id)` |
| `src/app/admin/config/page.tsx` | `useEffect` loading platform feature flags/configs | `useAdminConfigs()`, `useUpdateAdminConfig()` |
| `src/app/admin/influencers/page.tsx` | `useEffect` loading global influencer directory | `useAdminInfluencers(filters)` |
| `src/app/admin/reports/page.tsx` | `useEffect` loading global reports | `useAdminReports()` |
| `src/app/admin/system/page.tsx` | `useEffect` loading system health | `useAdminSystemHealth()` |
| `src/app/admin/system/api-spend/page.tsx` | `useEffect` loading API consumption metrics | `useAdminApiSpend()` |
| `src/app/admin/system/db-stats/page.tsx` | `useEffect` loading database stats | `useAdminDbStats()` |
| `src/app/admin/system/error-queue/page.tsx` | `useEffect` loading failed worker jobs/errors | `useAdminErrorQueue()`, `useRetryJob()` |
| `src/app/admin/system/metrics/page.tsx` | `useEffect` loading system prometheus/performance metrics | `useAdminMetrics()` |
| `src/app/admin/system/polling/page.tsx` | `useEffect` loading polling queue statuses | `useAdminPollingStatus()` |
| `src/app/admin/system/scraper-jobs/page.tsx` | `useEffect` loading scraper tasks | `useAdminScraperJobs()` |
| `src/app/admin/users/page.tsx` | `useEffect` loading user administration table | `useAdminUsers()`, `useAdminUpdateUser()` |
| `src/app/admin/workspaces/page.tsx` | `useEffect` loading all tenant workspaces | `useAdminWorkspaces()` |
| `src/app/admin/login/page.tsx` & `register/page.tsx` | Form submit calling `adminApi.post` | `useAdminLogin()`, `useAdminRegister()` |
| `src/app/admin/invite/accept/page.tsx` | `useEffect` verifying invite token | `useAdminInviteDetails()`, `useAdminAcceptInvite()` |

---

## 3. Strict Rules: Eliminating `useEffect` Data Fetching

### 3.1 Architectural Principles
1. **Zero HTTP Calls in `useEffect`**: Under no circumstances should `api.*`, `adminApi.*`, or `fetch()` be executed inside a `useEffect` callback.
2. **Declarative Reads via `useQuery`**:
   - Queries automatically execute when their component mounts.
   - Use the `enabled` option to conditionally delay execution until required parameters (such as `activeWorkspace?.id` or `id`) are available.
3. **Imperative Writes via `useMutation`**:
   - Form submissions, button clicks, and user triggers must invoke `mutation.mutate()` or `mutation.mutateAsync()`.
   - Never set a state flag in a click handler only to trigger a `useEffect` that executes a request.
4. **Polling via `refetchInterval`**:
   - Replace `setInterval` / `clearInterval` in `useEffect` with `refetchInterval` (with `refetchIntervalInBackground: false` and error pause protection).
5. **No Local State Mirroring**:
   - Eliminate duplicated state such as `const [data, setData] = useState(...)`, `const [isLoading, setIsLoading] = useState(true)`, and `const [error, setError] = useState(...)`.
   - Consume `data`, `isPending`, `isFetching`, and `error` directly from the query hook.

### 3.2 Anti-Pattern vs. Modern Pattern Guide

#### Pattern A: Initial Data Fetch Dependent on Active Workspace
* **Anti-Pattern (Current)**:
  ```typescript
  // ❌ BAD: Manual lifecycle management, state synchronization issues
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadInfluencers = async () => {
    if (!activeWorkspace) return;
    try {
      setIsLoading(true);
      const data = await api.get('/influencers/', { params: { workspace_id: activeWorkspace.id } });
      setInfluencers(data);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadInfluencers();
  }, [activeWorkspace]);
  ```
* **Modern Pattern (React Query v5)**:
  ```typescript
  // ✅ GOOD: Declarative, auto-cached, deduped, zero useEffect
  const { data: influencers = [], isPending, error } = useQuery({
    queryKey: queryKeys.influencers.list(activeWorkspace?.id),
    queryFn: () => api.get<Influencer[]>('/influencers/', { params: { workspace_id: activeWorkspace!.id } }),
    enabled: Boolean(activeWorkspace?.id),
  });
  ```

#### Pattern B: Filtered & Paginated Fetching
* **Anti-Pattern (Current)**:
  ```typescript
  // ❌ BAD: Re-fetching through useEffect with complex useCallback dependencies
  const fetchCampaigns = useCallback(async () => {
    if (!activeWorkspace) return;
    setIsLoading(true);
    const res = await api.get('/campaigns/', { params: { page, status: filter } });
    setCampaigns(res.results);
    setIsLoading(false);
  }, [activeWorkspace, page, filter]);

  useEffect(() => {
    fetchCampaigns();
  }, [fetchCampaigns]);
  ```
* **Modern Pattern (React Query v5)**:
  ```typescript
  // ✅ GOOD: Query key drives caching and re-fetching automatically
  const { data, isPending, isPlaceholderData } = useQuery({
    queryKey: queryKeys.campaigns.list(activeWorkspace?.id, { page, filter }),
    queryFn: () => api.get<PaginatedResponse<Campaign>>('/campaigns/', {
      params: { workspace_id: activeWorkspace!.id, page, status: filter }
    }),
    enabled: Boolean(activeWorkspace?.id),
    placeholderData: keepPreviousData, // Smooth pagination transition without layout shift
  });
  ```

#### Pattern C: Periodic Polling with Authentication & Error Safeguards
* **Anti-Pattern (Current)**:
  ```typescript
  // ❌ BAD: Manual interval setup prone to memory leaks and background battery drain
  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 30000);
    return () => clearInterval(timer);
  }, []);
  ```
* **Modern Pattern (React Query v5)**:
  ```typescript
  // ✅ GOOD: Built-in polling with tab visibility, auth check, and error pause
  const token = useAuthStore((s) => s.token);
  const { data: notifications } = useQuery({
    queryKey: queryKeys.notifications.all,
    queryFn: () => api.get<NotificationResponse>('/notifications/'),
    enabled: Boolean(token),
    refetchInterval: (query) => (query.state.error ? false : 30000),
    refetchIntervalInBackground: false,
    meta: { suppressGlobalError: true },
  });
  ```

#### Pattern D: Mutations with Cache Invalidation (Matching Real Django Endpoints)
* **Anti-Pattern (Current)**:
  ```typescript
  // ❌ BAD: Imperative fetch triggered after mutation with manual loading flags
  const [isSubmitting, setIsSubmitting] = useState(false);
  const handleStopCampaign = async () => {
    setIsSubmitting(true);
    await api.post(`/campaigns/${id}/stop/`);
    await loadCampaign(); // Imperative manual refetch
    setIsSubmitting(false);
  };
  ```
* **Modern Pattern (React Query v5)**:
  ```typescript
  // ✅ GOOD: Automated mutation lifecycle with precise cache invalidation
  const queryClient = useQueryClient();
  const stopCampaignMutation = useMutation({
    mutationFn: () => api.post(`/campaigns/${id}/stop/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.lists() });
      toast.success('Campaign stopped successfully');
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Failed to stop campaign');
    },
  });
  ```

---

## 4. Architecture & Foundation Setup (Phase 1)

### 4.1 Update & Verify Dependencies
Verify and pin the latest stable TanStack Query and Devtools packages in `sentimetri/frontend/package.json`:
```bash
npm install @tanstack/react-query@^5.62.0
npm install --save-dev @tanstack/react-query-devtools@^5.62.0
```

### 4.2 Query Client Factory & Next.js App Router Provider
Next.js App Router renders components across both server and client environments. To prevent cache leakage between concurrent requests on the server while maintaining a persistent cache on the client, implement the recommended singleton factory with dynamic, tree-shaken devtools:

**Create `src/providers/QueryProvider.tsx`**:
```typescript
'use client';

import React from 'react';
import {
  QueryClient,
  QueryClientProvider,
  QueryCache,
  MutationCache,
  isServer,
} from '@tanstack/react-query';
import { toast } from '@/lib/toast';

// Module augmentation for type-safe query/mutation meta
declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: {
      suppressGlobalError?: boolean;
      errorMessage?: string;
    };
    mutationMeta: {
      suppressGlobalError?: boolean;
      errorMessage?: string;
    };
  }
}

// Lazy-load DevTools strictly in development - eliminates production bundle bloat and build failures
const ReactQueryDevtools =
  process.env.NODE_ENV === 'development'
    ? React.lazy(() =>
        import('@tanstack/react-query-devtools').then((mod) => ({
          default: mod.ReactQueryDevtools,
        }))
      )
    : () => null;

function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) return false;
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    // Do not retry 401 (handled by redirect), 403, or 404
    if (msg.includes('401') || msg.includes('unauthorized') || msg.includes('session expired')) return false;
    if (msg.includes('403') || msg.includes('permission') || msg.includes('forbidden')) return false;
    if (msg.includes('404') || msg.includes('not found')) return false;
  }
  return true;
}

function makeQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        // Guard against SSR execution to prevent hydration mismatch
        if (isServer) return;
        if (query.meta?.suppressGlobalError) return;
        // Suppress toasts for 401s handled by redirect
        if (error.message?.includes('Session expired') || error.message?.includes('401')) return;
        toast.error(query.meta?.errorMessage || error.message || 'An error occurred while fetching data.');
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        if (isServer) return;
        if (mutation.meta?.suppressGlobalError) return;
        if (error.message?.includes('Session expired') || error.message?.includes('401')) return;
        toast.error(mutation.meta?.errorMessage || error.message || 'Action failed. Please try again.');
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        gcTime: 5 * 60 * 1000,
        retry: shouldRetry,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
      },
      mutations: {
        retry: 0,
        networkMode: 'always', // Fail fast when offline for immediate feedback
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined = undefined;

export function getQueryClient(): QueryClient {
  if (isServer) {
    return makeQueryClient();
  }
  if (!browserQueryClient) {
    browserQueryClient = makeQueryClient();
  }
  return browserQueryClient;
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {process.env.NODE_ENV === 'development' && (
        <React.Suspense fallback={null}>
          <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-right" />
        </React.Suspense>
      )}
    </QueryClientProvider>
  );
}
```

### 4.3 Root Layout Integration
Integrate `QueryProvider` into `src/app/layout.tsx` so all client components inherit the client:
```tsx
// src/app/layout.tsx
import { QueryProvider } from "@/providers/QueryProvider";
import { MuiProviders } from "@/components/ui/MuiProviders";
import { ToastContainer } from "@/components/ui/Toast";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-[var(--bg)] text-[var(--text)] transition-colors">
        <QueryProvider>
          <MuiProviders>
            {children}
            <ToastContainer />
          </MuiProviders>
        </QueryProvider>
      </body>
    </html>
  );
}
```

### 4.4 Centralized Query Key Factory
Create `src/lib/queryKeys.ts` aligning with all backend Django routes:

```typescript
// src/lib/queryKeys.ts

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
    comments: (id: number | string) => ['campaigns', 'detail', String(id), 'comments'] as const,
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
    detail: (id: number | string) => ['influencers', 'detail', String(id)] as const,
    systemAnalytics: ['influencers', 'system-analytics'] as const,
  },

  // Notifications
  notifications: {
    all: ['notifications'] as const,
    list: (workspaceId?: number) => ['notifications', { workspaceId }] as const,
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
    influencers: (filters?: Record<string, unknown>) => ['admin', 'influencers', filters] as const,
    reports: ['admin', 'reports'] as const,
    systemHealth: ['admin', 'system-health'] as const,
    apiSpend: ['admin', 'api-spend'] as const,
    dbStats: ['admin', 'db-stats'] as const,
    errorQueue: (filters?: Record<string, unknown>) => ['admin', 'error-queue', filters] as const,
    metrics: ['admin', 'metrics'] as const,
    polling: ['admin', 'polling'] as const,
    scraperJobs: ['admin', 'scraper-jobs'] as const,
    users: (filters?: Record<string, unknown>) => ['admin', 'users', filters] as const,
    workspaces: ['admin', 'workspaces'] as const,
    invite: (token: string) => ['admin', 'invite', token] as const,
  },
} as const;
```

---

## 5. Domain-by-Domain Migration Roadmap

### Phase 2: Authentication, Workspace & Shell Layer

#### 2.1 Refactor `authStore.ts` & `workspaceStore.ts`
- Delegate server data fetching (`/auth/me/`, `/auth/workspaces/`, `/auth/brands/`) to React Query hooks.
- Keep only session token and active ID pointers in Zustand: `token`, `activeWorkspaceId`, `activeBrandId`.
- In `logout()`: invoke `getQueryClient().clear()` to purge in-memory cache.

#### 2.2 Refactor `DashboardLayout.tsx`
- Remove `useEffect(() => { fetchUserAndWorkspaces(); }, [])`.
- Directly consume `useCurrentUser()` and `useUserWorkspaces()`.

#### 2.3 Refactor `DashboardTopBar.tsx`
- **Notifications Polling**:
  ```typescript
  const token = useAuthStore((s) => s.token);
  const { data: notificationData } = useQuery({
    queryKey: queryKeys.notifications.all,
    queryFn: () => api.get<{ unread_count: number; results: NotificationItem[] }>('/notifications/'),
    enabled: Boolean(token),
    refetchInterval: (query) => (query.state.error ? false : 30000),
    refetchIntervalInBackground: false,
    meta: { suppressGlobalError: true },
  });
  ```
- **Mark as Read Mutation (Matching Django Backend)**:
  ```typescript
  const markReadMutation = useMutation({
    mutationFn: (id: string) => api.post('/notifications/', { id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
  });
  ```

---

### Phase 3: Core Dashboard & Campaigns Domain

#### 3.1 Refactor `src/app/(dashboard)/dashboard/page.tsx`
- Replace `Promise.allSettled` in `useEffect` with independent parallel queries for `useCampaigns()` and `useInfluencers()`.

#### 3.2 Refactor `src/app/(dashboard)/campaigns/page.tsx`
- Replace `fetchCampaigns` and `useEffect` with a query hook:
  ```typescript
  const { data, isPending, isPlaceholderData } = useQuery({
    queryKey: queryKeys.campaigns.list(activeWorkspace?.id, { page, pageSize, search, statusFilter, startDate, endDate }),
    queryFn: () => api.get<PaginatedResponse<Campaign>>('/campaigns/', {
      params: {
        workspace_id: activeWorkspace!.id,
        page,
        page_size: pageSize,
        search: search.trim() || undefined,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      }
    }),
    enabled: Boolean(activeWorkspace?.id),
    placeholderData: keepPreviousData,
  });
  ```

#### 3.3 Complete Decomposition of `useCampaignDetail.ts`
Break the 776-line hook into modular hooks matching exact Django endpoints:
1. `useCampaign(id)`: `GET /campaigns/${id}/`
2. `useCampaignAnalytics(id, isAnalyticsTab)`: `GET /campaigns/${id}/analytics/`
3. `useCampaignComments(id)`: `GET /campaigns/${id}/recent_comments/`
4. `useCampaignProposalSummary(id)`: `GET /campaigns/${id}/proposal_summary/`
5. `useCampaignSentimentComments(id, influencerId, sentiment)`: `GET /campaigns/${id}/influencer_sentiment_comments/`
6. `useCampaignMutations(id)`:
   - `approveProposalMutation`: `POST /campaigns/${id}/approve/`
   - `stopCampaignMutation`: `POST /campaigns/${id}/stop/`
   - `restartCampaignMutation`: `POST /campaigns/${id}/restart/`
   - `saveProposalMutation`: `PATCH /campaigns/${id}/`
   - `capturePostLinkMutation`: `POST /campaigns/${id}/capture_link/`
   - `updateCampaignInsightsMutation`: `PATCH /campaigns/${id}/`

---

### Phase 4: Influencers, Analytics, Reports & Settings
- **Influencers**: `useInfluencers(workspaceId, filters)`, `useInfluencer(id)`, `useCreateInfluencer()`, `useRecalculateInfluencer(id)`.
- **System Analytics**: `useSystemAnalytics()` (`GET /influencers/system/analytics/`).
- **Reports**: `useReports(workspaceId)`, `useGenerateReport()`, `useReportStatus(reportId)`.
- **Settings**: `useWorkspaceSettings()`, `useWorkspaceMembers()`, `useInviteMember()`.

---

### Phase 5: Admin Command Center (`adminApi`)
Migrate all 14 admin pages using `queryKeys.admin` factory and `adminApi`.

---

## 6. Global Error Handling, Loading States & Cache Invalidation

### 6.1 Toast Helper & Error Boundary
Create `src/lib/toast.ts` with 2-second message deduplication to eliminate duplicate toasts between component handlers and global cache callbacks.

### 6.2 Standardized Cache Invalidation Matrix (Matching Real Endpoints)

| Action / Mutation | Exact API Endpoint | Invalidated Query Keys | Rationale |
| :--- | :--- | :--- | :--- |
| `approveProposal` | `POST /campaigns/${id}/approve/` | `campaigns.detail(id)`, `campaigns.lists()`, `notifications.all` | Transitions stage to ACTIVE, restarts monitoring |
| `stopCampaign` | `POST /campaigns/${id}/stop/` | `campaigns.detail(id)`, `campaigns.analytics(id)`, `campaigns.lists()` | Pauses post monitoring & celery tasks |
| `restartCampaign` | `POST /campaigns/${id}/restart/` | `campaigns.detail(id)`, `campaigns.analytics(id)`, `campaigns.lists()` | Resumes post monitoring |
| `capturePostLink` | `POST /campaigns/${id}/capture_link/` | `campaigns.detail(id)`, `campaigns.comments(id)`, `campaigns.analytics(id)` | Adds tracked post; recalculates reach/impressions and sentiment |
| `saveProposal` | `PATCH /campaigns/${id}/` | `campaigns.detail(id)`, `campaigns.proposalSummary(id)` | Updates budget, influencer rates, deliverables |
| `markNotificationRead` | `POST /notifications/` (`{ id }`) | `notifications.all` | Clears unread notification count badge in top bar |
| `createBrand` | `POST /auth/brands/` | `workspaces.brands(workspaceId)` | Updates brand selector in workspace |
| `recalculateInfluencer` | `POST /influencers/${id}/recalculate/` | `influencers.detail(id)`, `influencers.lists()` | Updates creator metrics & sentiment score |

---

## 7. Static Enforcement & Linting

Configure strict ESLint rules in `eslint.config.mjs` combining architectural import boundaries and AST restrictions:

```javascript
// sentimetri/frontend/eslint.config.mjs
{
  files: ["src/app/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"],
  rules: {
    // 1. Architectural Boundary: UI components cannot import raw API clients directly
    "no-restricted-imports": [
      "error",
      {
        paths: [
          {
            name: "@/lib/api",
            importNames: ["api", "default"],
            message: "Do not import api directly in UI components. Use TanStack Query hooks from @/hooks/queries or @/hooks/mutations."
          },
          {
            name: "@/lib/adminApi",
            importNames: ["adminApi", "default"],
            message: "Do not import adminApi directly in UI components. Use TanStack Query hooks from @/hooks/queries or @/hooks/mutations."
          }
        ]
      }
    ],

    // 2. Comprehensive AST selector catching direct calls inside useEffect (including React.useEffect)
    "no-restricted-syntax": [
      "error",
      {
        "selector": "CallExpression:matches([callee.name='useEffect'], [callee.object.name='React'][callee.property.name='useEffect']) CallExpression:matches([callee.object.name='api'], [callee.object.name='adminApi'], [callee.name='fetch'])",
        "message": "Do not execute network calls inside useEffect. Wrap in useQuery or useMutation."
      }
    ]
  }
}
```

---

## 8. Implementation Checklist & Migration Timeline

```mermaid
flowchart TD
    P1["Phase 1: Setup QueryProvider & Key Factory"] --> P2["Phase 2: Auth, Workspace & Shell Layer"]
    P2 --> P3["Phase 3: Campaigns Domain & useCampaignDetail Refactor"]
    P3 --> P4["Phase 4: Influencers, Analytics & Reports"]
    P4 --> P5["Phase 5: Admin Command Center (adminApi)"]
    P5 --> P6["Phase 6: Static Enforcement (ESLint) & QA Verification"]
```

### Checklist
- [x] **Phase 1: Infrastructure**
  - [x] Pin `@tanstack/react-query@^5.62.0` and install `@tanstack/react-query-devtools` as dev dependency.
  - [x] Create `src/lib/toast.ts` with 2-second message deduplication.
  - [x] Implement `src/providers/QueryProvider.tsx` with dynamic devtools import, `isServer` guard, and smart non-retry for 401/403/404.
  - [x] Wrap `children` in `src/app/layout.tsx` with `QueryProvider`.
  - [x] Create `src/lib/queryKeys.ts` containing the corrected hierarchical key factory.
  - [x] Wire `getQueryClient().clear()` into `authStore.logout()` and `adminAuthStore.logout()`.
- [ ] **Phase 2: Authentication, Workspace & Shell**
  - [ ] Build `src/hooks/queries/useAuth.ts` (`useCurrentUser`, `useUserWorkspaces`, `useWorkspaceBrands`).
  - [ ] Remove fetch requests from `authStore.ts` and `workspaceStore.ts`.
  - [ ] Migrate `src/app/(dashboard)/layout.tsx`.
  - [ ] Migrate `src/components/layout/DashboardTopBar.tsx` (notifications polling with auth guard and debounced search).
  - [ ] Migrate `(auth)/login`, `(auth)/register`, and `(auth)/invite/accept`.
- [ ] **Phase 3: Dashboard & Campaigns Domain**
  - [ ] Migrate `src/app/(dashboard)/dashboard/page.tsx`.
  - [ ] Migrate `src/app/(dashboard)/campaigns/page.tsx` with pagination and filters.
  - [ ] Migrate `src/app/(dashboard)/campaigns/new/page.tsx`.
  - [ ] Deconstruct `src/app/(dashboard)/campaigns/[id]/useCampaignDetail.ts` into modular query and mutation hooks matching real backend routes (`approve`, `restart`, `capture_link`).
  - [ ] Migrate `src/app/(dashboard)/campaigns/[id]/report-preview/page.tsx`.
- [ ] **Phase 4: Influencers, Analytics, Reports & Settings**
  - [ ] Migrate `src/app/(dashboard)/influencers/page.tsx` and `[id]/page.tsx`.
  - [ ] Migrate `src/app/(dashboard)/analytics/page.tsx`.
  - [ ] Migrate `src/app/(dashboard)/reports/page.tsx`.
  - [ ] Migrate `src/app/(dashboard)/settings/page.tsx` and `settings/members/page.tsx`.
  - [ ] Migrate `src/app/(dashboard)/profile/page.tsx`.
- [ ] **Phase 5: Admin Command Center**
  - [ ] Build admin query hooks in `src/hooks/queries/useAdmin.ts`.
  - [ ] Migrate `src/app/admin/page.tsx` and `src/components/admin/AdminHeader.tsx`.
  - [ ] Migrate all 13 auxiliary admin subpages.
- [ ] **Phase 6: Quality Assurance & Static Enforcement**
  - [ ] Configure ESLint `no-restricted-imports` and `no-restricted-syntax` rules.
  - [ ] Run full project build (`npm run build`) and typecheck.
  - [ ] Inspect browser network tab: verify zero duplicate requests, verify cache hits, and confirm zero requests triggered from `useEffect`.
