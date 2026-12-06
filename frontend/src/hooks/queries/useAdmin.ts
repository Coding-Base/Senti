'use client';

import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { adminApi } from '@/lib/adminApi';
import { useAdminAuthStore, isAdminTokenExpired, hasAdminAccess } from '@/stores/adminAuthStore';
import {
  AdminDashboardData,
  AdminNotification,
  AdminAuditLog,
  AdminUser,
  PaginatedResponse,
  SystemConfig,
  AdminSystemHealth,
} from '@/lib/types';

export function useIsAdminAuthed(): boolean {
  const isHydrated = useAdminAuthStore((s) => s.isHydrated);
  const isAuthed = useAdminAuthStore((s) => s.isAuthenticated);
  const token = useAdminAuthStore((s) => s.adminToken);
  return isHydrated && (isAuthed || Boolean(token)) && (!token || !isAdminTokenExpired(token));
}

/**
 * Current Platform Admin Profile (cached across admin page navigations).
 * Endpoint: GET /api/v1/admin/auth/me/
 */
export function useAdminMe() {
  const isAuthed = useIsAdminAuthed();

  return useQuery<AdminUser>({
    queryKey: queryKeys.admin.me,
    queryFn: async ({ signal }) => {
      const profile = await adminApi.get<AdminUser>('/auth/me/', { signal });
      if (!hasAdminAccess(profile)) {
        throw new Error('Not authorized as platform admin.');
      }
      return profile;
    },
    enabled: isAuthed,
    staleTime: 1000 * 60 * 10, // 10 minutes
    gcTime: 1000 * 60 * 30, // 30 minutes
    refetchOnWindowFocus: false,
    retry: false,
  });
}

export interface TaskMetric {
  queue: string;
  total: number;
  success: number;
  failure: number;
  retried: number;
  revoked: number;
  avg_duration_s: number;
  total_duration_s: number;
  executions: number;
}

export interface CeleryMetricsResponse {
  tasks: Record<string, TaskMetric>;
  active_by_queue: Record<string, number>;
  queue_depths: Record<string, number>;
  workers_online: number;
  active_workers: string[];
  timestamp: string;
}

export interface PerformanceMetricsResponse {
  http: {
    total_requests: number;
    by_method: Record<string, number>;
    by_status: Record<string, number>;
    avg_latency_s: number;
  };
  database: {
    total_queries: number;
    errors: number;
  };
  timestamp: string;
}

/**
 * Command Center Overview Telemetry
 * Endpoint: GET /api/v1/admin/dashboard/overview/
 */
export function useAdminOverview(options?: { refetchInterval?: number | false }) {
  const isAuthed = useIsAdminAuthed();

  return useQuery<AdminDashboardData>({
    queryKey: queryKeys.admin.overview,
    queryFn: async ({ signal }) => {
      return adminApi.get<AdminDashboardData>('/dashboard/overview/', { signal });
    },
    enabled: isAuthed,
    staleTime: 1000 * 60 * 2, // 2 minutes
    gcTime: 1000 * 60 * 15,
    refetchInterval: options?.refetchInterval,
  });
}

/**
 * Admin Operational Notifications
 * Endpoint: GET /api/v1/admin/notifications/
 */
export function useAdminNotifications(options?: { refetchInterval?: number | false }) {
  const isAuthed = useIsAdminAuthed();

  return useQuery<{ unread_count: number; results: AdminNotification[] }>({
    queryKey: queryKeys.admin.notifications,
    queryFn: async ({ signal }) => {
      return adminApi.get<{ unread_count: number; results: AdminNotification[] }>('/notifications/', { signal });
    },
    enabled: isAuthed,
    staleTime: 1000 * 15,
    gcTime: 1000 * 60 * 5,
    refetchInterval: options?.refetchInterval ?? 30000,
  });
}

/**
 * Admin Audit Logs
 * Endpoint: GET /api/v1/admin/audit-logs/
 */
