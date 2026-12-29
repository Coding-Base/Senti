'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';
import {
  User,
  LoginCredentials,
  TokenResponse,
  RegisterPayload,
  RegisterResponse,
  AcceptInvitePayload,
  AcceptInviteResponse,
  MarkNotificationReadPayload,
  NotificationsResponse,
  GoogleAuthResult,
  GoogleCompleteOnboardingPayload,
  GoogleAuthResponse,
  ForgotPasswordPayload,
  ResetPasswordPayload,
  PasswordResetResponse,
} from '@/lib/types';
import { useAuthStore, safeStorage } from '@/stores/authStore';

function applyAuthenticatedSession(
  queryClient: ReturnType<typeof useQueryClient>,
  setToken: (token: string) => void,
  access: string
) {
  queryClient.clear();
  setToken(access);
  queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
  queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
}

/**
 * Mutation for authenticating user credentials.
 * Endpoint: POST /api/v1/auth/token/
 */
export function useLogin() {
  const queryClient = useQueryClient();
  const setToken = useAuthStore((s) => s.setToken);

  return useMutation({
    mutationFn: async (credentials: LoginCredentials) => {
      return api.post<TokenResponse>(
        '/auth/token/',
        {
          email: credentials.email.trim(),
          password: credentials.password,
        },
        { skipAuth: true }
      );
    },
    onSuccess: (data) => {
      if (data?.access) {
        applyAuthenticatedSession(queryClient, setToken, data.access);
      }
    },
  });
}

/**
 * Mutation for requesting a password reset email.
 * Endpoint: POST /api/v1/auth/forgot-password/
 */
export function useForgotPassword() {
  return useMutation({
    mutationFn: async (payload: ForgotPasswordPayload): Promise<PasswordResetResponse> => {
      return api.post<PasswordResetResponse>(
        '/auth/forgot-password/',
        { email: payload.email.trim() },
        { skipAuth: true }
      );
    },
  });
}

/**
 * Mutation for confirming a password reset with a signed single-use token.
 * Endpoint: POST /api/v1/auth/reset-password/
 */
export function useResetPassword() {
  return useMutation({
    mutationFn: async (payload: ResetPasswordPayload): Promise<PasswordResetResponse> => {
      return api.post<PasswordResetResponse>(
        '/auth/reset-password/',
        {
          token: payload.token,
          new_password: payload.new_password,
        },
        { skipAuth: true }
      );
    },
    onSuccess: () => {
      useAuthStore.getState().logout();
    },
  });
}

/**
 * Mutation for registering a new user account & workspace.
 * Endpoint: POST /api/v1/auth/register/
 */
export function useRegister() {
  return useMutation({
    mutationFn: async (payload: RegisterPayload) => {
      return api.post<RegisterResponse>(
        '/auth/register/',
        {
          email: payload.email.trim(),
          password: payload.password,
          role: payload.role || 'ADMIN',
          workspace_name: payload.workspace_name.trim(),
          workspace_type: payload.workspace_type || 'AGENCY',
        },
        { skipAuth: true }
      );
    },
  });
}

/**
 * Mutation for accepting a workspace invitation.
 * Endpoint: POST /api/v1/auth/invitations/accept/
 */
export function useAcceptInvite() {
  const queryClient = useQueryClient();
  const setToken = useAuthStore((s) => s.setToken);
  const setActiveWorkspaceId = useAuthStore((s) => s.setActiveWorkspaceId);

  return useMutation({
    mutationFn: async (payload: AcceptInvitePayload) => {
      return api.post<AcceptInviteResponse>('/auth/invitations/accept/', {
        token: payload.token,
        password: payload.password || undefined,
        full_name: payload.full_name || undefined,
      });
    },
    onSuccess: (data) => {
      if (data?.tokens?.access) {
        setToken(data.tokens.access);
        if (data.active_workspace_id) {
          setActiveWorkspaceId(data.active_workspace_id);
        }
        queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
        queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all });
      }
    },
  });
}

/**
 * Mutation for marking notifications as read.
 * Endpoint: POST /api/v1/notifications/
 * Supports single ID ({ id: string }) or all IDs ({ all_ids: string[] }).
 */
