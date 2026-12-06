'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';
import { Campaign, CampaignInfluencer, Brand, UpdateCampaignPayload, UpdateInfluencerFeePayload } from '@/lib/types';

export interface CampaignActionResponse {
  status: string;
  message: string;
  campaign: Campaign;
}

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
      queryClient.invalidateQueries({ queryKey: queryKeys.billing.wallet });
      queryClient.invalidateQueries({ queryKey: queryKeys.billing.ledgerAll });
    },
  });
}

/**
 * Mutation for approving a campaign proposal to launch execution.
 * Endpoint: POST /api/v1/campaigns/${id}/approve/
 */
export function useApproveCampaign(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation<Campaign, Error, string | number | void>({
    mutationFn: async (overrideId?: string | number | void) => {
      const targetId = String(overrideId || campaignId);
      if (!targetId || targetId === 'undefined') throw new Error('Campaign ID is required for approval.');
      const res = await api.post<CampaignActionResponse>(`/campaigns/${targetId}/approve/`, {});
      return res?.campaign || (res as unknown as Campaign);
    },
    onSuccess: (updatedCampaign, variables) => {
      const targetId = String(variables || campaignId);
      if (updatedCampaign && updatedCampaign.id) {
        queryClient.setQueryData(queryKeys.campaigns.detail(targetId), updatedCampaign);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.proposalSummary(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.billing.wallet });
      queryClient.invalidateQueries({ queryKey: queryKeys.billing.ledgerAll });
    },
  });
}

/**
 * Mutation for restarting/resuming a campaign.
 * Endpoint: POST /api/v1/campaigns/${id}/restart/
 */
export function useRestartCampaign(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation<Campaign, Error, string | number | void>({
    mutationFn: async (overrideId?: string | number | void) => {
      const targetId = String(overrideId || campaignId);
      if (!targetId || targetId === 'undefined') throw new Error('Campaign ID is required.');
      const res = await api.post<CampaignActionResponse>(`/campaigns/${targetId}/restart/`, {});
      return res?.campaign || (res as unknown as Campaign);
    },
    onSuccess: (updatedCampaign, variables) => {
      const targetId = String(variables || campaignId);
      if (updatedCampaign && updatedCampaign.id) {
        queryClient.setQueryData(queryKeys.campaigns.detail(targetId), updatedCampaign);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.analytics(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.billing.wallet });
      queryClient.invalidateQueries({ queryKey: queryKeys.billing.ledgerAll });
    },
  });
}

/**
 * Mutation for pausing/stopping a campaign.
 * Endpoint: POST /api/v1/campaigns/${id}/stop/
 */
export function useStopCampaign(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation<Campaign, Error, string | number | void>({
    mutationFn: async (overrideId?: string | number | void) => {
      const targetId = String(overrideId || campaignId);
      if (!targetId || targetId === 'undefined') throw new Error('Campaign ID is required.');
      const res = await api.post<CampaignActionResponse>(`/campaigns/${targetId}/stop/`, {});
      return res?.campaign || (res as unknown as Campaign);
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
 * Mutation for permanently ending a campaign (COMPLETED).
 * Endpoint: POST /api/v1/campaigns/${id}/end/
 */
export function useEndCampaign(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation<Campaign, Error, string | number | void>({
    mutationFn: async (overrideId?: string | number | void) => {
      const targetId = String(overrideId || campaignId);
      if (!targetId || targetId === 'undefined') throw new Error('Campaign ID is required.');
      const res = await api.post<CampaignActionResponse>(`/campaigns/${targetId}/end/`, {});
      return res?.campaign || (res as unknown as Campaign);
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
export function useCaptureLink(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { campaign_influencer_id: number; post_url: string; campaignId?: string | number }) => {
      const targetId = String(payload.campaignId || campaignId);
      if (!targetId || targetId === 'undefined') throw new Error('Campaign ID is required.');
      return api.post<{ status: string }>(`/campaigns/${targetId}/capture_link/`, {
        campaign_influencer_id: payload.campaign_influencer_id,
        post_url: payload.post_url,
      });
    },
    onSuccess: (_data, variables) => {
      const targetId = String(variables.campaignId || campaignId);
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.comments(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.analytics(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.billing.wallet });
      queryClient.invalidateQueries({ queryKey: queryKeys.billing.ledgerAll });
    },
  });
}

/**
 * Mutation for updating campaign details in Proposal or Execution stage.
 * Endpoint: PATCH /api/v1/campaigns/${id}/
 */
export function useUpdateCampaign(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: UpdateCampaignPayload & { campaignId?: string | number }) => {
      const { campaignId: overrideId, ...body } = payload;
      const targetId = String(overrideId || campaignId);
      if (!targetId || targetId === 'undefined') throw new Error('Campaign ID is required.');
      return api.patch<Campaign>(`/campaigns/${targetId}/`, body);
    },
    onSuccess: (updatedCampaign, variables) => {
      const targetId = String(variables.campaignId || campaignId);
      if (updatedCampaign && updatedCampaign.id) {
        queryClient.setQueryData(queryKeys.campaigns.detail(targetId), updatedCampaign);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.proposalSummary(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.analytics(targetId) });
    },
  });
}

/**
 * Mutation for adding an influencer (from workspace roster or global catalog) to a campaign.
 * Endpoint: POST /api/v1/campaigns/${id}/add_influencer/
 */
export function useAddInfluencer(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: {
      influencer_id?: number;
      global_influencer_id?: number;
      fee: number;
      campaignId?: string | number;
    }) => {
      const targetId = String(payload.campaignId || campaignId);
      if (!targetId || targetId === 'undefined') throw new Error('Campaign ID is required.');
      const body: Record<string, unknown> = { fee: payload.fee };
      if (payload.influencer_id) body.influencer_id = payload.influencer_id;
      if (payload.global_influencer_id) body.global_influencer_id = payload.global_influencer_id;
      return api.post<CampaignInfluencer>(`/campaigns/${targetId}/add_influencer/`, body);
    },
    onSuccess: (_data, variables) => {
      const targetId = String(variables.campaignId || campaignId);
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.proposalSummary(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.analytics(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.billing.wallet });
      queryClient.invalidateQueries({ queryKey: queryKeys.billing.ledgerAll });
    },
  });
}

