import { create } from 'zustand';
import { User, Workspace } from '@/lib/types';
import { api } from '@/lib/api';
import { getQueryClient } from '@/providers/QueryProvider';
import { queryKeys } from '@/lib/queryKeys';
import { useWorkspaceStore } from './workspaceStore';
import { usePaywallStore } from './paywallStore';

// Safe storage wrapper resilient against Private Browsing and disabled storage
export const safeStorage = {
  getItem: (key: string): string | null => {
    try {
      return typeof window !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  },
  setItem: (key: string, val: string): void => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem(key, val);
      }
    } catch {}
  },
  removeItem: (key: string): void => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem(key);
      }
    } catch {}
  },
};

let storageListenerRegistered = false;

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

function isBillingTokenExpired(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded));
    if (typeof payload?.exp === 'number' && Number.isFinite(payload.exp)) {
      return Date.now() >= payload.exp * 1000;
    }
  } catch {
    // Malformed token
  }
  return true;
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
    let token = safeStorage.getItem('access_token');
    if (token) {
      try {
        const parts = token.split('.');
        if (parts.length !== 3) throw new Error('Invalid JWT');
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
        const payload = JSON.parse(atob(padded));
        if (typeof payload?.exp !== 'number' || Date.now() >= payload.exp * 1000) {
          safeStorage.removeItem('access_token');
          token = null;
        }
      } catch {
        safeStorage.removeItem('access_token');
        token = null;
      }
    }
    const storedWsId = safeStorage.getItem('active_workspace_id');
    const activeWorkspaceId = storedWsId ? Number(storedWsId) : null;

    set({
      token,
      activeWorkspaceId,
      isAuthenticated: Boolean(token),
      isHydrated: true,
      isLoading: !token ? false : get().isLoading,
    });

    // Multi-tab synchronization
    if (!storageListenerRegistered) {
      storageListenerRegistered = true;
      window.addEventListener('storage', (event) => {
        if (event.key === 'access_token') {
          const newToken = event.newValue;
          if (!newToken || isBillingTokenExpired(newToken)) {
            set({ token: null, isAuthenticated: false });
            get().logout();
          } else {
            set({ token: newToken, isAuthenticated: true });
          }
        } else if (event.key === 'active_workspace_id') {
          const newWsId = event.newValue ? Number(event.newValue) : null;
          if (newWsId !== get().activeWorkspaceId) {
            get().setActiveWorkspaceId(newWsId);
          }
        }
      });
    }
  },

  setToken: (token) => {
    if (token && !isBillingTokenExpired(token)) {
      safeStorage.setItem('access_token', token);
    } else {
      safeStorage.removeItem('access_token');
      token = null;
    }
    set({ token, isAuthenticated: Boolean(token) });
  },

  setUser: (user) => {
    set({ user });
    try {
      getQueryClient().setQueryData(queryKeys.auth.me, user);
    } catch (_) {}
  },

  setUserAvatar: (avatarUrl: string) => {
    const currentUser = get().user;
    if (currentUser) {
      safeStorage.setItem(`sentimentri_avatar_${currentUser.id}`, avatarUrl);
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
    const avatar = currentUser?.id
      ? safeStorage.getItem(`sentimentri_avatar_${currentUser.id}`)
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
    if (workspaceId !== null) {
      safeStorage.setItem('active_workspace_id', String(workspaceId));
    } else {
      safeStorage.removeItem('active_workspace_id');
    }
    const matchingWs = get().workspaces.find((w) => w.id === workspaceId) || null;
    set({ activeWorkspaceId: workspaceId, activeWorkspace: matchingWs });
  },

  setActiveWorkspace: (workspace) => {
    if (workspace) {
      safeStorage.setItem('active_workspace_id', String(workspace.id));
    } else {
      safeStorage.removeItem('active_workspace_id');
    }
    set({
      activeWorkspace: workspace,
      activeWorkspaceId: workspace?.id ?? null,
    });
  },

  syncServerState: (user, workspaces) => {
    const currentActiveId = get().activeWorkspaceId;
    const currentActive = get().activeWorkspace;
    const currentUser = get().user;

    let validActive: Workspace | null = null;
    if (currentActiveId) {
      validActive = workspaces.find((w) => w.id === currentActiveId) || null;
    }
    if (!validActive && workspaces.length > 0) {
      validActive = workspaces[0];
      safeStorage.setItem('active_workspace_id', String(validActive.id));
    }

    // Guard against object reference churn triggering unmigrated page useEffect loops
    const isSameActive = currentActive?.id === validActive?.id &&
      currentActive?.name === validActive?.name;
    const isSameUser = currentUser?.id === user?.id &&
      currentUser?.email === user?.email &&
      currentUser?.is_email_verified === user?.is_email_verified &&
      currentUser?.first_name === user?.first_name &&
      currentUser?.last_name === user?.last_name &&
      currentUser?.role === user?.role;

    if (isSameActive && isSameUser && get().workspaces.length === workspaces.length) {
      return;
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
    const priorWorkspaceId = get().activeWorkspaceId;
    get().setActiveWorkspaceId(workspaceId);

    // Purge brand state to prevent Workspace 1 brands leaking into Workspace 2
    safeStorage.removeItem('active_brand_id');
    useWorkspaceStore.setState({
      brands: [],
      activeBrandId: null,
      activeBrand: null,
      isLoadingBrands: true,
    });

    // Invalidate queries tied to active workspace and purge prior brand query
    try {
      const qc = getQueryClient();
      if (priorWorkspaceId) {
        qc.removeQueries({ queryKey: queryKeys.workspaces.brands(priorWorkspaceId) });
      }
      qc.invalidateQueries({ queryKey: queryKeys.workspaces.brands(workspaceId) });
      qc.invalidateQueries({ queryKey: queryKeys.campaigns.all });
      qc.invalidateQueries({ queryKey: queryKeys.influencers.all });
      qc.invalidateQueries({ queryKey: queryKeys.reports.all });
      qc.invalidateQueries({ queryKey: queryKeys.notifications.all });
    } catch (_) {}
  },

  createWorkspace: async (name: string, type: 'BRAND' | 'AGENCY') => {
    const newWs = await api.post<Workspace>('/auth/workspaces/', { name, type });
    // Purge brand state so prior workspace brands do not leak into new workspace
    safeStorage.removeItem('active_brand_id');
    useWorkspaceStore.setState({
      brands: [],
      activeBrandId: null,
      activeBrand: null,
      isLoadingBrands: true,
    });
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
    usePaywallStore.getState().resetPaywall();
    safeStorage.removeItem('access_token');
    safeStorage.removeItem('active_workspace_id');
    safeStorage.removeItem('active_brand_id');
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
