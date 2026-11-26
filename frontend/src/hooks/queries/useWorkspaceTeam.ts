'use client';

import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { WorkspaceMember, WorkspaceInvitation } from '@/lib/types';

/**
 * Hook to retrieve members of a workspace.
 * Endpoint: GET /api/v1/auth/workspaces/${workspaceId}/members/
 */
export function useWorkspaceMembers(workspaceId: number | undefined) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<WorkspaceMember[]>({
    queryKey: queryKeys.workspaces.members(workspaceId!),
    queryFn: async ({ signal }) => {
      return api.get<WorkspaceMember[]>(`/auth/workspaces/${workspaceId}/members/`, { signal });
    },
    enabled: isHydrated && Boolean(token) && Boolean(workspaceId),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}

/**
 * Hook to retrieve pending invitations for a workspace.
 * Endpoint: GET /api/v1/auth/workspaces/${workspaceId}/invitations/
 */
export function useWorkspaceInvitations(workspaceId: number | undefined) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<WorkspaceInvitation[]>({
    queryKey: queryKeys.workspaces.invitations(workspaceId!),
    queryFn: async ({ signal }) => {
      return api.get<WorkspaceInvitation[]>(`/auth/workspaces/${workspaceId}/invitations/`, { signal });
    },
    enabled: isHydrated && Boolean(token) && Boolean(workspaceId),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}

export interface AiCreditUsageData {
  total_credits_used?: number;
  total_operations?: number;
  breakdown?: any[];
  [key: string]: any;
}

/**
 * Hook to retrieve AI credit usage metrics for a workspace.
 * Endpoint: GET /api/v1/auth/workspaces/${workspaceId}/ai-credit-usage/
 */
export function useWorkspaceAiCreditUsage(workspaceId: number | undefined, enabled = true) {
  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return useQuery<AiCreditUsageData>({
    queryKey: queryKeys.workspaces.aiCreditUsage(workspaceId!),
    queryFn: async ({ signal }) => {
      return api.get<AiCreditUsageData>(`/auth/workspaces/${workspaceId}/ai-credit-usage/`, { signal });
    },
    enabled: isHydrated && Boolean(token) && Boolean(workspaceId) && enabled,
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}
