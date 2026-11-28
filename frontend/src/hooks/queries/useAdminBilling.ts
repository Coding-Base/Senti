'use client';

import { queryOptions, useQuery } from '@tanstack/react-query';
import { adminApi } from '@/lib/adminApi';
import { queryKeys } from '@/lib/queryKeys';
import {
  AdminBillingOverview,
  AdminDashboardData,
  AdminInvitation,
  AdminSubscriptionPlan,
  AdminUser,
  AdminUserWalletDetail,
  BlockedEmailDomain,
  CreditTopUpConfig,
  IPBlacklistEntry,
  PaginatedResponse,
  PaymentTransactionItem,
} from '@/lib/types';

export const adminUsersOptions = (filters: {
  page?: number;
  search?: string;
  role?: string;
  admin_role?: string;
} = {}) =>
  queryOptions<PaginatedResponse<AdminUser>>({
    queryKey: queryKeys.admin.users(filters),
    queryFn: ({ signal }) =>
      adminApi.get('/users/', {
        params: {
          page: filters.page || 1,
          search: filters.search || undefined,
          role: filters.role || undefined,
          admin_role: filters.admin_role || undefined,
        },
        signal,
      }),
    staleTime: 30 * 1000,
  });

export const adminInvitationsOptions = (enabled = true) =>
  queryOptions<AdminInvitation[]>({
    queryKey: queryKeys.admin.invitations,
    queryFn: async ({ signal }) => {
      const data = await adminApi.get<any>('/invitations/', { signal });
      return data?.results || (Array.isArray(data) ? data : []);
    },
    enabled,
    staleTime: 30 * 1000,
  });

export const adminBillingOverviewOptions = () =>
  queryOptions<AdminBillingOverview>({
    queryKey: queryKeys.admin.billing.overview,
    queryFn: ({ signal }) => adminApi.get('/billing/overview/', { signal }),
    staleTime: 30 * 1000,
  });

export const adminBillingPlansOptions = () =>
  queryOptions<AdminSubscriptionPlan[]>({
    queryKey: queryKeys.admin.billing.plans,
    queryFn: async ({ signal }) => {
      const data = await adminApi.get<any>('/billing/plans/', { signal });
      return Array.isArray(data) ? data : (data?.results || []);
    },
    staleTime: 60 * 1000,
  });

export const adminTopUpConfigOptions = () =>
  queryOptions<CreditTopUpConfig>({
    queryKey: queryKeys.admin.billing.topupConfig,
    queryFn: ({ signal }) => adminApi.get('/billing/topup-config/', { signal }),
    staleTime: 60 * 1000,
  });

export const adminBillingTransactionsOptions = (filters: {
  page?: number;
  status?: string;
  transaction_type?: string;
  search?: string;
} = {}) =>
  queryOptions<PaginatedResponse<PaymentTransactionItem>>({
    queryKey: queryKeys.admin.billing.transactions(filters),
    queryFn: ({ signal }) =>
      adminApi.get('/billing/transactions/', {
        params: {
          page: filters.page || 1,
          status: filters.status || undefined,
          transaction_type: filters.transaction_type || undefined,
          search: filters.search || undefined,
        },
        signal,
      }),
    staleTime: 30 * 1000,
  });

export const adminBlockedDomainsOptions = (filters: { page?: number; search?: string } = {}) =>
  queryOptions<PaginatedResponse<BlockedEmailDomain>>({
    queryKey: queryKeys.admin.billing.blockedDomains(filters),
    queryFn: ({ signal }) =>
      adminApi.get('/billing/blocked-domains/', {
        params: {
          page: filters.page || 1,
          search: filters.search || undefined,
        },
        signal,
      }),
    staleTime: 30 * 1000,
  });

export const adminIPBlacklistOptions = (filters: {
  page?: number;
  search?: string;
  is_active?: string;
} = {}) =>
  queryOptions<PaginatedResponse<IPBlacklistEntry>>({
    queryKey: queryKeys.admin.billing.ipBlacklist(filters),
    queryFn: ({ signal }) =>
      adminApi.get('/billing/ip-blacklist/', {
        params: {
          page: filters.page || 1,
          search: filters.search || undefined,
          is_active: filters.is_active || undefined,
        },
        signal,
      }),
    staleTime: 20 * 1000,
  });

export const adminUserWalletOptions = (userId: number | null) =>
  queryOptions<AdminUserWalletDetail>({
    queryKey: queryKeys.admin.userWallet(userId ?? 0),
    queryFn: ({ signal }) => adminApi.get(`/users/${userId}/wallet/`, { signal }),
    enabled: Boolean(userId),
    staleTime: 15 * 1000,
  });

export function useAdminBillingOverview() {
  return useQuery(adminBillingOverviewOptions());
}

export function useAdminBillingPlans() {
  return useQuery(adminBillingPlansOptions());
}

export function useAdminTopUpConfig() {
  return useQuery(adminTopUpConfigOptions());
}

export function useAdminBillingTransactions(filters: {
  page?: number;
  status?: string;
  transaction_type?: string;
  search?: string;
} = {}) {
  return useQuery(adminBillingTransactionsOptions(filters));
}

export function useAdminBlockedDomains(filters: { page?: number; search?: string } = {}) {
  return useQuery(adminBlockedDomainsOptions(filters));
}

export function useAdminIPBlacklist(filters: {
  page?: number;
  search?: string;
  is_active?: string;
} = {}) {
  return useQuery(adminIPBlacklistOptions(filters));
}

export function useAdminUserWallet(userId: number | null) {
  return useQuery(adminUserWalletOptions(userId));
}

export function useAdminUsers(filters: {
  page?: number;
  search?: string;
  role?: string;
  admin_role?: string;
} = {}) {
  return useQuery(adminUsersOptions(filters));
}

export function useAdminInvitations(enabled = true) {
  return useQuery(adminInvitationsOptions(enabled));
}

export const adminOverviewOptions = () =>
  queryOptions<AdminDashboardData>({
    queryKey: queryKeys.admin.overview,
    queryFn: ({ signal }) => adminApi.get<AdminDashboardData>('/dashboard/overview/', { signal }),
    staleTime: 30 * 1000,
  });

export function useAdminOverview() {
  return useQuery(adminOverviewOptions());
}
