'use client';

import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import {
  Campaign,
  CampaignComment,
  CampaignAnalyticsData,
  PaginatedResponse,
} from '@/lib/types';

export interface CampaignListFilters {
  workspaceId?: number | null;
  status?: string;
  search?: string;
  start_date?: string;
  end_date?: string;
  page?: number;
  page_size?: number;
}

/**
 * Hook to retrieve a paginated/filtered list of campaigns for a workspace.
 * Endpoint: GET /api/v1/campaigns/
 */
export function useCampaigns(filters: CampaignListFilters = {}) {
  const { workspaceId, status, search, start_date, end_date, page = 1, page_size = 10 } = filters;
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<PaginatedResponse<Campaign> | Campaign[]>({
    queryKey: queryKeys.campaigns.list(workspaceId || undefined, {
      status: status !== 'ALL' ? status : undefined,
      search: search?.trim() || undefined,
      start_date: start_date || undefined,
      end_date: end_date || undefined,
      page,
      page_size,
    }),
    queryFn: async ({ signal }) => {
      const params: Record<string, string | number | undefined> = {
        workspace_id: workspaceId!,
        page,
        page_size,
      };
      if (status && status !== 'ALL') params.status = status;
      if (search && search.trim()) params.search = search.trim();
      if (start_date) params.start_date = start_date;
      if (end_date) params.end_date = end_date;

      return api.get<PaginatedResponse<Campaign> | Campaign[]>('/campaigns/', {
        params,
        signal,
      });
    },
    enabled: isHydrated && Boolean(token) && Boolean(workspaceId),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 1, // 1 minute
  });
}

/**
 * Hook to retrieve single campaign details by ID.
 * Endpoint: GET /api/v1/campaigns/${id}/
 */
export function useCampaign(id: string | number | undefined) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<Campaign>({
    queryKey: queryKeys.campaigns.detail(id!),
    queryFn: async ({ signal }) => {
      return api.get<Campaign>(`/campaigns/${id}/`, { signal });
    },
    enabled: isHydrated && Boolean(token) && Boolean(id),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}

/**
 * Hook to retrieve campaign tracking metrics and analytics.
 * Endpoint: GET /api/v1/campaigns/${id}/analytics/
 */
export function useCampaignAnalytics(id: string | number | undefined, enabled = true) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<CampaignAnalyticsData>({
    queryKey: queryKeys.campaigns.analytics(id!),
    queryFn: async ({ signal }) => {
      return api.get<CampaignAnalyticsData>(`/campaigns/${id}/analytics/`, { signal });
    },
    enabled: isHydrated && Boolean(token) && Boolean(id) && enabled,
    staleTime: 1000 * 30, // 30 seconds
  });
}

/**
 * Hook to retrieve campaign comments breakdown with optional filters.
 * Endpoint: GET /api/v1/campaigns/${id}/recent_comments/
 */
export function useCampaignComments(
  id: string | number | undefined,
  filters?: Record<string, unknown>,
  enabled = true
) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<CampaignComment[]>({
    queryKey: queryKeys.campaigns.comments(id!, filters),
    queryFn: async ({ signal }) => {
      return api.get<CampaignComment[]>(`/campaigns/${id}/recent_comments/`, {
        params: filters as Record<string, string | number | boolean | undefined | null>,
        signal,
      });
    },
    enabled: isHydrated && Boolean(token) && Boolean(id) && enabled,
    staleTime: 1000 * 60, // 1 minute
  });
}

/**
 * Hook to retrieve proposal summary.
 * Endpoint: GET /api/v1/campaigns/${id}/proposal_summary/
 */
export function useCampaignProposal(id: string | number | undefined, enabled = true) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<any>({
    queryKey: queryKeys.campaigns.proposalSummary(id!),
    queryFn: async ({ signal }) => {
      return api.get<any>(`/campaigns/${id}/proposal_summary/`, { signal });
    },
    enabled: isHydrated && Boolean(token) && Boolean(id) && enabled,
    staleTime: 1000 * 60 * 2,
  });
}

/**
 * Hook to retrieve report preview data for a campaign.
 * Endpoint: GET /api/v1/reports/preview/${id}/
 */
export function useCampaignReport(id: string | number | undefined, enabled = true) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<any>({
    queryKey: queryKeys.campaigns.report(id!),
    queryFn: async ({ signal }) => {
      return api.get<any>(`/reports/preview/${id}/`, { signal });
    },
    enabled: isHydrated && Boolean(token) && Boolean(id) && enabled,
    staleTime: 1000 * 60 * 2,
  });
}

/**
 * Hook to retrieve benchmark comparison for a tracked post.
 * Endpoint: GET /api/v1/campaigns/compare-post/${postId}/
 */
export function useCampaignPostComparison(postId: string | number | null | undefined) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<any>({
    queryKey: queryKeys.campaigns.comparePost(postId!),
    queryFn: async ({ signal }) => {
      return api.get<any>(`/campaigns/compare-post/${postId}/`, { signal });
    },
    enabled: isHydrated && Boolean(token) && Boolean(postId),
    staleTime: 1000 * 60 * 5,
  });
}

/**
 * Hook to retrieve influencer sentiment comments for the detail modal.
 * Endpoint: GET /api/v1/campaigns/${id}/influencer_sentiment_comments/
 */
export function useSentimentModalComments(
  campaignId: string | number | undefined,
  influencerId: string,
  sentiment: 'POS' | 'NEG',
  enabled = false
) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<Record<string, any[]>>({
    queryKey: queryKeys.campaigns.sentimentComments(campaignId!, influencerId, sentiment),
    queryFn: async ({ signal }) => {
      return api.get<Record<string, any[]>>(
        `/campaigns/${campaignId}/influencer_sentiment_comments/`,
        {
          params: { influencer_id: influencerId, sentiment },
          signal,
        }
      );
    },
    enabled: isHydrated && Boolean(token) && Boolean(campaignId) && enabled,
    staleTime: 1000 * 60 * 2,
  });
}
