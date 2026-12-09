'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { Slide, SlideDeckResponse, SlideTheme } from '@/lib/slideTypes';
import { GeneratedReport } from '@/lib/types';

export const slideDeckKey = (campaignId?: string | number) =>
  ['slide-deck', String(campaignId ?? '')] as const;

export function useSlideDeck(campaignId?: string | number) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<SlideDeckResponse>({
    queryKey: slideDeckKey(campaignId),
    queryFn: async ({ signal }) =>
      api.get<SlideDeckResponse>(`/reports/decks/${campaignId}/`, { signal }),
    enabled: isHydrated && Boolean(token) && Boolean(campaignId),
    staleTime: 1000 * 30,
  });
}

export function useSaveSlideDeck(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { theme?: SlideTheme; slides?: Slide[] }) =>
      api.patch<SlideDeckResponse>(`/reports/decks/${campaignId}/`, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData<SlideDeckResponse>(slideDeckKey(campaignId), (prev) =>
        prev ? { ...prev, theme: updated.theme, slides: updated.slides, updated_at: updated.updated_at } : prev
      );
    },
  });
}

export function useResetSlideDeck(campaignId?: string | number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (slideId?: string) =>
      api.post<SlideDeckResponse>(`/reports/decks/${campaignId}/reset/`, slideId ? { slide_id: slideId } : {}),
    onSuccess: (updated) => {
      queryClient.setQueryData<SlideDeckResponse>(slideDeckKey(campaignId), (prev) =>
        prev
          ? {
              ...prev,
              theme: updated.theme,
              slides: updated.slides,
              charts: updated.charts ?? prev.charts,
              updated_at: updated.updated_at,
            }
          : updated
      );
    },
  });
}

export function useExportSlideDeck(campaignId?: string | number) {
  return useMutation({
    mutationFn: async () =>
      api.post<GeneratedReport>(`/reports/decks/${campaignId}/export/`, {}),
  });
}
