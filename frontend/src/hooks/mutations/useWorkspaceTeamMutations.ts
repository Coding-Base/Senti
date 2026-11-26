'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';
import { Workspace } from '@/lib/types';

/**
 * Mutation for sending an email invitation to join a workspace.
 * Endpoint: POST /api/v1/auth/workspaces/${workspaceId}/invitations/
 */
export function useSendWorkspaceInvitation(workspaceId?: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { email: string; role: 'ADMIN' | 'VIEWER'; workspaceId?: number }) => {
      const targetWsId = payload.workspaceId || workspaceId;
      if (!targetWsId) throw new Error('Workspace ID is required.');
      return api.post(`/auth/workspaces/${targetWsId}/invitations/`, {
        email: payload.email,
        role: payload.role,
      });
    },
    onSuccess: (_data, variables) => {
      const targetWsId = variables.workspaceId || workspaceId;
      if (targetWsId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.invitations(targetWsId) });
      }
    },
  });
}

/**
 * Mutation for updating a member's role in a workspace.
 * Endpoint: PATCH /api/v1/auth/workspaces/${workspaceId}/members/${memberId}/
 */
export function useUpdateWorkspaceMemberRole(workspaceId?: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { memberId: number; role: 'ADMIN' | 'VIEWER'; workspaceId?: number }) => {
      const targetWsId = payload.workspaceId || workspaceId;
      if (!targetWsId) throw new Error('Workspace ID is required.');
      return api.patch(`/auth/workspaces/${targetWsId}/members/${payload.memberId}/`, {
        role: payload.role,
      });
    },
    onSuccess: (_data, variables) => {
      const targetWsId = variables.workspaceId || workspaceId;
      if (targetWsId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.members(targetWsId) });
      }
    },
  });
}

/**
 * Mutation for removing a member from a workspace.
 * Endpoint: DELETE /api/v1/auth/workspaces/${workspaceId}/members/${memberId}/
 */
export function useRemoveWorkspaceMember(workspaceId?: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { memberId: number; workspaceId?: number } | number) => {
      const memberId = typeof payload === 'number' ? payload : payload.memberId;
      const targetWsId = typeof payload === 'object' && payload.workspaceId ? payload.workspaceId : workspaceId;
      if (!targetWsId) throw new Error('Workspace ID is required.');
      return api.delete(`/auth/workspaces/${targetWsId}/members/${memberId}/remove/`);
    },
    onSuccess: (_data, variables) => {
      const targetWsId = typeof variables === 'object' && variables.workspaceId ? variables.workspaceId : workspaceId;
      if (targetWsId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.members(targetWsId) });
      }
    },
  });
}

/**
 * Mutation for revoking a pending invitation.
 * Endpoint: DELETE /api/v1/auth/workspaces/${workspaceId}/invitations/${inviteId}/revoke/
 */
export function useRevokeWorkspaceInvitation(workspaceId?: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { inviteId: number; workspaceId?: number } | number) => {
      const inviteId = typeof payload === 'number' ? payload : payload.inviteId;
      const targetWsId = typeof payload === 'object' && payload.workspaceId ? payload.workspaceId : workspaceId;
      if (!targetWsId) throw new Error('Workspace ID is required.');
      return api.delete(`/auth/workspaces/${targetWsId}/invitations/${inviteId}/revoke/`);
    },
    onSuccess: (_data, variables) => {
      const targetWsId = typeof variables === 'object' && variables.workspaceId ? variables.workspaceId : workspaceId;
      if (targetWsId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.invitations(targetWsId) });
      }
    },
  });
}

export type UpdateWorkspaceSettingsPayload = Partial<Workspace>;

/**
 * Mutation for updating workspace configuration & settings.
 * Endpoint: PATCH /api/v1/auth/workspaces/${workspaceId}/
 */
export function useUpdateWorkspaceSettings(workspaceId?: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { data: UpdateWorkspaceSettingsPayload; workspaceId?: number } | UpdateWorkspaceSettingsPayload) => {
      const hasNested = 'data' in payload && payload.data !== undefined;
      const body = hasNested ? payload.data : payload;
      const targetWsId = (hasNested ? payload.workspaceId : undefined) || workspaceId;
      if (!targetWsId) throw new Error('Workspace ID is required.');
      return api.patch<Workspace>(`/auth/workspaces/${targetWsId}/`, body);
    },
    onSuccess: (updatedWorkspace, variables) => {
      const hasNested = typeof variables === 'object' && 'workspaceId' in variables;
      const targetWsId = (hasNested ? variables.workspaceId : undefined) || workspaceId;
      if (targetWsId && updatedWorkspace) {
        queryClient.setQueryData(queryKeys.workspaces.detail(targetWsId), updatedWorkspace);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
    },
  });
}