/**
 * Mutation for updating an assigned influencer's fee in a campaign.
 * Endpoint: PATCH /api/v1/campaigns/${id}/update_influencer/
 */
export function useUpdateInfluencerFee(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: UpdateInfluencerFeePayload) => {
      const { campaignId: overrideId, ...body } = payload;
      const targetId = String(overrideId || campaignId);
      if (!targetId || targetId === 'undefined') throw new Error('Campaign ID is required.');
      return api.patch<CampaignInfluencer>(`/campaigns/${targetId}/update_influencer/`, body);
    },
    onSuccess: (_data, variables) => {
      const targetId = String(variables.campaignId || campaignId);
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.proposalSummary(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.analytics(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.lists() });
    },
  });
}

/**
 * Mutation for removing an influencer from a campaign.
 * Endpoint: POST /api/v1/campaigns/${id}/remove_influencer/
 */
export function useRemoveInfluencer(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { influencer_id?: number; campaign_influencer_id?: number; campaignId?: string | number } | number) => {
      const targetId = typeof payload === 'object' && payload.campaignId ? String(payload.campaignId) : String(campaignId);
      if (!targetId || targetId === 'undefined') throw new Error('Campaign ID is required.');
      const body =
        typeof payload === 'number'
          ? { influencer_id: payload }
          : {
              ...(payload.campaign_influencer_id ? { campaign_influencer_id: payload.campaign_influencer_id } : {}),
              ...(payload.influencer_id ? { influencer_id: payload.influencer_id } : {}),
            };
      return api.post(`/campaigns/${targetId}/remove_influencer/`, body);
    },
    onSuccess: (_data, variables) => {
      const targetId = typeof variables === 'object' && variables.campaignId ? String(variables.campaignId) : String(campaignId);
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.proposalSummary(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.analytics(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.comments(targetId) });
    },
  });
}

/**
 * Mutation for generating AI qualitative insights.
 * Endpoint: POST /api/v1/campaigns/${id}/generate_insights/
 */
