'use client';

import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { GlobalInfluencerSearchResult, Influencer, PaginatedResponse } from '@/lib/types';

export interface InfluencerListFilters {
  workspaceId?: number | null;
  search?: string;
  badge?: string;
  tier?: string;
  page?: number;
  page_size?: number;
}

export interface GlobalCatalogFilters {
  workspaceId?: number | null;
  q?: string;
  platforms?: string;
  tier?: string;
  min_score?: number;
  max_score?: number;
  sort?: string;
  page?: number;
  page_size?: number;
}

export interface GlobalCatalogResult {
  results: GlobalInfluencerSearchResult[];
  count: number;
  total_pages: number;
}

/**
 * Hook to retrieve the shared global creator catalog (paginated or full list).
 * Endpoint: GET /api/v1/influencers/global-catalog/
 */
export function useGlobalInfluencerCatalog(
  filters: GlobalCatalogFilters = {},
  options?: { enabled?: boolean; keepPrevious?: boolean }
) {
  const { workspaceId, q, platforms, tier, min_score, max_score, sort, page, page_size } = filters;
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const cleanQ = q?.trim() || undefined;
  const normalizedFilters = {
    ...(cleanQ ? { q: cleanQ } : {}),
    ...(platforms ? { platforms } : {}),
    ...(tier && tier !== 'ALL' ? { tier } : {}),
    ...(min_score !== undefined && min_score > 0 ? { min_score } : {}),
    ...(max_score !== undefined && max_score < 100 ? { max_score } : {}),
    ...(sort ? { sort } : {}),
    ...(page !== undefined ? { page } : {}),
    ...(page_size !== undefined ? { page_size } : {}),
  };

  return useQuery<GlobalCatalogResult>({
    queryKey: queryKeys.influencers.globalCatalog(workspaceId, normalizedFilters),
    queryFn: async ({ signal }) => {
      const params: Record<string, string | number | undefined> = {
        workspace_id: workspaceId!,
        ...normalizedFilters,
      };
      const data = await api.get<GlobalInfluencerSearchResult[] | PaginatedResponse<GlobalInfluencerSearchResult>>(
        '/influencers/global-catalog/',
        {
          params,
          signal,
          suppressPaywall: true,
        }
      );

      if (Array.isArray(data)) {
        const size = page_size || Math.max(1, data.length);
        return {
          results: data,
          count: data.length,
          total_pages: Math.max(1, Math.ceil(data.length / size)),
        };
      }
      const results = data?.results || [];
      return {
        results,
        count: data?.count ?? results.length,
        total_pages: Math.max(1, data?.total_pages ?? 1),
      };
    },
    enabled: isHydrated && Boolean(token) && Boolean(workspaceId) && (options?.enabled ?? true),
    placeholderData: options?.keepPrevious === false ? undefined : keepPreviousData,
    staleTime: 1000 * 60 * 2, // 2 minutes
    meta: { suppressGlobalError: true },
  });
}

/**
 * Hook to retrieve influencers/creators roster for a workspace.
 * Endpoint: GET /api/v1/influencers/
 */
export function useInfluencers(filters: InfluencerListFilters = {}) {
  const { workspaceId, search, badge, tier, page, page_size } = filters;
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<Influencer[]>({
    queryKey: queryKeys.influencers.list(workspaceId || undefined, {
      search: search?.trim() || undefined,
      badge: badge && badge !== 'ALL' ? badge : undefined,
      tier,
      page,
      page_size,
    }),
    queryFn: async ({ signal }) => {
      const params: Record<string, string | number | undefined> = {
        workspace_id: workspaceId!,
      };
      if (search && search.trim()) params.search = search.trim();
      if (badge && badge !== 'ALL') params.badge = badge;
      if (tier) params.tier = tier;
      if (page) params.page = page;
      if (page_size) params.page_size = page_size;

      const res = await api.get<Influencer[] | PaginatedResponse<Influencer>>('/influencers/', {
        params,
        signal,
      });

      if (Array.isArray(res)) {
        return res;
      }
      return res?.results || [];
    },
    enabled: isHydrated && Boolean(token) && Boolean(workspaceId),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}

/**
 * Hook to retrieve single creator details by ID (workspace-scoped or global catalog).
 * Endpoint: GET /api/v1/influencers/${id}/ or /api/v1/influencers/global/${id}/
 */
export function useInfluencer(
  id: string | number | undefined,
  options?: {
    isGlobal?: boolean;
    workspaceId?: number | null;
    enabled?: boolean;
    refetchInterval?: number | false | ((query: any) => number | false);
    suppressGlobalError?: boolean;
  }
) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const isGlobal = Boolean(options?.isGlobal);
  const workspaceId = options?.workspaceId ?? null;
  const apiBase = isGlobal ? `/influencers/global/${id}` : `/influencers/${id}`;

  return useQuery<Influencer>({
    queryKey: queryKeys.influencers.detailScoped(id!, isGlobal, workspaceId),
    queryFn: async ({ signal }) => {
      return api.get<Influencer>(`${apiBase}/`, {
        params: workspaceId ? { workspace_id: workspaceId } : undefined,
        signal,
      });
    },
    enabled: isHydrated && Boolean(token) && Boolean(id) && (options?.enabled ?? true),
    staleTime: 1000 * 60 * 2,
    refetchInterval: options?.refetchInterval,
    meta: options?.suppressGlobalError ? { suppressGlobalError: true } : undefined,
  });
}

/**
 * Hook to retrieve organic post benchmarks for an influencer.
 * Endpoint: GET /api/v1/influencers/${id}/benchmarks/ or /api/v1/influencers/global/${id}/benchmarks/
 */
export function useInfluencerBenchmarks(
  id: string | number | undefined,
  enabledOrOptions:
    | boolean
    | {
        isGlobal?: boolean;
        workspaceId?: number | null;
        enabled?: boolean;
        refetchInterval?: number | false | ((query: any) => number | false);
      } = true
) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const opts = typeof enabledOrOptions === 'boolean' ? { enabled: enabledOrOptions } : enabledOrOptions;
  const isGlobal = Boolean(opts.isGlobal);
  const workspaceId = opts.workspaceId ?? null;
  const apiBase = isGlobal ? `/influencers/global/${id}` : `/influencers/${id}`;

  return useQuery<any[]>({
    queryKey: queryKeys.influencers.benchmarksScoped(id!, isGlobal, workspaceId),
    queryFn: async ({ signal }) => {
      return api.get<any[]>(`${apiBase}/benchmarks/`, {
        params: workspaceId ? { workspace_id: workspaceId } : undefined,
        suppressPaywall: true,
        signal,
      });
    },
    enabled: isHydrated && Boolean(token) && Boolean(id) && (opts.enabled ?? true),
    staleTime: 1000 * 60 * 2,
    refetchInterval: opts.refetchInterval,
    meta: { suppressGlobalError: true },
  });
}

