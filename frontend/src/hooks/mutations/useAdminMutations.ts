'use client';

import { useMutation, useQueryClient, UseMutationOptions } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { adminApi } from '@/lib/adminApi';
import { AdminRole, AdminUser } from '@/lib/types';
import { useAdminAuthStore } from '@/stores/adminAuthStore';

// ==========================================
// Authentication Mutations
// ==========================================

export function useAdminLogin() {
  const fetchAdminProfile = useAdminAuthStore((s) => s.fetchAdminProfile);
  const setToken = useAdminAuthStore((s) => s.setToken);

  return useMutation({
    mutationFn: async (credentials: { email: string; password: string }) => {
      const res = await adminApi.post<{ access: string; user: any }>('/auth/login/', credentials);
      if (res?.access) {
        setToken(res.access);
        await fetchAdminProfile();
      }
      return res;
    },
  });
}

export function useAdminRegister() {
  const fetchAdminProfile = useAdminAuthStore((s) => s.fetchAdminProfile);
  const setToken = useAdminAuthStore((s) => s.setToken);

  return useMutation({
    mutationFn: async (payload: {
      email: string;
      password: string;
      access_key?: string;
      invite_token?: string;
      role?: string;
      workspace_name?: string;
    }) => {
      const res = await adminApi.post<{ access: string; user: any; message: string }>('/auth/register/', payload);
      if (res?.access) {
        setToken(res.access);
        await fetchAdminProfile();
      }
      return res;
    },
  });
}

export function useAdminAcceptInvite(options?: UseMutationOptions<any, Error, { token: string; password: string; full_name?: string }>) {
  const login = useAdminAuthStore((s) => s.login);

  return useMutation({
    mutationFn: async (payload: { token: string; password: string; full_name?: string }) => {
      const res = await adminApi.post<{
        message: string;
        access: string;
        refresh: string;
        user: any;
      }>('/auth/accept-invite/', payload);
      if (res?.access) {
        localStorage.setItem('admin_access_token', res.access);
        localStorage.setItem('access_token', res.access);
        try {
          await login(res.access);
        } catch (e) {
          console.error(e);
        }
      }
      return res;
    },
    ...options,
  });
}

// ==========================================
// Notification Mutations
// ==========================================

export function useMarkAdminNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      return adminApi.post('/notifications/', {});
    },
    onSuccess: () => {
      queryClient.setQueryData(
        queryKeys.admin.notifications,
        (prev: { unread_count: number; results: any[] } | undefined) => {
          if (!prev) return { unread_count: 0, results: [] };
          return {
            unread_count: 0,
            results: prev.results.map((n) => ({ ...n, is_read: true })),
          };
        }
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.notifications });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
    },
  });
}

// ==========================================
// Campaign Operations Mutations
// ==========================================

export function useAdminDeleteCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (campaignId: number | string) => {
      return adminApi.delete(`/campaigns/${campaignId}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'campaigns'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
    },
  });
}

export function useAdminForceStopCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (campaignId: number | string) => {
      return adminApi.post(`/campaigns/${campaignId}/force-stop/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'campaigns'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
    },
  });
}

export function useAdminForceRestartCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (campaignId: number | string) => {
      return adminApi.post(`/campaigns/${campaignId}/force-restart/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'campaigns'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
    },
  });
}

// ==========================================
// Configuration Mutations
// ==========================================

export interface CreateConfigPayload {
  key: string;
  value: string;
  value_type: 'string' | 'int' | 'float' | 'bool' | 'json';
  description?: string;
}

export function useAdminCreateConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateConfigPayload) => {
      return adminApi.post('/configs/', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.configs });
    },
  });
}

export function useAdminUpdateConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, value }: { id: number; value: string }) => {
      return adminApi.patch(`/configs/${id}/`, { value });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.configs });
    },
  });
}

// ==========================================
// Influencer Operations Mutations
// ==========================================

export function useAdminUpdateStalenessConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ threshold_hours }: { threshold_hours: number }) => {
      return adminApi.post<{ threshold_hours: number; message?: string }>('/influencers/staleness-config/', {
        threshold_hours,
      });
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.admin.influencerStalenessConfig, data);
      queryClient.invalidateQueries({ queryKey: ['admin', 'influencers'] });
    },
  });
}

export function useAdminForceRefreshInfluencer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (influencerId: number | string) => {
      return adminApi.post(`/influencers/${influencerId}/force-refresh/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'influencers'] });
    },
  });
}

export function useAdminResetInfluencerFailures() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (influencerId: number | string) => {
      return adminApi.post(`/influencers/${influencerId}/reset-failures/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'influencers'] });
    },
  });
}

export function useAdminRefetchAllInfluencers() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ only_stale }: { only_stale: boolean }) => {
      return adminApi.post<{ message?: string; count?: number }>('/influencers/refetch-all/', {
        only_stale,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'influencers'] });
    },
  });
}

export interface CreateAdminInfluencerPayload {
  display_name: string;
  niche: string;
  ig_handle?: string;
  tiktok_handle?: string;
  x_handle?: string;
}

export function useAdminCreateInfluencer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateAdminInfluencerPayload) => {
      return adminApi.post('/influencers/', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'influencers'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
    },
  });
}

export function useAdminDeleteInfluencer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (influencerId: number | string) => {
      return adminApi.delete(`/influencers/${influencerId}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'influencers'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
    },
  });
}

// ==========================================
// Reports Mutations
// ==========================================

export function useAdminRetryReport() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (reportId: number | string) => {
      return adminApi.post(`/reports/${reportId}/retry/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
    },
  });
}

export function useAdminDeleteReport() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (reportId: number | string) => {
      return adminApi.delete(`/reports/${reportId}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
    },
  });
}

// ==========================================
// System Operations Mutations
// ==========================================

export function useAdminTestApiKeys() {
  return useMutation({
    mutationFn: async (payload?: { provider?: string }) => {
      return adminApi.post<any>('/system/test-keys/', { provider: payload?.provider || 'ALL' });
    },
  });
}

export function useAdminDeleteErrorPost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (postId: number | string) => {
      return adminApi.delete(`/system/error-posts/${postId}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'error-queue'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
    },
  });
}

export function useAdminRetryErrorPost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (postId: number | string) => {
      return adminApi.post(`/system/retry-post/${postId}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'error-queue'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
    },
  });
}

export function useAdminRetryScraperJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (jobId: number | string) => {
      return adminApi.post(`/system/retry-job/${jobId}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'scraper-jobs'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
    },
  });
}

// ==========================================
// User & Invitation Mutations
// ==========================================

export function useAdminDeleteUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (userId: number | string) => {
      return adminApi.delete(`/users/${userId}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
    },
  });
}

export function useAdminToggleUserActive() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (userId: number | string) => {
      return adminApi.post(`/users/${userId}/toggle-active/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
}

export function useAdminSetUserRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ userId, admin_role }: { userId: number | string; admin_role: AdminRole }) => {
      return adminApi.post(`/users/${userId}/set-admin-role/`, { admin_role });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
}

export function useAdminSendInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ email, admin_role }: { email: string; admin_role: AdminRole }) => {
      return adminApi.post('/invitations/', { email, admin_role });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.invitations });
    },
  });
}

export function useAdminRevokeInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (inviteId: number | string) => {
      return adminApi.delete(`/invitations/${inviteId}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.invitations });
    },
  });
}

// ==========================================
// Workspace Mutations
// ==========================================

export function useAdminDeleteWorkspace() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (workspaceId: number | string) => {
      return adminApi.delete(`/workspaces/${workspaceId}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'workspaces'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
    },
  });
}
