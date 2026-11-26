'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { NotificationItem, NotificationsResponse, SearchResultItem } from '@/lib/types';

/**
 * Periodically polls the workspace notification aggregation endpoint.
 * Endpoint: GET /api/v1/notifications/
 */
export function useNotifications(enabled = true) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<NotificationsResponse>({
    queryKey: queryKeys.notifications.all,
    queryFn: async ({ signal }) => {
      const res = await api.get<NotificationsResponse>('/notifications/', { signal });
      return {
        unread_count: typeof res.unread_count === 'number' ? res.unread_count : 0,
        results: Array.isArray(res.results) ? res.results : [],
      };
    },
    enabled: isHydrated && Boolean(token) && enabled,
    staleTime: 1000 * 20, // 20 seconds
    refetchInterval: (query) => (query.state.error ? 60000 : 30000), // Resilient backoff
    refetchIntervalInBackground: false,
    meta: {
      suppressGlobalError: true,
    },
  });
}

/**
 * Debounced search across campaigns and influencers for the TopBar search palette.
 */
export function useDebouncedGlobalSearch(searchTerm: string, workspaceId?: number | null) {
  const token = useAuthStore((s) => s.token);
  const [debouncedTerm, setDebouncedTerm] = useState(searchTerm);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedTerm(searchTerm);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  const isDebouncing = searchTerm.trim() !== debouncedTerm.trim();
  const cleanQuery = debouncedTerm.trim().toLowerCase();
  const isEnabled = Boolean(token) && cleanQuery.length >= 2;

  const queryResult = useQuery<SearchResultItem[]>({
    queryKey: queryKeys.search.global(cleanQuery, workspaceId),
    queryFn: async ({ signal }) => {
      const results: SearchResultItem[] = [];

      const [cRes, iRes] = await Promise.allSettled([
        api.get<any>('/campaigns/', {
          params: {
            search: cleanQuery,
            workspace_id: workspaceId || undefined,
            page_size: 5,
          },
          signal,
        }),
        api.get<any>('/influencers/', {
          params: {
            workspace_id: workspaceId || undefined,
          },
          signal,
        }),
      ]);

      if (signal.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      if (cRes.status === 'fulfilled') {
        const campaigns = Array.isArray(cRes.value) ? cRes.value : (cRes.value?.results || []);
        campaigns.slice(0, 4).forEach((c: any) => {
          results.push({
            id: `c-${c.id}`,
            title: c.name,
            subtitle: `Campaign • ${c.brand_name || 'Brand'}`,
            type: 'campaign',
            url: `/campaigns/${c.id}`,
            badge: c.status === 'STOPPED' ? 'PAUSED' : c.status,
          });
        });
      }

      if (iRes.status === 'fulfilled') {
        const creators = Array.isArray(iRes.value) ? iRes.value : (iRes.value?.results || []);
        creators
          .filter((cr: any) =>
            cr.display_name?.toLowerCase().includes(cleanQuery) ||
            cr.ig_handle?.toLowerCase().includes(cleanQuery) ||
            cr.tiktok_handle?.toLowerCase().includes(cleanQuery) ||
            cr.x_handle?.toLowerCase().includes(cleanQuery) ||
            cr.niche?.toLowerCase().includes(cleanQuery)
          )
          .slice(0, 4)
          .forEach((cr: any) => {
            results.push({
              id: `i-${cr.id}`,
              title: cr.display_name,
              subtitle: cr.niche || `@${cr.ig_handle || cr.tiktok_handle || cr.x_handle || 'creator'}`,
              type: 'influencer',
              url: `/influencers/${cr.id}`,
              badge: `${cr.senti_score || 0} Senti`,
            });
          });
      }

      return results;
    },
    enabled: isEnabled,
    staleTime: 1000 * 30, // 30s cache for fast typing
    gcTime: 1000 * 60,
  });

  return {
    ...queryResult,
    data: isEnabled ? (queryResult.data || []) : [],
    isSearching: isDebouncing || (isEnabled && queryResult.isFetching),
    debouncedTerm,
  };
}
