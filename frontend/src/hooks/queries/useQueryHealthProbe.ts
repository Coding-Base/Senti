'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

/**
 * Lightweight probe hook verifying the QueryClient is initialized and
 * reachable within the Next.js component tree.
 */
export function useQueryHealthProbe() {
  const queryClient = useQueryClient();

  return useMemo(() => {
    const defaultOptions = queryClient.getDefaultOptions();
    return {
      isReady: Boolean(queryClient),
      staleTime: defaultOptions.queries?.staleTime,
      gcTime: defaultOptions.queries?.gcTime,
      networkMode: defaultOptions.mutations?.networkMode,
    };
  }, [queryClient]);
}
