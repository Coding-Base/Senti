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
let expiryListenerRegistered = false;
let expiryTimer: ReturnType<typeof setTimeout> | null = null;
const MAX_TIMEOUT_MS = 2_147_483_647;

function getTokenExpiryMs(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded));
    if (typeof payload?.exp === 'number' && Number.isFinite(payload.exp)) {
      return payload.exp * 1000;
    }
  } catch {
    // Non-JWT or malformed token
  }
  return null;
}

function isTokenExpired(token: string): boolean {
  const expMs = getTokenExpiryMs(token);
  if (expMs === null) return true;
  return Date.now() >= expMs;
}

function clearExpiryTimer() {
  if (expiryTimer !== null) {
    clearTimeout(expiryTimer);
    expiryTimer = null;
  }
}

function scheduleExpiryLogout(token: string | null, onExpire: () => void) {
  clearExpiryTimer();
  if (!token || typeof window === 'undefined') return;
  const expMs = getTokenExpiryMs(token);
  if (expMs === null) return;
  const remaining = expMs - Date.now();
  if (remaining <= 0) {
    onExpire();
    return;
  }
  if (remaining > MAX_TIMEOUT_MS) {
    expiryTimer = setTimeout(() => scheduleExpiryLogout(token, onExpire), MAX_TIMEOUT_MS);
  } else {
    expiryTimer = setTimeout(() => {
      expiryTimer = null;
      onExpire();
    }, remaining);
  }
}

interface AuthState {
  token: string | null;
  activeWorkspaceId: number | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isHydrated: boolean;
  isSwitchingWorkspace: boolean;
  setSwitchingWorkspace: (switching: boolean) => void;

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
  expireSession: () => void;
  logout: (options?: { preserveWorkspace?: boolean }) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  activeWorkspaceId: null,
  isAuthenticated: false,
  isLoading: true,
  isHydrated: false,
  isSwitchingWorkspace: false,
  setSwitchingWorkspace: (switching: boolean) => set({ isSwitchingWorkspace: switching }),

  user: null,
  activeWorkspace: null,
  workspaces: [],

  initSession: () => {
    if (typeof window === 'undefined') return;
    const rawToken = safeStorage.getItem('access_token');
    const storedWsId = safeStorage.getItem('active_workspace_id');
    const activeWorkspaceId = storedWsId ? Number(storedWsId) : null;

    if (rawToken && isTokenExpired(rawToken)) {
      get().expireSession();
      set({ isHydrated: true });
    } else {
      set({
        token: rawToken,
        activeWorkspaceId,
        isAuthenticated: Boolean(rawToken),
        isHydrated: true,
        isLoading: !rawToken ? false : get().isLoading,
      });
      if (rawToken) {
        scheduleExpiryLogout(rawToken, () => get().expireSession());
      }
    }

    // Check expiry on tab wake/focus & listen for 401 expiry events from api.ts
    if (!expiryListenerRegistered) {
      expiryListenerRegistered = true;
      const checkExpiry = () => {
        const currentToken = get().token || safeStorage.getItem('access_token');
        if (currentToken && isTokenExpired(currentToken)) {
          get().expireSession();
        }
      };
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkExpiry();
      });
      window.addEventListener('focus', checkExpiry);
      window.addEventListener('senti:auth-expired', () => {
        if (get().token || safeStorage.getItem('access_token')) {
          get().expireSession();
        }
      });
    }

    // Multi-tab synchronization
    if (!storageListenerRegistered) {
      storageListenerRegistered = true;
      window.addEventListener('storage', (event) => {
        if (event.key === 'access_token') {
          const newToken = event.newValue;
          if (!newToken || isTokenExpired(newToken)) {
            get().expireSession();
          } else {
            set({ token: newToken, isAuthenticated: true });
            scheduleExpiryLogout(newToken, () => get().expireSession());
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
    if (token && isTokenExpired(token)) {
      get().expireSession();
      return;
    }
    if (token) {
      safeStorage.setItem('access_token', token);
    } else {
      safeStorage.removeItem('access_token');
    }
    set({ token, isAuthenticated: Boolean(token) });
    scheduleExpiryLogout(token, () => get().expireSession());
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
    if (priorWorkspaceId === workspaceId) return;

    set({ isSwitchingWorkspace: true });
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

  expireSession: () => {
    get().logout({ preserveWorkspace: true });
  },

  logout: (options) => {
    const preserveWorkspace = Boolean(options?.preserveWorkspace);
    clearExpiryTimer();
    safeStorage.removeItem('access_token');
    if (!preserveWorkspace) {
      safeStorage.removeItem('active_workspace_id');
    }
    safeStorage.removeItem('active_brand_id');
    usePaywallStore.getState().resetPaywall();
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
    const preservedWsId = preserveWorkspace
      ? get().activeWorkspaceId ?? (safeStorage.getItem('active_workspace_id') ? Number(safeStorage.getItem('active_workspace_id')) : null)
      : null;
    set({
      token: null,
      user: null,
      workspaces: [],
      activeWorkspace: null,
      activeWorkspaceId: preservedWsId,
      isAuthenticated: false,
      isLoading: false,
      isSwitchingWorkspace: false,
    });
  },
}));
