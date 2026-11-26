import { create } from 'zustand';
import { User, Workspace } from '@/lib/types';
import { api } from '@/lib/api';
import { getQueryClient } from '@/providers/QueryProvider';

interface AuthState {
  user: User | null;
  activeWorkspace: Workspace | null;
  workspaces: Workspace[];
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  
  setToken: (token: string | null) => void;
  setUser: (user: User | null) => void;
  setUserAvatar: (avatarUrl: string) => void;
  updateUserProfile: (data: Partial<User>) => Promise<User>;
  setActiveWorkspace: (workspace: Workspace | null) => void;
  switchWorkspace: (workspaceId: number) => void;
  createWorkspace: (name: string, type: 'BRAND' | 'AGENCY') => Promise<Workspace>;
  fetchUserAndWorkspaces: () => Promise<void>;
  login: (token: string) => Promise<void>;
  logout: () => void;
}


export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  activeWorkspace: null,
  workspaces: [],
  token: null,
  isAuthenticated: false,
  isLoading: true,

  setToken: (token) => {
    if (token) {
      localStorage.setItem('access_token', token);
    } else {
      localStorage.removeItem('access_token');
    }
    set({ token, isAuthenticated: !!token });
  },

  setUser: (user) => set({ user }),

  setUserAvatar: (avatarUrl: string) => {
    const currentUser = get().user;
    if (currentUser) {
      localStorage.setItem(`sentimentri_avatar_${currentUser.id}`, avatarUrl);
      set({ user: { ...currentUser, avatar_url: avatarUrl } });
    }
  },

  updateUserProfile: async (data: Partial<User>) => {
    const updated = await api.patch<User>('/auth/me/', data);
    const currentUser = get().user;
    const avatar = currentUser?.id ? localStorage.getItem(`sentimentri_avatar_${currentUser.id}`) : null;
    const mergedUser = {
      ...updated,
      avatar_url: avatar || updated.avatar_url || currentUser?.avatar_url
    };
    set({ user: mergedUser });
    return mergedUser;
  },

  setActiveWorkspace: (workspace) => {
    if (workspace) {
      localStorage.setItem('active_workspace_id', String(workspace.id));
    } else {
      localStorage.removeItem('active_workspace_id');
    }
    set({ activeWorkspace: workspace });
  },

  switchWorkspace: (workspaceId: number) => {
    const ws = get().workspaces.find((w) => w.id === workspaceId);
    if (ws) {
      get().setActiveWorkspace(ws);
    }
  },

  createWorkspace: async (name: string, type: 'BRAND' | 'AGENCY') => {
    const newWs = await api.post<Workspace>('/auth/workspaces/', { name, type });
    await get().fetchUserAndWorkspaces();
    get().setActiveWorkspace(newWs);
    return newWs;
  },

  fetchUserAndWorkspaces: async () => {
    let token = get().token;
    if (!token && typeof window !== 'undefined') {
      token = localStorage.getItem('access_token');
      if (token) {
        set({ token, isAuthenticated: true });
      }
    }
    if (!token) {
      set({ isLoading: false, isAuthenticated: false });
      return;
    }

    try {
      set({ isLoading: true });
      // Fetch user profile
      const user = await api.get<User>('/auth/me/');
      
      // Fetch user workspaces
      const workspaces = await api.get<Workspace[]>('/auth/workspaces/');
      
      // Resolve active workspace from local storage, fallback to first workspace
      let active: Workspace | null = null;
      const storedId = localStorage.getItem('active_workspace_id');
      if (storedId) {
        active = workspaces.find((w) => w.id === Number(storedId)) || null;
      }
      if (!active && workspaces.length > 0) {
        active = workspaces[0];
        localStorage.setItem('active_workspace_id', String(active.id));
      }

      const savedAvatar = user?.id ? localStorage.getItem(`sentimentri_avatar_${user.id}`) : null;
      if (savedAvatar && user) {
        user.avatar_url = savedAvatar;
      }

      set({
        user,
        workspaces,
        activeWorkspace: active,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (error) {
      console.error('Failed to load user session:', error);
      get().logout();
      set({ isLoading: false });
    }
  },

  login: async (token) => {
    get().setToken(token);
    await get().fetchUserAndWorkspaces();
  },

  logout: () => {
    get().setToken(null);
    get().setActiveWorkspace(null);
    try {
      getQueryClient().clear();
    } catch (_) {}
    set({
      user: null,
      workspaces: [],
      isAuthenticated: false,
      isLoading: false,
    });
  },
}));
