'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { api } from '@/lib/api';
import { User } from '@/lib/types';
import { useAuthStore, safeStorage } from '@/stores/authStore';

export interface UpdateProfilePayload {
  first_name?: string;
  last_name?: string;
  username?: string;
  email?: string;
  avatar_url?: string;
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
