'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';
import { Campaign, CampaignInfluencer } from '@/lib/types';

export interface CreateCampaignPayload {
  workspace: number;
  name: string;
  brand: number;
  budget: number;
  currency?: string;
  start_date?: string | null;
  end_date?: string | null;
  goal: string;
  status: 'DRAFT' | 'PROPOSAL' | 'APPROVED' | 'ACTIVE';
  influencers: {
    influencer_id: number;
    fee: number;
    post_url?: string;
  }[];
}

/**
 * Mutation for creating a new campaign.
 * Endpoint: POST /api/v1/campaigns/
 */
export function useCreateCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateCampaignPayload) => {
      return api.post<Campaign>('/campaigns/', payload);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.lists() });
      if (data?.workspace) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.campaigns.list(data.workspace),
        });
      }
    },
  });
}

/**
 * Mutation for approving a campaign proposal to launch execution.
 * Endpoint: POST /api/v1/campaigns/${id}/approve/
 */
export function useApproveCampaign(campaignId: string | number) {
  const queryClient = useQueryClient();
  const idStr = String(campaignId);

  return useMutation({
    mutationFn: async () => {
      return api.post<Campaign>(`/campaigns/${idStr}/approve/`, {});
    },
    onSuccess: (updatedCampaign) => {
      queryClient.setQueryData(queryKeys.campaigns.detail(idStr), updatedCampaign);
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(idStr) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.proposalSummary(idStr) });
    },
  });
}

/**
 * Mutation for restarting/resuming a campaign.
 * Endpoint: POST /api/v1/campaigns/${id}/restart/
 */
export function useRestartCampaign(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (overrideId?: string | number) => {
      const targetId = String(overrideId || campaignId);
      return api.post<Campaign>(`/campaigns/${targetId}/restart/`, {});
    },
    onSuccess: (updatedCampaign, variables) => {
      const targetId = String(variables || campaignId);
      if (updatedCampaign && updatedCampaign.id) {
        queryClient.setQueryData(queryKeys.campaigns.detail(targetId), updatedCampaign);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.analytics(targetId) });
    },
  });
}

/**
 * Mutation for pausing/stopping a campaign.
 * Endpoint: POST /api/v1/campaigns/${id}/stop/
 */
export function useStopCampaign(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (overrideId?: string | number) => {
      const targetId = String(overrideId || campaignId);
      return api.post<Campaign>(`/campaigns/${targetId}/stop/`, {});
    },
    onSuccess: (updatedCampaign, variables) => {
      const targetId = String(variables || campaignId);
      if (updatedCampaign && updatedCampaign.id) {
        queryClient.setQueryData(queryKeys.campaigns.detail(targetId), updatedCampaign);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.analytics(targetId) });
    },
  });
}

/**
 * Mutation for capturing a sponsored social post link.
 * Endpoint: POST /api/v1/campaigns/${id}/capture_link/
 */
export function useCaptureLink(campaignId: string | number) {
  const queryClient = useQueryClient();
  const idStr = String(campaignId);

  return useMutation({
    mutationFn: async (payload: { campaign_influencer_id: number; post_url: string }) => {
      return api.post<{ status: string }>(`/campaigns/${idStr}/capture_link/`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(idStr) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.comments(idStr) });
    },
  });
}

/**
 * Mutation for adding an influencer to a campaign.
 * Endpoint: POST /api/v1/campaigns/${id}/add_influencer/
 */
export function useAddInfluencer(campaignId: string | number) {
  const queryClient = useQueryClient();
  const idStr = String(campaignId);

  return useMutation({
    mutationFn: async (payload: { influencer_id: number; fee: number }) => {
      return api.post<CampaignInfluencer>(`/campaigns/${idStr}/add_influencer/`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(idStr) });
    },
  });
}

/**
 * Mutation for removing an influencer from a campaign.
 * Endpoint: POST /api/v1/campaigns/${id}/remove_influencer/
 */
export function useRemoveInfluencer(campaignId: string | number) {
  const queryClient = useQueryClient();
  const idStr = String(campaignId);

  return useMutation({
    mutationFn: async (campaign_influencer_id: number) => {
      return api.post(`/campaigns/${idStr}/remove_influencer/`, { campaign_influencer_id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(idStr) });
    },
  });
}

/**
 * Mutation for generating AI qualitative insights.
 * Endpoint: POST /api/v1/campaigns/${id}/generate_insights/
 */
export function useGenerateInsights(campaignId: string | number) {
  const queryClient = useQueryClient();
  const idStr = String(campaignId);

  return useMutation({
    mutationFn: async () => {
      return api.post<Campaign>(`/campaigns/${idStr}/generate_insights/`, {});
    },
    onSuccess: (updatedCampaign) => {
      queryClient.setQueryData(queryKeys.campaigns.detail(idStr), updatedCampaign);
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(idStr) });
    },
  });
}