/**
 * Hook to retrieve historical centi/senti score trend for an influencer.
 * Endpoint: GET /api/v1/influencers/${id}/centi_history/ or /api/v1/influencers/global/${id}/centi_history/
 */
export function useInfluencerHistory(
  id: string | number | undefined,
  enabledOrOptions:
    | boolean
    | {
        isGlobal?: boolean;
        workspaceId?: number | null;
        enabled?: boolean;
      } = true
) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const opts = typeof enabledOrOptions === 'boolean' ? { enabled: enabledOrOptions } : enabledOrOptions;
  const isGlobal = Boolean(opts.isGlobal);
  const workspaceId = opts.workspaceId ?? null;
  const apiBase = isGlobal ? `/influencers/global/${id}` : `/influencers/${id}`;

  return useQuery<any[]>({
    queryKey: queryKeys.influencers.historyScoped(id!, isGlobal, workspaceId),
    queryFn: async ({ signal }) => {
      return api.get<any[]>(`${apiBase}/centi_history/`, {
        params: workspaceId ? { workspace_id: workspaceId } : undefined,
        suppressPaywall: true,
        signal,
      });
    },
    enabled: isHydrated && Boolean(token) && Boolean(id) && (opts.enabled ?? true),
    staleTime: 1000 * 60 * 5,
    meta: { suppressGlobalError: true },
  });
}

export interface SystemAnalyticsData {
  budget_cap: number;
  budget_used_24h: number;
  budget_pct: number;
  overall_stats: {
    total_influencers: number;
    total_monitoring_posts: number;
    total_completed_jobs: number;
    total_failed_jobs: number;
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
}

/**
 * Hook to retrieve system operational analytics and scraper worker metrics.
 * Endpoint: GET /api/v1/influencers/system/analytics/
 */
export function useSystemAnalytics(workspaceId?: number | null) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<SystemAnalyticsData>({
    queryKey: [...queryKeys.influencers.systemAnalytics, workspaceId],
    queryFn: async ({ signal }) => {
      return api.get<SystemAnalyticsData>('/influencers/system/analytics/', {
        params: workspaceId ? { workspace_id: workspaceId } : undefined,
        signal,
      });
    },
    enabled: isHydrated && Boolean(token) && Boolean(workspaceId),
    staleTime: 1000 * 30, // 30 seconds
  });
}

/**
 * Hook to retrieve workspace authenticity score settings.
 * Endpoint: GET /api/v1/influencers/workspace-settings/
 */
export function useWorkspaceAuthSetting(workspaceId?: number | null) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<{ show_authenticity_scores: boolean; has_enterprise_authenticity?: boolean }>({
    queryKey: queryKeys.influencers.workspaceSettings(workspaceId),
    queryFn: async ({ signal }) => {
      return api.get<{ show_authenticity_scores: boolean; has_enterprise_authenticity?: boolean }>(
        '/influencers/workspace-settings/',
        {
          params: workspaceId ? { workspace_id: workspaceId } : undefined,
          signal,
        }
      );
    },
    enabled: isHydrated && Boolean(token) && Boolean(workspaceId),
    staleTime: 1000 * 60 * 5,
    meta: { suppressGlobalError: true },
  });
}
