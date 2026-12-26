'use client';

import React, { useEffect } from 'react';
import {
  QueryClient,
  QueryClientProvider,
  QueryCache,
  MutationCache,
  isServer,
} from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import { ApiError, InsufficientCreditsError } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useAuthStore } from '@/stores/authStore';

// Lazy-load DevTools strictly in development - eliminates production bundle bloat and build failures
const ReactQueryDevtools =
  process.env.NODE_ENV === 'development'
    ? React.lazy(() =>
        import('@tanstack/react-query-devtools').then((mod) => ({
          default: mod.ReactQueryDevtools,
        }))
      )
    : () => null;

function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) return false;
  if (error instanceof InsufficientCreditsError) return false;
  if (error instanceof ApiError && [400, 401, 402, 403, 404, 422, 429].includes(error.status)) {
    return false;
  }
  if ((error as any)?.status === 402 || (error as any)?.code === 'INSUFFICIENT_CREDITS') {
    return false;
  }
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    // Do not retry 401 (handled by redirect), 403, or 404
    if (msg.includes('401') || msg.includes('unauthorized') || msg.includes('session expired')) return false;
    if (msg.includes('403') || msg.includes('permission') || msg.includes('forbidden')) return false;
    if (msg.includes('404') || msg.includes('not found')) return false;
  }
  return true;
}

function makeQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        // Guard against SSR execution to prevent hydration mismatch
        if (isServer) return;
        if (query.meta?.suppressGlobalError) return;
        // Suppress toasts for 401s (handled by redirect) and 402s (handled by PaywallModal)
        if ((error as any)?.status === 402 || (error as any)?.code === 'INSUFFICIENT_CREDITS') return;
        if (error.message?.includes('Session expired') || error.message?.includes('401')) return;
        toast.error(query.meta?.errorMessage || error.message || 'An error occurred while fetching data.');
      },
    }),
    mutationCache: new MutationCache({
      onSuccess: () => {
        if (isServer) return;
        const qc = getQueryClient();
        qc.invalidateQueries({ queryKey: queryKeys.billing.wallet });
        qc.invalidateQueries({ queryKey: queryKeys.billing.ledgerAll });
      },
      onError: (error, _variables, _context, mutation) => {
        if (isServer) return;
        if (mutation.meta?.suppressGlobalError) return;
        if ((error as any)?.status === 402 || (error as any)?.code === 'INSUFFICIENT_CREDITS') return;
        if (error.message?.includes('Session expired') || error.message?.includes('401')) return;
        toast.error(mutation.meta?.errorMessage || error.message || 'Action failed. Please try again.');
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        gcTime: 15 * 60 * 1000,
        retry: shouldRetry,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
      },
      mutations: {
        retry: 0,
        networkMode: 'always', // Fail fast when offline for immediate feedback
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined = undefined;

export function getQueryClient(): QueryClient {
  if (isServer) {
    return makeQueryClient();
  }
  if (!browserQueryClient) {
    browserQueryClient = makeQueryClient();
  }
  return browserQueryClient;
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();

  useEffect(() => {
    useAuthStore.getState().initSession();
    const handleMutationSuccess = () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.billing.wallet });
      queryClient.invalidateQueries({ queryKey: queryKeys.billing.ledgerAll });
    };
    window.addEventListener('senti:mutation-success', handleMutationSuccess);
    return () => window.removeEventListener('senti:mutation-success', handleMutationSuccess);
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {process.env.NODE_ENV === 'development' && (
        <React.Suspense fallback={null}>
          <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-right" />
        </React.Suspense>
      )}
    </QueryClientProvider>
  );
}
