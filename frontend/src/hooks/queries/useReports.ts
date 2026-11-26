'use client';

import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { GeneratedReport } from '@/lib/types';

/**
 * Hook to retrieve all compiled reports for the active workspace.
 * Endpoint: GET /api/v1/reports/
 */
export function useReports(workspaceId?: number | null) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<GeneratedReport[]>({
    queryKey: queryKeys.reports.list(workspaceId || undefined),
    queryFn: async ({ signal }) => {
      return api.get<GeneratedReport[]>('/reports/', {
        params: workspaceId ? { workspace_id: workspaceId } : undefined,
        signal,
      });
    },
    enabled: isHydrated && Boolean(token) && Boolean(workspaceId),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}

export interface ReportStatusResponse {
  id?: number;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'READY' | 'FAILED';
  file_path?: string;
  error?: string;
}

/**
 * Fetch report compile status directly.
 * Endpoint: GET /api/v1/reports/${id}/status/
 */
export async function fetchReportStatus(reportId: string | number): Promise<ReportStatusResponse> {
  return api.get<ReportStatusResponse>(`/reports/${reportId}/status/`);
}

/**
 * Hook to check compile status for a report.
 * Endpoint: GET /api/v1/reports/${id}/status/
 */
export function useReportStatus(reportId: string | number | undefined, enabled = false) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<ReportStatusResponse>({
    queryKey: queryKeys.reports.status(reportId!),
    queryFn: async ({ signal }) => {
      return api.get<ReportStatusResponse>(`/reports/${reportId}/status/`, { signal });
    },
    enabled: isHydrated && Boolean(token) && Boolean(reportId) && enabled,
    refetchInterval: (query) => {
      const st = query.state.data?.status;
      if (st === 'COMPLETED' || st === 'READY' || st === 'FAILED') return false;
      return 1500;
    },
    refetchIntervalInBackground: false,
    staleTime: 0,
  });
}
