'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { isTrustedPaystackUrl } from '@/lib/billing';
import { queryKeys } from '@/lib/queryKeys';
import { SubscriptionPlan, UserWallet } from '@/lib/types';

export { isTrustedPaystackUrl };

export interface InitializeCheckoutResponse {
  reference: string;
  amount_kobo: number;
  amount_ngn: string;
  currency: string;
  credits?: number;
  plan?: SubscriptionPlan;
  authorization_url: string;
  access_code?: string;
}

export interface VerifyPaymentResponse {
  verified: boolean;
  reference: string;
  credits_added: number;
  already_processed: boolean;
  credit_balance: number;
  wallet?: UserWallet;
}

export function useInitializeTopUp() {
  return useMutation({
    mutationFn: (payload: { credits: number; pack_id?: number; callback_url?: string }) =>
      api.post<InitializeCheckoutResponse>('/billing/topup/initialize/', payload),
    meta: { suppressGlobalError: true },
  });
}

export function useVerifyTopUp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reference: string) =>
      api.post<VerifyPaymentResponse>('/billing/topup/verify/', { reference }),
    meta: { suppressGlobalError: true },
    onSuccess: (data) => {
      if (data?.wallet) {
        qc.setQueryData(queryKeys.billing.walletByWorkspace(null), data.wallet);
      }
      qc.invalidateQueries({ queryKey: queryKeys.billing.wallet });
      qc.invalidateQueries({ queryKey: queryKeys.billing.ledgerAll });
      qc.invalidateQueries({ queryKey: queryKeys.auth.me });
    },
  });
}

export function useInitializeSubscription() {
  return useMutation({
    mutationFn: (payload: { plan_id: number; callback_url?: string }) =>
      api.post<InitializeCheckoutResponse>('/billing/subscribe/initialize/', payload),
    meta: { suppressGlobalError: true },
  });
}

export function useVerifySubscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reference: string) =>
      api.post<VerifyPaymentResponse>('/billing/subscribe/verify/', { reference }),
    meta: { suppressGlobalError: true },
    onSuccess: (data) => {
      if (data?.wallet) {
        qc.setQueryData(queryKeys.billing.walletByWorkspace(null), data.wallet);
      }
      qc.invalidateQueries({ queryKey: queryKeys.billing.wallet });
      qc.invalidateQueries({ queryKey: queryKeys.billing.ledgerAll });
      qc.invalidateQueries({ queryKey: queryKeys.auth.me });
    },
  });
}

export function useCancelSubscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api.post<{
        cancelled: boolean;
        subscription_status: string;
        credit_balance: number;
        detail?: string;
        wallet?: UserWallet;
      }>('/billing/subscribe/cancel/'),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.billing.wallet });
      qc.invalidateQueries({ queryKey: queryKeys.billing.ledgerAll });
    },
  });
}

export function useVerifyEmail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (token: string) =>
      api.post<{
        verified: boolean;
        email?: string;
        trial_granted: boolean;
        credit_balance: number;
        detail?: string;
      }>('/auth/verify-email/', { token }, { skipAuth: true }),
    meta: { suppressGlobalError: true },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.auth.me });
      qc.invalidateQueries({ queryKey: queryKeys.billing.wallet });
      qc.invalidateQueries({ queryKey: queryKeys.billing.ledgerAll });
    },
  });
}

export function useResendVerification() {
  return useMutation({
    mutationFn: () =>
      api.post<{ detail: string }>('/auth/resend-verification/'),
    meta: { suppressGlobalError: true },
  });
}
