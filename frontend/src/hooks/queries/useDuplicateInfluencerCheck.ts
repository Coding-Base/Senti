'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useAuthStore } from '@/stores/authStore';
import {
  CheckExistingInfluencerResponse,
  GlobalInfluencerSearchResult,
} from '@/lib/types';

export interface CheckExistingInfluencerParams {
  workspaceId?: number | null;
  igUrl?: string;
  tiktokUrl?: string;
  xUrl?: string;
  enabled?: boolean;
}

/**
 * Read-only pre-check query to detect if a creator matching any provided handle/URL
 * already exists in the database before submitting a profiling request.
 * Endpoint: GET /api/v1/influencers/check-existing/
 */
export function useCheckExistingInfluencer({
  workspaceId,
  igUrl = '',
  tiktokUrl = '',
  xUrl = '',
  enabled = true,
}: CheckExistingInfluencerParams) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  const trimmedIg = igUrl.trim();
  const trimmedTt = tiktokUrl.trim();
  const trimmedX = xUrl.trim();
  const hasCandidate =
    trimmedIg.length >= 2 || trimmedTt.length >= 2 || trimmedX.length >= 2;

  return useQuery<CheckExistingInfluencerResponse>({
    queryKey: queryKeys.influencers.checkExisting(
      workspaceId,
      trimmedIg.toLowerCase(),
      trimmedTt.toLowerCase(),
      trimmedX.toLowerCase()
    ),
    queryFn: async ({ signal }) => {
      return api.get<CheckExistingInfluencerResponse>('/influencers/check-existing/', {
        params: {
          workspace_id: workspaceId!,
          ...(trimmedIg ? { ig_url: trimmedIg } : {}),
          ...(trimmedTt ? { tiktok_url: trimmedTt } : {}),
          ...(trimmedX ? { x_url: trimmedX } : {}),
        },
        signal,
        suppressPaywall: true,
      });
    },
    enabled:
      isHydrated &&
      Boolean(token) &&
      Boolean(workspaceId) &&
      enabled &&
      hasCandidate,
    staleTime: 1000 * 30,
    retry: false,
    meta: { suppressGlobalError: true },
  });
}

/**
 * Fetch a single GlobalInfluencer by ID so a highlighted roster card (?highlight=<id>)
 * can still be displayed and scrolled into view even when it lives on another page.
 * Passes refresh=false so highlighting never triggers a paid stale refresh.
 * Endpoint: GET /api/v1/influencers/global/${globalId}/?refresh=false
 */
export function useHighlightedGlobalInfluencer(
  globalId: number | null,
  workspaceId?: number | null,
  enabled = true
) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<GlobalInfluencerSearchResult>({
    queryKey: queryKeys.influencers.globalHighlight(globalId, workspaceId),
    queryFn: async ({ signal }) => {
      return api.get<GlobalInfluencerSearchResult>(`/influencers/global/${globalId}/`, {
        params: {
          ...(workspaceId ? { workspace_id: workspaceId } : {}),
          refresh: 'false',
        },
        signal,
        suppressPaywall: true,
      });
    },
    enabled:
      isHydrated &&
      Boolean(token) &&
      Boolean(workspaceId) &&
      Boolean(globalId) &&
      enabled,
    staleTime: 1000 * 60 * 5,
    retry: false,
    meta: { suppressGlobalError: true },
  });
}
