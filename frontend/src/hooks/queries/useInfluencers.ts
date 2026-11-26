'use client';

import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { Influencer, PaginatedResponse } from '@/lib/types';

export interface InfluencerListFilters {
  workspaceId?: number | null;
  search?: string;
  badge?: string;
  tier?: string;
  page?: number;
  page_size?: number;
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
 * Hook to retrieve single creator details by ID.
 * Endpoint: GET /api/v1/influencers/${id}/
 */
export function useInfluencer(
  id: string | number | undefined,
  options?: {
    refetchInterval?: number | false | ((query: any) => number | false);
  }
) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<Influencer>({
    queryKey: queryKeys.influencers.detail(id!),
    queryFn: async ({ signal }) => {
      return api.get<Influencer>(`/influencers/${id}/`, { signal });
    },
    enabled: isHydrated && Boolean(token) && Boolean(id),
    staleTime: 1000 * 60 * 2,
    refetchInterval: options?.refetchInterval,
  });
}

/**
 * Hook to retrieve organic post benchmarks for an influencer.
 * Endpoint: GET /api/v1/influencers/${id}/benchmarks/
 */
export function useInfluencerBenchmarks(id: string | number | undefined, enabled = true) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<any[]>({
    queryKey: queryKeys.influencers.benchmarks(id!),
    queryFn: async ({ signal }) => {
      return api.get<any[]>(`/influencers/${id}/benchmarks/`, { signal });
    },
    enabled: isHydrated && Boolean(token) && Boolean(id) && enabled,
    staleTime: 1000 * 60 * 2,
  });
}

/**
 * Hook to retrieve historical centi/senti score trend for an influencer.
 * Endpoint: GET /api/v1/influencers/${id}/centi_history/
 */
export function useInfluencerHistory(id: string | number | undefined, enabled = true) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<any[]>({
    queryKey: queryKeys.influencers.history(id!),
    queryFn: async ({ signal }) => {
      return api.get<any[]>(`/influencers/${id}/centi_history/`, { signal });
    },
    enabled: isHydrated && Boolean(token) && Boolean(id) && enabled,
    staleTime: 1000 * 60 * 5,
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

  return useQuery<{ show_authenticity_scores: boolean }>({
    queryKey: ['influencers', 'workspace-settings', workspaceId],
    queryFn: async ({ signal }) => {
      return api.get<{ show_authenticity_scores: boolean }>('/influencers/workspace-settings/', {
        params: workspaceId ? { workspace_id: workspaceId } : undefined,
        signal,
      });
    },
    enabled: isHydrated && Boolean(token) && Boolean(workspaceId),
  });
}
