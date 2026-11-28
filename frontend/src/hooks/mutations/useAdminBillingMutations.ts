'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/lib/adminApi';
import { queryKeys } from '@/lib/queryKeys';
import {
  AdminRole,
  AdminSubscriptionPlan,
  AdminUser,
  CreditTopUpConfig,
  CreditTopUpPack,
  IPBlacklistEntry,
  PaginatedResponse,
} from '@/lib/types';

export interface PlanPayload {
  name: string;
  slug: string;
  description?: string;
  price_ngn: string | number;
  price_usd?: string | number;
  currency?: string;
  credits_per_cycle: number;
  cycle_days?: number;
  is_free_trial?: boolean;
  is_active?: boolean;
  is_archived?: boolean;
  sort_order?: number;
}

export function useCreateAdminPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: PlanPayload) =>
      adminApi.post<AdminSubscriptionPlan>('/billing/plans/', payload),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.plans });
      qc.invalidateQueries({ queryKey: queryKeys.billing.plans });
    },
  });
}

export function useUpdateAdminPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<PlanPayload> }) =>
      adminApi.patch<AdminSubscriptionPlan>(`/billing/plans/${id}/`, data),
    meta: { suppressGlobalError: true },
    onMutate: async ({ id, data }) => {
      await qc.cancelQueries({ queryKey: queryKeys.admin.billing.plans });
      const prev = qc.getQueryData<AdminSubscriptionPlan[]>(queryKeys.admin.billing.plans);
      if (prev) {
        qc.setQueryData<AdminSubscriptionPlan[]>(
          queryKeys.admin.billing.plans,
          prev.map((p) => (p.id === id ? ({ ...p, ...data } as AdminSubscriptionPlan) : p))
        );
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(queryKeys.admin.billing.plans, ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.plans });
      qc.invalidateQueries({ queryKey: queryKeys.billing.plans });
    },
  });
}

export function useArchiveOrDeleteAdminPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => adminApi.delete(`/billing/plans/${id}/`),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.plans });
      qc.invalidateQueries({ queryKey: queryKeys.billing.plans });
    },
  });
}

export function useSyncPlanToPaystack() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, force }: { id: number; force?: boolean }) =>
      adminApi.post<AdminSubscriptionPlan>(
        `/billing/plans/${id}/sync-paystack/`,
        force ? { force: true } : {}
      ),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.plans });
    },
  });
}

export function useUpdateAdminTopUpConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      rate_per_credit_kobo: number;
      rate_per_credit_usd_cents?: number;
      currency?: string;
      min_credits: number;
      max_credits: number;
    }) =>
      adminApi.patch<CreditTopUpConfig & { deactivated_packs?: string[] }>(
        '/billing/topup-config/',
        payload
      ),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.topupConfig });
      qc.invalidateQueries({ queryKey: queryKeys.billing.topupConfig });
    },
  });
}

export function useCreateTopUpPack() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      name: string;
      credits: number;
      sort_order?: number;
      is_active?: boolean;
    }) => adminApi.post<CreditTopUpPack>('/billing/topup-packs/', payload),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.topupConfig });
      qc.invalidateQueries({ queryKey: queryKeys.billing.topupConfig });
    },
  });
}

export function useUpdateTopUpPack() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: number;
      data: Partial<{ name: string; credits: number; sort_order: number; is_active: boolean }>;
    }) => adminApi.patch<CreditTopUpPack>(`/billing/topup-packs/${id}/`, data),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.topupConfig });
      qc.invalidateQueries({ queryKey: queryKeys.billing.topupConfig });
    },
  });
}

export function useDeleteTopUpPack() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => adminApi.delete(`/billing/topup-packs/${id}/`),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.topupConfig });
      qc.invalidateQueries({ queryKey: queryKeys.billing.topupConfig });
    },
  });
}

export function useAdminAdjustUserCredits() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      userId,
      mode,
      credits,
      reason,
    }: {
      userId: number;
      mode: 'grant' | 'deduct' | 'set';
      credits: number;
      reason: string;
    }) =>
      adminApi.post<{ credit_balance: number; credits_added?: number; credits_deducted?: number }>(
        `/users/${userId}/credits/${mode}/`,
        { credits, reason }
      ),
    meta: { suppressGlobalError: true },
    onSuccess: (_data, { userId }) => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.userWallet(userId) });
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.overview });
      qc.invalidateQueries({ queryKey: queryKeys.admin.usersAll });
    },
  });
}

export function useCreateBlockedDomain() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { domain: string; reason?: string }) =>
      adminApi.post('/billing/blocked-domains/', payload),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.blockedDomainsAll });
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.overview });
    },
  });
}

export function useDeleteBlockedDomain() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => adminApi.delete(`/billing/blocked-domains/${id}/`),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.blockedDomainsAll });
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.overview });
    },
  });
}

export function useCreateIPBan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      ip_address: string;
      cidr_range?: string;
      reason?: string;
      is_active?: boolean;
      expires_at?: string | null;
    }) => adminApi.post<IPBlacklistEntry>('/billing/ip-blacklist/', payload),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.ipBlacklistAll });
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.overview });
    },
  });
}

export function useToggleIPBan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) =>
      adminApi.patch<IPBlacklistEntry>(`/billing/ip-blacklist/${id}/`, { is_active }),
    meta: { suppressGlobalError: true },
    onMutate: async ({ id, is_active }) => {
      await qc.cancelQueries({ queryKey: queryKeys.admin.billing.ipBlacklistAll });
      const snapshots = qc.getQueriesData<PaginatedResponse<IPBlacklistEntry>>({
        queryKey: queryKeys.admin.billing.ipBlacklistAll,
      });
      qc.setQueriesData<PaginatedResponse<IPBlacklistEntry>>(
        { queryKey: queryKeys.admin.billing.ipBlacklistAll },
        (old) =>
          old?.results
            ? {
                ...old,
                results: old.results.map((item) =>
                  item.id === id ? { ...item, is_active } : item
                ),
              }
            : old
      );
      return { snapshots };
    },
    onError: (_err, _vars, ctx) => {
      ctx?.snapshots?.forEach(([key, data]) => {
        qc.setQueryData(key, data);
      });
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.ipBlacklistAll });
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.overview });
    },
  });
}

export function useDeleteIPBan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => adminApi.delete(`/billing/ip-blacklist/${id}/`),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.ipBlacklistAll });
      qc.invalidateQueries({ queryKey: queryKeys.admin.billing.overview });
    },
  });
}

export function useDeleteAdminUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => adminApi.delete(`/users/${id}/`),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.usersAll });
    },
  });
}

export function useToggleAdminUserActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (user: AdminUser) => adminApi.post(`/users/${user.id}/toggle-active/`),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.usersAll });
    },
  });
}

export function useSetAdminUserRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ user, newRole }: { user: AdminUser; newRole: AdminRole }) =>
      adminApi.post(`/users/${user.id}/set-admin-role/`, { admin_role: newRole }),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.usersAll });
    },
  });
}

export function useSendAdminInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { email: string; admin_role: AdminRole }) =>
      adminApi.post('/invitations/', payload),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.invitations });
    },
  });
}

export function useRevokeAdminInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (inviteId: number) => adminApi.delete(`/invitations/${inviteId}/`),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.invitations });
    },
  });
}

export function useAdminLogin() {
  return useMutation({
    mutationFn: (payload: { email: string; password: string }) =>
      adminApi.post<{ access: string; user: AdminUser }>('/auth/login/', {
        email: payload.email.trim(),
        password: payload.password,
      }),
    meta: { suppressGlobalError: true },
  });
}