export interface SaveInsightsPayload {
  selectedInfluencerId: number | null;
  llmSummary: string;
  llmPublicOpinion: string;
  llmPrediction: string;
  llmTopPositive: { author: string; text: string }[];
  llmTopNegative: { author: string; text: string }[];
  positiveKeywords: string[];
  negativeKeywords: string[];
}

/**
 * Mutation for saving qualitative proposal insights.
 */
export function useSaveInsights(campaignId: string | number) {
  const queryClient = useQueryClient();
  const idStr = String(campaignId);

  return useMutation({
    mutationFn: async (payload: SaveInsightsPayload) => {
      if (payload.selectedInfluencerId === null) {
        return api.patch<Campaign>(`/campaigns/${idStr}/`, {
          llm_summary: payload.llmSummary,
          llm_public_opinion: payload.llmPublicOpinion,
          llm_prediction: payload.llmPrediction,
          llm_top_positive_comments: payload.llmTopPositive,
          llm_top_negative_comments: payload.llmTopNegative,
          llm_positive_keywords: payload.positiveKeywords,
          llm_negative_keywords: payload.negativeKeywords,
        });
      } else {
        return api.post<Campaign>(`/campaigns/${idStr}/update_influencer_insights/`, {
          campaign_influencer_id: payload.selectedInfluencerId,
          llm_summary: payload.llmSummary,
          llm_public_opinion: payload.llmPublicOpinion,
          llm_prediction: payload.llmPrediction,
          llm_top_positive_comments: payload.llmTopPositive,
          llm_top_negative_comments: payload.llmTopNegative,
          llm_positive_keywords: payload.positiveKeywords,
          llm_negative_keywords: payload.negativeKeywords,
        });
      }
    },
    onSuccess: (updatedCampaign) => {
      queryClient.setQueryData(queryKeys.campaigns.detail(idStr), updatedCampaign);
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(idStr) });
    },
  });
}

/**
 * Mutation for generating execution stage AI insights.
 * Endpoint: POST /api/v1/campaigns/${id}/generate_execution_insights/
 */
export function useGenerateExecInsights(campaignId: string | number) {
  const queryClient = useQueryClient();
  const idStr = String(campaignId);

  return useMutation({
    mutationFn: async () => {
      return api.post<Campaign>(`/campaigns/${idStr}/generate_execution_insights/`, {});
    },
    onSuccess: (updatedCampaign) => {
      queryClient.setQueryData(queryKeys.campaigns.detail(idStr), updatedCampaign);
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(idStr) });
    },
  });
}

export interface SaveExecInsightsPayload {
  selectedInfluencerId: number | null;
  execLlmSummary: string;
  execLlmPublicOpinion: string;
  execLlmNextSteps: string;
  positiveKeywords: string[];
  negativeKeywords: string[];
}

/**
 * Mutation for saving execution stage AI insights.
 */
export function useSaveExecInsights(campaignId: string | number) {
  const queryClient = useQueryClient();
  const idStr = String(campaignId);

  return useMutation({
    mutationFn: async (payload: SaveExecInsightsPayload) => {
      if (payload.selectedInfluencerId === null) {
        return api.patch<Campaign>(`/campaigns/${idStr}/`, {
          execution_llm_summary: payload.execLlmSummary,
          execution_llm_public_opinion: payload.execLlmPublicOpinion,
          execution_llm_next_steps: payload.execLlmNextSteps,
          execution_llm_positive_keywords: payload.positiveKeywords,
          execution_llm_negative_keywords: payload.negativeKeywords,
        });
      } else {
        return api.post<Campaign>(`/campaigns/${idStr}/update_influencer_execution_insights/`, {
          campaign_influencer_id: payload.selectedInfluencerId,
          execution_llm_summary: payload.execLlmSummary,
          execution_llm_public_opinion: payload.execLlmPublicOpinion,
          execution_llm_next_steps: payload.execLlmNextSteps,
          execution_llm_positive_keywords: payload.positiveKeywords,
          execution_llm_negative_keywords: payload.negativeKeywords,
        });
      }
    },
    onSuccess: (updatedCampaign) => {
      queryClient.setQueryData(queryKeys.campaigns.detail(idStr), updatedCampaign);
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(idStr) });
    },
  });
}

/**
 * Mutation for updating report preview draft.
 * Endpoint: PATCH /api/v1/reports/preview/${id}/
 */
export function useUpdateReportPreview(campaignId: string | number) {
  const queryClient = useQueryClient();
  const idStr = String(campaignId);

  return useMutation({
    mutationFn: async (payload: any) => {
      return api.patch(`/reports/preview/${idStr}/`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.report(idStr) });
    },
  });
}

/**
 * Mutation for deleting a campaign.
 * Endpoint: DELETE /api/v1/campaigns/${id}/
 */
export function useDeleteCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (campaignId: string | number) => {
      return api.delete(`/campaigns/${campaignId}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.lists() });
    },
  });
}
