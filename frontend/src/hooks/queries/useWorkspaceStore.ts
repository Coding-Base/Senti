'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, BASE_URL } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { AssetType, WorkspaceAsset, WorkspaceBrandKit, WorkspaceStoreSummary } from '@/lib/slideTypes';

export const workspaceStoreKey = (workspaceId?: number | null) =>
  ['workspace-store', workspaceId ?? 'none'] as const;

export function useWorkspaceStore(workspaceId?: number | null) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<WorkspaceStoreSummary>({
    queryKey: workspaceStoreKey(workspaceId),
    queryFn: async ({ signal }) =>
      api.get<WorkspaceStoreSummary>('/reports/workspace-store/summary/', {
        params: workspaceId ? { workspace_id: workspaceId } : undefined,
        signal,
      }),
    enabled: isHydrated && Boolean(token) && Boolean(workspaceId),
    staleTime: 1000 * 60,
  });
}

export function useUploadWorkspaceAsset(workspaceId?: number | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { file: File; asset_type: AssetType; name?: string }) => {
      const formData = new FormData();
      formData.append('file', payload.file);
      formData.append('asset_type', payload.asset_type);
      if (payload.name) formData.append('name', payload.name);
      if (workspaceId) formData.append('workspace_id', String(workspaceId));

      const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (workspaceId) headers['X-Workspace-ID'] = String(workspaceId);

      const res = await fetch(`${BASE_URL}/reports/workspace-store/assets/`, {
        method: 'POST',
        headers,
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          data?.detail ||
          data?.file?.[0] ||
          data?.error ||
          'Failed to upload asset.';
        throw new Error(msg);
      }
      return data as WorkspaceAsset;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workspaceStoreKey(workspaceId) });
    },
  });
}

export function useDeleteWorkspaceAsset(workspaceId?: number | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assetId: number) =>
      api.delete(`/reports/workspace-store/assets/${assetId}/`, {
        params: workspaceId ? { workspace_id: workspaceId } : undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workspaceStoreKey(workspaceId) });
    },
  });
}

export function useCreateBrandKit(workspaceId?: number | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: Partial<WorkspaceBrandKit>) =>
      api.post<WorkspaceBrandKit>('/reports/workspace-store/brand-kits/', {
        ...payload,
        workspace_id: workspaceId,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workspaceStoreKey(workspaceId) });
    },
  });
}

export function useUpdateBrandKit(workspaceId?: number | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<WorkspaceBrandKit> & { id: number }) =>
      api.patch<WorkspaceBrandKit>(`/reports/workspace-store/brand-kits/${id}/`, {
        ...payload,
        workspace_id: workspaceId,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workspaceStoreKey(workspaceId) });
    },
  });
}

export function useDeleteBrandKit(workspaceId?: number | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (kitId: number) =>
      api.delete(`/reports/workspace-store/brand-kits/${kitId}/`, {
        params: workspaceId ? { workspace_id: workspaceId } : undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workspaceStoreKey(workspaceId) });
    },
  });
}

/**
 * Module-level cache of authenticated asset blob URLs keyed by assetId
 * so switching slides does not re-fetch the same logos/media repeatedly.
 */
const assetUrlCache = new Map<number, string>();
const assetInFlight = new Map<number, Promise<string | null>>();

async function fetchAuthenticatedAssetUrl(assetId: number): Promise<string | null> {
  const cached = assetUrlCache.get(assetId);
  if (cached) return cached;

  const existing = assetInFlight.get(assetId);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const token = useAuthStore.getState().token || (typeof window !== 'undefined' ? localStorage.getItem('access_token') : null);
      const wsId = useAuthStore.getState().activeWorkspace?.id || (typeof window !== 'undefined' ? localStorage.getItem('active_workspace_id') : null);
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (wsId) headers['X-Workspace-ID'] = String(wsId);

      const res = await fetch(`${BASE_URL}/reports/workspace-store/assets/${assetId}/content/`, { headers });
      if (!res.ok) return null;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      assetUrlCache.set(assetId, url);
      return url;
    } catch {
      return null;
    } finally {
      assetInFlight.delete(assetId);
    }
  })();

  assetInFlight.set(assetId, promise);
  return promise;
}

export function useAuthenticatedAssetUrl(assetId?: number | null): string | null {
  const [objectUrl, setObjectUrl] = useState<string | null>(() =>
    assetId ? assetUrlCache.get(assetId) ?? null : null
  );

  useEffect(() => {
    if (!assetId) {
      setObjectUrl(null);
      return;
    }
    let active = true;
    fetchAuthenticatedAssetUrl(assetId).then((url) => {
      if (active) setObjectUrl(url);
    });
    return () => {
      active = false;
    };
  }, [assetId]);

  return objectUrl;
}