export function useAdminAuditLogs(params?: Record<string, unknown>) {
  const isAuthed = useIsAdminAuthed();

  return useQuery<{ count: number; total_pages: number; results: AdminAuditLog[] }>({
    queryKey: queryKeys.admin.auditLogs(params),
    queryFn: async ({ signal }) => {
      return adminApi.get<{ count: number; total_pages: number; results: AdminAuditLog[] }>(
        '/audit-logs/',
        { params, signal }
      );
    },
    enabled: isAuthed,
    staleTime: 1000 * 60 * 2,
    gcTime: 1000 * 60 * 15,
  });
}

/**
 * Admin Campaigns List
 * Endpoint: GET /api/v1/admin/campaigns/
 */
export function useAdminCampaigns(params?: Record<string, unknown>) {
  const isAuthed = useIsAdminAuthed();

  return useQuery<{ count?: number; total_pages?: number; current_page?: number; results: any[] } | any[]>({
    queryKey: queryKeys.admin.campaigns(params),
    queryFn: async ({ signal }) => {
      return adminApi.get<any>('/campaigns/', { params, signal });
    },
    enabled: isAuthed,
    staleTime: 1000 * 60 * 2,
    gcTime: 1000 * 60 * 15,
  });
}

/**
 * Admin Campaign Pipeline Costs
 * Endpoint: GET /api/v1/admin/campaigns/${id}/pipeline-costs/
 */
export function useAdminCampaignCosts(campaignId: string | number | undefined, enabled = true) {
  const isAuthed = useIsAdminAuthed();

  return useQuery<any>({
    queryKey: queryKeys.admin.campaignCosts(campaignId!),
    queryFn: async ({ signal }) => {
      return adminApi.get<any>(`/campaigns/${campaignId}/pipeline-costs/`, { signal });
    },
    enabled: isAuthed && Boolean(campaignId) && enabled,
    staleTime: 1000 * 60,
    gcTime: 1000 * 60 * 10,
  });
}

/**
 * System Configurations
 * Endpoint: GET /api/v1/admin/configs/
 */
export function useAdminConfigs() {
  const isAuthed = useIsAdminAuthed();

  return useQuery<SystemConfig[]>({
    queryKey: queryKeys.admin.configs,
    queryFn: async ({ signal }) => {
      const res = await adminApi.get<SystemConfig[] | { results: SystemConfig[] }>('/configs/', { signal });
      return Array.isArray(res) ? res : res.results || [];
    },
    enabled: isAuthed,
    staleTime: 1000 * 60 * 2,
    gcTime: 1000 * 60 * 15,
  });
}

/**
 * System Environment Info
 * Endpoint: GET /api/v1/admin/system/environment/
 */
export function useAdminEnvironment() {
  const isAuthed = useIsAdminAuthed();

  return useQuery<any>({
    queryKey: queryKeys.admin.environment,
    queryFn: async ({ signal }) => {
      return adminApi.get<any>('/system/environment/', { signal });
    },
    enabled: isAuthed,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 15,
  });
}

/**
 * Admin Influencers Global Directory
 * Endpoint: GET /api/v1/admin/influencers/
 */
export function useAdminInfluencers(params?: Record<string, unknown>) {
  const isAuthed = useIsAdminAuthed();

  return useQuery<{ count?: number; total_pages?: number; current_page?: number; results: any[] } | any[]>({
    queryKey: queryKeys.admin.influencers(params),
    queryFn: async ({ signal }) => {
      return adminApi.get<any>('/influencers/', { params, signal });
    },
    enabled: isAuthed,
    staleTime: 1000 * 60 * 2,
    gcTime: 1000 * 60 * 15,
  });
}

/**
 * Admin Influencer Staleness Config
 * Endpoint: GET /api/v1/admin/influencers/staleness-config/
 */