export function useGenerateInsights(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation<Campaign, Error, string | number | void>({
    mutationFn: async (overrideId?: string | number | void) => {
      const targetId = String(overrideId || campaignId);
      if (!targetId || targetId === 'undefined') throw new Error('Campaign ID is required.');
      return api.post<Campaign>(`/campaigns/${targetId}/generate_insights/`, {});
    },
    onSuccess: (updatedCampaign, variables) => {
      const targetId = String(variables || campaignId);
      if (updatedCampaign && updatedCampaign.id) {
        queryClient.setQueryData(queryKeys.campaigns.detail(targetId), updatedCampaign);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.billing.wallet });
      queryClient.invalidateQueries({ queryKey: queryKeys.billing.ledgerAll });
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
  campaignId?: string | number;
}

/**
 * Mutation for saving qualitative proposal insights.
 */
export function useSaveInsights(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: SaveInsightsPayload) => {
      const targetId = String(payload.campaignId || campaignId);
      if (!targetId || targetId === 'undefined') throw new Error('Campaign ID is required.');
      if (payload.selectedInfluencerId === null) {
        return api.patch<Campaign>(`/campaigns/${targetId}/`, {
          llm_summary: payload.llmSummary,
          llm_public_opinion: payload.llmPublicOpinion,
          llm_prediction: payload.llmPrediction,
          llm_top_positive_comments: payload.llmTopPositive,
          llm_top_negative_comments: payload.llmTopNegative,
          llm_positive_keywords: payload.positiveKeywords,
          llm_negative_keywords: payload.negativeKeywords,
        });
      } else {
        return api.post<Campaign>(`/campaigns/${targetId}/update_influencer_insights/`, {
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
    onSuccess: (updatedCampaign, variables) => {
      const targetId = String(variables.campaignId || campaignId);
      if (updatedCampaign && updatedCampaign.id) {
        queryClient.setQueryData(queryKeys.campaigns.detail(targetId), updatedCampaign);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(targetId), exact: true });
    },
  });
}

/**
 * Mutation for generating execution stage AI insights.
 * Endpoint: POST /api/v1/campaigns/${id}/generate_execution_insights/
 */
export function useGenerateExecInsights(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation<Campaign, Error, string | number | void>({
    mutationFn: async (overrideId?: string | number | void) => {
      const targetId = String(overrideId || campaignId);
      if (!targetId || targetId === 'undefined') throw new Error('Campaign ID is required.');
      return api.post<Campaign>(`/campaigns/${targetId}/generate_execution_insights/`, {});
    },
    onSuccess: (updatedCampaign, variables) => {
      const targetId = String(variables || campaignId);
      if (updatedCampaign && updatedCampaign.id) {
        queryClient.setQueryData(queryKeys.campaigns.detail(targetId), updatedCampaign);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(targetId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.billing.wallet });
      queryClient.invalidateQueries({ queryKey: queryKeys.billing.ledgerAll });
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
  campaignId?: string | number;
}

/**
 * Mutation for saving execution stage AI insights.
 */
export function useSaveExecInsights(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: SaveExecInsightsPayload) => {
      const targetId = String(payload.campaignId || campaignId);
      if (!targetId || targetId === 'undefined') throw new Error('Campaign ID is required.');
      if (payload.selectedInfluencerId === null) {
        return api.patch<Campaign>(`/campaigns/${targetId}/`, {
          execution_llm_summary: payload.execLlmSummary,
          execution_llm_public_opinion: payload.execLlmPublicOpinion,
          execution_llm_next_steps: payload.execLlmNextSteps,
          execution_llm_positive_keywords: payload.positiveKeywords,
          execution_llm_negative_keywords: payload.negativeKeywords,
        });
      } else {
        return api.post<Campaign>(`/campaigns/${targetId}/update_influencer_execution_insights/`, {
          campaign_influencer_id: payload.selectedInfluencerId,
          execution_llm_summary: payload.execLlmSummary,
          execution_llm_public_opinion: payload.execLlmPublicOpinion,
          execution_llm_next_steps: payload.execLlmNextSteps,
          execution_llm_positive_keywords: payload.positiveKeywords,
          execution_llm_negative_keywords: payload.negativeKeywords,
        });
      }
    },
    onSuccess: (updatedCampaign, variables) => {
      const targetId = String(variables.campaignId || campaignId);
      if (updatedCampaign && updatedCampaign.id) {
        queryClient.setQueryData(queryKeys.campaigns.detail(targetId), updatedCampaign);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.detail(targetId), exact: true });
    },
  });
}

/**
 * Mutation for updating report preview draft.
 * Endpoint: PATCH /api/v1/reports/preview/${id}/
 */
export function useUpdateReportPreview(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { data: any; campaignId?: string | number } | any) => {
      const targetId = String(payload?.campaignId || campaignId);
      if (!targetId || targetId === 'undefined') throw new Error('Campaign ID is required.');
      const body = payload?.data !== undefined ? payload.data : payload;
      return api.patch(`/reports/preview/${targetId}/`, body);
    },
    onSuccess: (_data, variables) => {
      const targetId = String(variables?.campaignId || campaignId);
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.report(targetId) });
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
    onSuccess: (_data, campaignId) => {
      queryClient.removeQueries({ queryKey: queryKeys.campaigns.detail(String(campaignId)) });
      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.lists() });
    },
  });
}

/**
 * Mutation for creating a new brand.
 * Endpoint: POST /api/v1/auth/brands/
 */
export function useCreateBrand() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { workspace: number; name: string }) => {
      return api.post<Brand>('/auth/brands/', payload);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.workspaces.brands(variables.workspace),
      });
    },
  });
}
