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
