'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';
import { Influencer } from '@/lib/types';

export interface CreateInfluencerPayload {
  workspace_id: number;
  display_name?: string;
  niche?: string;
  ig_url?: string;
  tiktok_url?: string;
  x_url?: string;
}

export interface CreateInfluencerResponse extends Influencer {
  is_stale?: boolean;
  stale_message?: string;
  status?: string;
}

/**
 * Mutation for creating / profiling a new creator.
 * Endpoint: POST /api/v1/influencers/
 */
export function useCreateInfluencer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateInfluencerPayload) => {
      return api.post<CreateInfluencerResponse>('/influencers/', payload);
    },
    meta: { suppressGlobalError: true },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.globalCatalogAll });
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.checkExistingAll });
      if (variables?.workspace_id) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.influencers.list(variables.workspace_id),
        });
      }
    },
  });
}

/**
 * Mutation for refreshing an influencer's metrics and triggering recalculation.
 * Endpoint: POST /api/v1/influencers/${id}/refresh/
 */
export function useRefreshInfluencer(id?: string | number) {
  const queryClient = useQueryClient();

  return useMutation<any, Error, string | number | void>({
    mutationFn: async (overrideId?: string | number | void) => {
      const targetId = String(overrideId || id);
      if (!targetId || targetId === 'undefined') throw new Error('Influencer ID is required.');
      return api.post(`/influencers/${targetId}/refresh/`, {});
    },
    onSuccess: (_data, variables) => {
      const targetId = String(variables || id);
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.detail(targetId) });
      queryClient.invalidateQueries({ queryKey: ['influencers', 'global-detail', targetId] });
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.benchmarks(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.history(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.globalCatalogAll });
    },
  });
}

export interface UpdateHandlesPayload {
  id?: string | number;
  ig_handle?: string;
  tiktok_handle?: string;
  x_handle?: string;
}

/**
 * Mutation for updating influencer social media handles.
 * Endpoint: PATCH /api/v1/influencers/${id}/
 */
export function useUpdateInfluencerHandles(id?: string | number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: UpdateHandlesPayload) => {
      const targetId = String(payload.id || id);
      if (!targetId || targetId === 'undefined') throw new Error('Influencer ID is required.');
      return api.patch<Influencer>(`/influencers/${targetId}/`, {
        ig_handle: payload.ig_handle,
        tiktok_handle: payload.tiktok_handle,
        x_handle: payload.x_handle,
      });
    },
    onSuccess: (_updated, variables) => {
      const targetId = String(variables.id || id);
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.detail(targetId) });
      queryClient.invalidateQueries({ queryKey: ['influencers', 'global-detail', targetId] });
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.globalCatalogAll });
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.checkExistingAll });
    },
  });
}

/**
 * Mutation for updating workspace authenticity score visibility settings.
 * Endpoint: POST /api/v1/influencers/workspace-settings/
 */
export function useUpdateWorkspaceAuthSetting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { workspace_id: number; show_authenticity_scores: boolean }) => {
      return api.post('/influencers/workspace-settings/', payload);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all });
      queryClient.invalidateQueries({
        queryKey: queryKeys.influencers.workspaceSettings(variables.workspace_id),
      });
    },
  });
}
