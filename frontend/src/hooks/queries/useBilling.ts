'use client';

import { queryOptions, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useAuthStore } from '@/stores/authStore';
import {
  CreditLedgerEntry,
  CreditTopUpConfig,
  PaginatedResponse,
  SubscriptionPlan,
  UserWallet,
} from '@/lib/types';

export const publicPlansOptions = () =>
  queryOptions<SubscriptionPlan[]>({
    queryKey: queryKeys.billing.plans,
    queryFn: async ({ signal }) => {
      const data = await api.get<any>('/billing/plans/', { signal, skipAuth: true });
      return Array.isArray(data) ? data : (data?.results || []);
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

export const publicTopUpConfigOptions = () =>
  queryOptions<CreditTopUpConfig>({
    queryKey: queryKeys.billing.topupConfig,
    queryFn: ({ signal }) => api.get<CreditTopUpConfig>('/billing/topup/config/', { signal, skipAuth: true }),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    meta: { suppressGlobalError: true },
  });

export const walletOptions = (enabled: boolean, workspaceId?: number | null) =>
  queryOptions<UserWallet>({
    queryKey: queryKeys.billing.walletByWorkspace(workspaceId),
    queryFn: ({ signal }) =>
      api.get<UserWallet>('/billing/wallet/', {
        params: workspaceId ? { workspace_id: workspaceId } : { scope: 'personal' },
        signal,
      }),
    enabled,
    staleTime: 30 * 1000,
  });

export const creditLedgerOptions = (
  filters: { page?: number; entry_type?: string } = {},
  enabled: boolean
) =>
  queryOptions<PaginatedResponse<CreditLedgerEntry>>({
    queryKey: queryKeys.billing.ledger(filters),
    queryFn: ({ signal }) =>
      api.get<PaginatedResponse<CreditLedgerEntry>>('/billing/ledger/', {
        params: {
          page: filters.page || 1,
          entry_type: filters.entry_type || undefined,
        },
        signal,
      }),
    enabled,
    staleTime: 30 * 1000,
  });

export function usePublicPlans() {
  return useQuery(publicPlansOptions());
}

export function usePublicTopUpConfig() {
  return useQuery(publicTopUpConfigOptions());
}

export function useWallet() {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  return useQuery(walletOptions(isHydrated && Boolean(token)));
}

export function useCreditLedger(filters: { page?: number; entry_type?: string } = {}) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  return useQuery(creditLedgerOptions(filters, isHydrated && Boolean(token)));
}

export function useIsEnterprisePlan(workspaceId?: number | null): boolean {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const { data: wallet } = useQuery(
    walletOptions(isHydrated && Boolean(token) && Boolean(workspaceId), workspaceId)
  );
  const slug = (wallet?.plan?.slug || '').toLowerCase();
  const name = (wallet?.plan?.name || '').toLowerCase();
  return Boolean(
    wallet?.subscription_status === 'active' &&
      (slug.includes('enterprise') || name.includes('enterprise'))
  );
}