export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: MarkNotificationReadPayload | string) => {
      const body = typeof payload === 'string' ? { id: payload } : payload;
      return api.post<{ message: string; read_count?: number }>('/notifications/', body);
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.notifications.all });
      const previous = queryClient.getQueryData<NotificationsResponse>(queryKeys.notifications.all);

      if (previous && previous.results) {
        const idToMark = typeof payload === 'string' ? payload : payload.id ? String(payload.id) : undefined;
        const allIdsToMark = typeof payload !== 'string' ? payload.all_ids : undefined;
        const allIdsSet = allIdsToMark ? new Set(allIdsToMark.map(String)) : null;

        const updatedResults = previous.results.map((item) => {
          const itemIdStr = String(item.id);
          if (idToMark && itemIdStr === idToMark) return { ...item, read: true };
          if (allIdsSet && allIdsSet.has(itemIdStr)) return { ...item, read: true };
          return item;
        });

        const updatedUnread = updatedResults.filter((n) => !n.read).length;

        queryClient.setQueryData<NotificationsResponse>(queryKeys.notifications.all, {
          unread_count: updatedUnread,
          results: updatedResults,
        });
      }

      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.notifications.all, context.previous);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
  });
}

export interface UpdateProfilePayload {
  first_name?: string;
  last_name?: string;
  username?: string;
  email?: string;
  avatar_url?: string;
  has_completed_walkthrough?: boolean;
}

/**
 * Mutation for updating the current user's profile.
 * Endpoint: PATCH /api/v1/auth/me/
 */
export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: UpdateProfilePayload) => {
      const updatedUser = await api.patch<User>('/auth/me/', payload);
      const currentUser = useAuthStore.getState().user;
      const avatar = currentUser?.id
        ? safeStorage.getItem(`sentimentri_avatar_${currentUser.id}`)
        : null;
      const mergedUser = {
        ...updatedUser,
        avatar_url: avatar || updatedUser?.avatar_url || currentUser?.avatar_url,
      };
      if (currentUser && mergedUser) {
        useAuthStore.setState({ user: mergedUser });
      }
      return mergedUser;
    },
    onSuccess: (updatedUser) => {
      if (updatedUser) {
        queryClient.setQueryData(queryKeys.auth.me, updatedUser);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
    },
  });
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
}

/**
 * Mutation for changing account password.
 * Endpoint: POST /api/v1/auth/change-password/
 */
export function useChangePassword() {
  return useMutation({
    mutationFn: async (payload: ChangePasswordPayload) => {
      return api.post<{ status: string; message?: string }>('/auth/change-password/', payload);
    },
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Google OAuth Mutations
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Step 1 — Send Google credential (ID token) to backend.
 * Returns either a full TokenResponse (existing or returning user) or a
 * { status: "needs_workspace", google_token } object (brand-new user).
 * Endpoint: POST /api/v1/auth/google/
 */
export function useGoogleAuth() {
  const queryClient = useQueryClient();
  const setToken = useAuthStore((s) => s.setToken);

  return useMutation({
    mutationFn: async (credential: string): Promise<GoogleAuthResult> => {
      return api.post<GoogleAuthResult>(
        '/auth/google/',
        { credential },
        { skipAuth: true }
      );
    },
    onSuccess: (data) => {
      // If this is a completed auth (not a "needs_workspace" intermediate)
      if ('access' in data && data.access) {
        applyAuthenticatedSession(queryClient, setToken, data.access);
      }
    },
  });
}

/**
 * Step 2 — Complete Google onboarding by supplying a workspace name.
 * Uses the signed pending_token from step 1.
 * Endpoint: POST /api/v1/auth/google/ (with pending_token + workspace_name)
 */
export function useGoogleCompleteOnboarding() {
  const queryClient = useQueryClient();
  const setToken = useAuthStore((s) => s.setToken);

  return useMutation({
    mutationFn: async (payload: GoogleCompleteOnboardingPayload): Promise<GoogleAuthResponse> => {
      return api.post<GoogleAuthResponse>(
        '/auth/google/',
        payload,
        { skipAuth: true }
      );
    },
    onSuccess: (data) => {
      if (data?.access) {
        applyAuthenticatedSession(queryClient, setToken, data.access);
      }
    },
  });
}