export function useAdminInfluencerStalenessConfig() {
  const isAuthed = useIsAdminAuthed();

  return useQuery<{ threshold_hours: number; message?: string }>({
    queryKey: queryKeys.admin.influencerStalenessConfig,
    queryFn: async ({ signal }) => {
      return adminApi.get<{ threshold_hours: number; message?: string }>('/influencers/staleness-config/', { signal });
    },
    enabled: isAuthed,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 15,
  });
}

/**
 * Admin Reports List
 * Endpoint: GET /api/v1/admin/reports/
 */
export function useAdminReports(params?: Record<string, unknown>) {
  const isAuthed = useIsAdminAuthed();

  return useQuery<{ count?: number; total_pages?: number; current_page?: number; results: any[] } | any[]>({
    queryKey: queryKeys.admin.reports(params),
    queryFn: async ({ signal }) => {
      return adminApi.get<any>('/reports/', { params, signal });
    },
    enabled: isAuthed,
    staleTime: 1000 * 60 * 2,
    gcTime: 1000 * 60 * 15,
  });
}

/**
 * Admin Infrastructure Health
 * Endpoint: GET /api/v1/admin/system/health/
 */
export function useAdminSystemHealth(options?: { refetchInterval?: number | false }) {
  const isAuthed = useIsAdminAuthed();

  return useQuery<AdminSystemHealth>({
    queryKey: queryKeys.admin.systemHealth,
    queryFn: async ({ signal }) => {
      return adminApi.get<AdminSystemHealth>('/system/health/', { signal });
    },
    enabled: isAuthed,
    staleTime: 1000 * 10,
    gcTime: 1000 * 60 * 5,
    refetchInterval: options?.refetchInterval ?? 15000,
  });
}

/**
 * Admin API Spend Analytics
 * Endpoint: GET /api/v1/admin/system/api-spend/
 */
export function useAdminApiSpend(params?: Record<string, unknown>) {
  const isAuthed = useIsAdminAuthed();

  return useQuery<any>({
    queryKey: queryKeys.admin.apiSpend(params),
    queryFn: async ({ signal }) => {
      return adminApi.get<any>('/system/api-spend/', { params, signal });
    },
    enabled: isAuthed,
    staleTime: 1000 * 30,
    gcTime: 1000 * 60 * 10,
  });
}

/**
 * Admin Database Statistics
 * Endpoint: GET /api/v1/admin/system/db-stats/
 */
export function useAdminDbStats() {
  const isAuthed = useIsAdminAuthed();

  return useQuery<any>({
    queryKey: queryKeys.admin.dbStats,
    queryFn: async ({ signal }) => {
      return adminApi.get<any>('/system/db-stats/', { signal });
    },
    enabled: isAuthed,
    staleTime: 1000 * 60,
    gcTime: 1000 * 60 * 10,
  });
}

/**
 * Admin Error Queue Posts
 * Endpoint: GET /api/v1/admin/system/error-posts/
 */
export function useAdminErrorQueue(params?: Record<string, unknown>) {
  const isAuthed = useIsAdminAuthed();

  return useQuery<{ count?: number; total_pages?: number; current_page?: number; results: any[] } | any[]>({
    queryKey: queryKeys.admin.errorQueue(params),
    queryFn: async ({ signal }) => {
      return adminApi.get<any>('/system/error-posts/', { params, signal });
    },
    enabled: isAuthed,
    staleTime: 1000 * 15,
    gcTime: 1000 * 60 * 5,
  });
}

/**
 * Celery Queue Metrics
 * Endpoint: GET /api/v1/admin/system/celery-metrics/
 */
export function useAdminCeleryMetrics(options?: { refetchInterval?: number | false }) {
  const isAuthed = useIsAdminAuthed();

  return useQuery<CeleryMetricsResponse>({
    queryKey: queryKeys.admin.celeryMetrics,
    queryFn: async ({ signal }) => {
      return adminApi.get<CeleryMetricsResponse>('/system/celery-metrics/', { signal });
    },
    enabled: isAuthed,
    staleTime: 1000 * 10,
    gcTime: 1000 * 60 * 5,
    refetchInterval: options?.refetchInterval ?? 10000,
  });
}

