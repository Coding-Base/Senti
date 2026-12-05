'use client';

import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { adminApi } from '@/lib/adminApi';
import { queryKeys } from '@/lib/queryKeys';
import { PaginatedResponse, PlatformPollingDefaults } from '@/lib/types';

export interface PollingQueueItem {
  id: number;
  creator: string;
  campaign: string;
  platform: 'IG' | 'TT' | 'X';
  post_url: string;
  tier: 'T1' | 'T2' | 'T3' | 'T4';
  last_fetched_at?: string | null;
  next_poll_at?: string | null;
  failures: number;
}

export const adminPollingDefaultsOptions = (enabled = true) =>
  queryOptions<PlatformPollingDefaults>({
    queryKey: queryKeys.admin.pollingDefaults,
    queryFn: ({ signal }) => adminApi.get('/system/polling-defaults/', { signal }),
    enabled,
    staleTime: 60 * 1000,
  });

export const adminPollingQueueOptions = (
  filters: {
    page?: number;
    search?: string;
    platform?: string;
    tier?: string;
  } = {},
  enabled = true
) =>
  queryOptions<PaginatedResponse<PollingQueueItem>>({
    queryKey: queryKeys.admin.pollingQueue(filters),
    queryFn: ({ signal }) =>
      adminApi.get('/system/polling-queue/', {
        params: {
          page: filters.page || 1,
          search: filters.search || undefined,
          platform: filters.platform && filters.platform !== 'ALL' ? filters.platform : undefined,
          tier: filters.tier && filters.tier !== 'ALL' ? filters.tier : undefined,
        },
        signal,
      }),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 15 * 1000,
  });
