'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/lib/adminApi';
import { queryKeys } from '@/lib/queryKeys';
import { PlatformPollingDefaults } from '@/lib/types';

export type UpdatePollingDefaultsPayload = Partial<
  Pick<
    PlatformPollingDefaults,
    | 'active_campaign_poll_interval_hours'
    | 't1_max_age_hours'
    | 't1_interval_hours'
    | 't2_max_age_hours'
    | 't2_interval_hours'
    | 't3_max_age_hours'
    | 't3_interval_hours'
  >
>;

export function useUpdatePollingDefaults() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdatePollingDefaultsPayload) =>
      adminApi.patch<PlatformPollingDefaults>('/system/polling-defaults/', payload),
    meta: { suppressGlobalError: true },
    onSuccess: (updated) => {
      qc.setQueryData(queryKeys.admin.pollingDefaults, updated);
      qc.invalidateQueries({ queryKey: ['admin', 'polling', 'queue'] });
    },
  });
}