/**
 * Performance Prometheus Metrics
 * Endpoint: GET /api/v1/admin/system/performance/
 */
export function useAdminPerformanceMetrics(options?: { refetchInterval?: number | false }) {
  const isAuthed = useIsAdminAuthed();

  return useQuery<PerformanceMetricsResponse>({
    queryKey: queryKeys.admin.performanceMetrics,
    queryFn: async ({ signal }) => {
      return adminApi.get<PerformanceMetricsResponse>('/system/performance/', { signal });
    },
    enabled: isAuthed,
    staleTime: 1000 * 10,
    gcTime: 1000 * 60 * 5,
    refetchInterval: options?.refetchInterval ?? 10000,
  });
}

/**
 * Admin Polling Queue Posts
 * Endpoint: GET /api/v1/admin/system/polling-queue/
 */
export function useAdminPollingQueue(params?: Record<string, unknown>) {
  const isAuthed = useIsAdminAuthed();

  return useQuery<{ count?: number; total_pages?: number; current_page?: number; results: any[] } | any[]>({
    queryKey: queryKeys.admin.polling(params),
    queryFn: async ({ signal }) => {
      return adminApi.get<any>('/system/polling-queue/', { params, signal });
    },
    enabled: isAuthed,
    staleTime: 1000 * 15,
    gcTime: 1000 * 60 * 5,
  });
}

/**
 * Admin Scraper Fetch Jobs
 * Endpoint: GET /api/v1/admin/system/scraper-jobs/
 */
export function useAdminScraperJobs(params?: Record<string, unknown>) {
  const isAuthed = useIsAdminAuthed();

  return useQuery<{ count: number; total_pages: number; results: any[] }>({
    queryKey: queryKeys.admin.scraperJobs(params),
    queryFn: async ({ signal }) => {
      return adminApi.get<{ count: number; total_pages: number; results: any[] }>(
        '/system/scraper-jobs/',
        { params, signal }
      );
    },
    enabled: isAuthed,
    staleTime: 1000 * 15,
    gcTime: 1000 * 60 * 5,
  });
}

/**
 * Admin Users List
 * Endpoint: GET /api/v1/admin/users/
 */
export function useAdminUsers(params?: Record<string, unknown>) {
  const isAuthed = useIsAdminAuthed();

  return useQuery<PaginatedResponse<AdminUser>>({
    queryKey: queryKeys.admin.users(params),
    queryFn: async ({ signal }) => {
      return adminApi.get<PaginatedResponse<AdminUser>>('/users/', { params, signal });
    },
    enabled: isAuthed,
    staleTime: 1000 * 60 * 2,
    gcTime: 1000 * 60 * 15,
  });
}

/**
 * Admin Invitations List
 * Endpoint: GET /api/v1/admin/invitations/
 */
export function useAdminInvitations(enabled = true) {
  const isAuthed = useIsAdminAuthed();

  return useQuery<any[]>({
    queryKey: queryKeys.admin.invitations,
    queryFn: async ({ signal }) => {
      const data = await adminApi.get<any>('/invitations/', { signal });
      return data?.results || (Array.isArray(data) ? data : []);
    },
    enabled: isAuthed && enabled,
    staleTime: 1000 * 60 * 2,
    gcTime: 1000 * 60 * 15,
  });
}

/**
 * Admin Workspaces Directory
 * Endpoint: GET /api/v1/admin/workspaces/
 */
export function useAdminWorkspaces(params?: Record<string, unknown>) {
  const isAuthed = useIsAdminAuthed();

  return useQuery<{ count?: number; total_pages?: number; current_page?: number; results: any[] } | any[]>({
    queryKey: queryKeys.admin.workspaces(params),
    queryFn: async ({ signal }) => {
      return adminApi.get<any>('/workspaces/', { params, signal });
    },
    enabled: isAuthed,
    staleTime: 1000 * 60 * 2,
    gcTime: 1000 * 60 * 15,
  });
}
