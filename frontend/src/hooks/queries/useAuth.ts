'use client';

import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';
import { useAuthStore, safeStorage } from '@/stores/authStore';
import { User, Workspace, Brand, InviteDetails } from '@/lib/types';

/**
 * Retrieves the current authenticated user's profile.
 * Endpoint: GET /api/v1/auth/me/
 */
export function useCurrentUser() {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery({
    queryKey: queryKeys.auth.me,
    queryFn: async ({ signal }) => {
      const user = await api.get<User>('/auth/me/', { signal });
      if (user?.id) {
        const localAvatar = safeStorage.getItem(`sentimentri_avatar_${user.id}`);
        if (localAvatar) {
          user.avatar_url = localAvatar;
        }
      }
      return user;
    },
    enabled: isHydrated && Boolean(token),
    staleTime: 1000 * 60 * 5, // 5 minutes
    gcTime: 1000 * 60 * 30, // 30 minutes
    refetchOnWindowFocus: (query) => query.state.data?.is_email_verified === false,
    retry: false,
  });
}

/**
 * Retrieves all workspaces the authenticated user belongs to.
 * Endpoint: GET /api/v1/auth/workspaces/
 */
export function useUserWorkspaces() {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery({
    queryKey: queryKeys.workspaces.all,
    queryFn: async ({ signal }) => {
      return api.get<Workspace[]>('/auth/workspaces/', { signal });
    },
    enabled: isHydrated && Boolean(token),
    staleTime: 1000 * 60 * 5, // 5 minutes
    gcTime: 1000 * 60 * 30,
    retry: false,
  });
}

/**
 * Retrieves all brands associated with the specified workspace.
 * Endpoint: GET /api/v1/auth/brands/?workspace_id=${workspaceId}
 */
export function useWorkspaceBrands(workspaceId: number | null | undefined) {
  const token = useAuthStore((s) => s.token);

  return useQuery({
    queryKey: queryKeys.workspaces.brands(workspaceId as number),
    queryFn: async ({ signal }) => {
      return api.get<Brand[]>('/auth/brands/', {
        params: { workspace_id: workspaceId! },
        signal,
      });
    },
    enabled: Boolean(token) && Boolean(workspaceId),
    staleTime: 1000 * 60 * 2, // 2 minutes
    gcTime: 1000 * 60 * 15,
  });
}

/**
 * Retrieves workspace invitation details by verification token.
 * Endpoint: GET /api/v1/auth/invitations/accept/?token=${token}
 */
export function useInviteDetails(token: string) {
  return useQuery<InviteDetails>({
    queryKey: queryKeys.auth.invite(token),
    queryFn: async ({ signal }) => {
      return api.get<InviteDetails>('/auth/invitations/accept/', {
        params: { token },
        signal,
      });
    },
    enabled: Boolean(token),
    staleTime: 1000 * 60 * 10,
    retry: false,
  });
}
