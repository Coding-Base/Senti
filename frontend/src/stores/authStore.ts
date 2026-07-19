import { create } from 'zustand';
import { User, Workspace } from '@/lib/types';
import { api } from '@/lib/api';

interface AuthState {
  user: User | null;
  activeWorkspace: Workspace | null;
  workspaces: Workspace[];
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  
  setToken: (token: string | null) => void;
  setUser: (user: User | null) => void;
  setActiveWorkspace: (workspace: Workspace | null) => void;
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

  setActiveWorkspace: (workspace) => {
    if (workspace) {
      localStorage.setItem('active_workspace_id', String(workspace.id));
    } else {
      localStorage.removeItem('active_workspace_id');
    }
    set({ activeWorkspace: workspace });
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
    set({
      user: null,
      workspaces: [],
      isAuthenticated: false,
      isLoading: false,
    });
  },
}));
