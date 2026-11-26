import { create } from 'zustand';
import { User, Workspace } from '@/lib/types';
import { api } from '@/lib/api';
import { getQueryClient } from '@/providers/QueryProvider';
import { queryKeys } from '@/lib/queryKeys';
import { useWorkspaceStore } from './workspaceStore';

interface AuthState {
  token: string | null;
  activeWorkspaceId: number | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isHydrated: boolean;

  // Backward-compatibility references for Phase 3/4 unmigrated components
  user: User | null;
  activeWorkspace: Workspace | null;
  workspaces: Workspace[];

  // Session lifecycle & synchronization
  initSession: () => void;
  setToken: (token: string | null) => void;
  setUser: (user: User | null) => void;
  setUserAvatar: (avatarUrl: string) => void;
  updateUserProfile: (data: Partial<User>) => Promise<User>;
  setActiveWorkspaceId: (workspaceId: number | null) => void;
  setActiveWorkspace: (workspace: Workspace | null) => void;
  syncServerState: (user: User | null, workspaces: Workspace[]) => void;
  switchWorkspace: (workspaceId: number) => void;
  createWorkspace: (name: string, type: 'BRAND' | 'AGENCY') => Promise<Workspace>;

  // Backward-compatible query invalidator stubs
  fetchUserAndWorkspaces: () => Promise<void>;
  login: (token: string) => Promise<void>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  activeWorkspaceId: null,
  isAuthenticated: false,
  isLoading: true,
  isHydrated: false,

  user: null,
  activeWorkspace: null,
  workspaces: [],

  initSession: () => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('access_token');
    const storedWsId = localStorage.getItem('active_workspace_id');
    const activeWorkspaceId = storedWsId ? Number(storedWsId) : null;

    set({
      token,
      activeWorkspaceId,
      isAuthenticated: Boolean(token),
      isHydrated: true,
      isLoading: !token ? false : get().isLoading,
    });
  },

  setToken: (token) => {
    if (typeof window !== 'undefined') {
      if (token) {
        localStorage.setItem('access_token', token);
      } else {
        localStorage.removeItem('access_token');
      }
    }
    set({ token, isAuthenticated: Boolean(token) });
  },

  setUser: (user) => set({ user }),

  setUserAvatar: (avatarUrl: string) => {
    const currentUser = get().user;
    if (currentUser) {
      if (typeof window !== 'undefined') {
        localStorage.setItem(`sentimentri_avatar_${currentUser.id}`, avatarUrl);
      }
      const updatedUser = { ...currentUser, avatar_url: avatarUrl };
      set({ user: updatedUser });
      try {
        getQueryClient().setQueryData(queryKeys.auth.me, updatedUser);
      } catch (_) {}
    }
  },

  updateUserProfile: async (data: Partial<User>) => {
    const updated = await api.patch<User>('/auth/me/', data);
    const currentUser = get().user;
    const avatar = currentUser?.id && typeof window !== 'undefined'
      ? localStorage.getItem(`sentimentri_avatar_${currentUser.id}`)
      : null;
    const mergedUser = {
      ...updated,
      avatar_url: avatar || updated.avatar_url || currentUser?.avatar_url,
    };
    set({ user: mergedUser });
    try {
      getQueryClient().setQueryData(queryKeys.auth.me, mergedUser);
    } catch (_) {}
    return mergedUser;
  },

  setActiveWorkspaceId: (workspaceId) => {
    if (typeof window !== 'undefined') {
      if (workspaceId !== null) {
        localStorage.setItem('active_workspace_id', String(workspaceId));
      } else {
        localStorage.removeItem('active_workspace_id');
      }
    }
    const matchingWs = get().workspaces.find((w) => w.id === workspaceId) || null;
    set({ activeWorkspaceId: workspaceId, activeWorkspace: matchingWs });
  },

  setActiveWorkspace: (workspace) => {
    if (typeof window !== 'undefined') {
      if (workspace) {
        localStorage.setItem('active_workspace_id', String(workspace.id));
      } else {
        localStorage.removeItem('active_workspace_id');
      }
    }
    set({
      activeWorkspace: workspace,
      activeWorkspaceId: workspace?.id ?? null,
    });
  },

  syncServerState: (user, workspaces) => {
    const currentActiveId = get().activeWorkspaceId;
    let validActive: Workspace | null = null;
    if (currentActiveId) {
      validActive = workspaces.find((w) => w.id === currentActiveId) || null;
    }
    if (!validActive && workspaces.length > 0) {
      validActive = workspaces[0];
      if (typeof window !== 'undefined') {
        localStorage.setItem('active_workspace_id', String(validActive.id));
      }
    }

    set({
      user,
      workspaces,
      activeWorkspace: validActive,
      activeWorkspaceId: validActive ? validActive.id : null,
      isLoading: false,
    });
  },

  switchWorkspace: (workspaceId: number) => {
    get().setActiveWorkspaceId(workspaceId);

    // Reset brand state on workspace change
    if (typeof window !== 'undefined') {
      localStorage.removeItem('active_brand_id');
    }
    useWorkspaceStore.setState({ activeBrandId: null, activeBrand: null });

    // Invalidate queries tied to active workspace
    try {
      const qc = getQueryClient();
      qc.invalidateQueries({ queryKey: queryKeys.workspaces.brands(workspaceId) });
      qc.invalidateQueries({ queryKey: ['campaigns'] });
      qc.invalidateQueries({ queryKey: ['influencers'] });
      qc.invalidateQueries({ queryKey: ['reports'] });
      qc.invalidateQueries({ queryKey: queryKeys.notifications.all });
    } catch (_) {}
  },

  createWorkspace: async (name: string, type: 'BRAND' | 'AGENCY') => {
    const newWs = await api.post<Workspace>('/auth/workspaces/', { name, type });
    try {
      const qc = getQueryClient();
      await qc.invalidateQueries({ queryKey: queryKeys.workspaces.all });
    } catch (_) {}
    get().setActiveWorkspace(newWs);
    return newWs;
  },

  // Declarative backward-compatibility stub
  fetchUserAndWorkspaces: async () => {
    try {
      const qc = getQueryClient();
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.auth.me }),
        qc.invalidateQueries({ queryKey: queryKeys.workspaces.all }),
      ]);
    } catch (_) {}
  },

  login: async (token: string) => {
    get().setToken(token);
    try {
      const qc = getQueryClient();
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.auth.me }),
        qc.invalidateQueries({ queryKey: queryKeys.workspaces.all }),
      ]);
    } catch (_) {}
  },

  logout: () => {
    get().setToken(null);
    get().setActiveWorkspace(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('access_token');
      localStorage.removeItem('active_workspace_id');
      localStorage.removeItem('active_brand_id');
    }
    try {
      const qc = getQueryClient();
      qc.cancelQueries();
      qc.clear();
    } catch (_) {}
    useWorkspaceStore.setState({
      brands: [],
      activeBrand: null,
      activeBrandId: null,
      isLoadingBrands: false,
    });
    set({
      user: null,
      workspaces: [],
      activeWorkspace: null,
      activeWorkspaceId: null,
      isAuthenticated: false,
      isLoading: false,
    });
  },
}));
