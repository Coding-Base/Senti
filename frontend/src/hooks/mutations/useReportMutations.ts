'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';

export interface CompileReportPayload {
  campaign_id: number;
  report_type?: string;
}

/**
 * API call for compiling a report.
 */
export async function compileReportApi(payload: CompileReportPayload): Promise<{ id: number }> {
  return api.post<{ id: number }>('/reports/', payload);
}

/**
 * Mutation for compiling a new report PDF.
 * Endpoint: POST /api/v1/reports/
 */
export function useCompileReport() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CompileReportPayload) => {
      return api.post<{ id: number }>('/reports/', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.reports.all });
    },
  });
}
