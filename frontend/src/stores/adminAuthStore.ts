import { create } from 'zustand';
import { AdminUser } from '@/lib/types';
import { adminApi } from '@/lib/adminApi';
import { getQueryClient } from '@/providers/QueryProvider';
import { queryKeys } from '@/lib/queryKeys';
import { safeStorage } from './authStore';

interface AdminAuthState {
  adminUser: AdminUser | null;
  adminToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isHydrated: boolean;

  initSession: () => void;
  setToken: (token: string | null) => void;
  setAdminUser: (user: AdminUser | null) => void;
  fetchAdminProfile: () => Promise<void>;
  login: (token: string, user?: AdminUser | null) => Promise<void>;
  expireSession: () => void;
  logout: () => void;
}

const ADMIN_TOKEN_KEY = 'admin_access_token';
const MAX_TIMEOUT_MS = 2_147_483_647;

let adminStorageListenerRegistered = false;
let adminExpiryListenerRegistered = false;
let adminVisibilityListenerRegistered = false;
let adminExpiryTimer: ReturnType<typeof setTimeout> | null = null;

function getAdminTokenExpiryMs(token: string): number | null {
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
    // Malformed token
  }
  return null;
}

export function isAdminTokenExpired(token: string): boolean {
  const expMs = getAdminTokenExpiryMs(token);
  if (expMs === null) return true;
  return Date.now() >= expMs;
}

export function hasAdminAccess(user: AdminUser | null | undefined): boolean {
  return Boolean(user && (user.is_platform_admin || user.is_superuser));
}

function clearAdminExpiryTimer() {
  if (adminExpiryTimer !== null) {
    clearTimeout(adminExpiryTimer);
    adminExpiryTimer = null;
  }
}

function scheduleAdminExpiryLogout(token: string | null, onExpire: () => void) {
  clearAdminExpiryTimer();
  if (!token || typeof window === 'undefined') return;
  const expMs = getAdminTokenExpiryMs(token);
  if (expMs === null) return;
  const remaining = expMs - Date.now();
  if (remaining <= 0) {
    onExpire();
    return;
  }
  if (remaining > MAX_TIMEOUT_MS) {
    adminExpiryTimer = setTimeout(() => scheduleAdminExpiryLogout(token, onExpire), MAX_TIMEOUT_MS);
  } else {
    adminExpiryTimer = setTimeout(() => {
      adminExpiryTimer = null;
      onExpire();
    }, remaining);
  }
}

function clearAdminQueryCache() {
  try {
    const qc = getQueryClient();
    qc.cancelQueries({ queryKey: queryKeys.admin.all });
    qc.removeQueries({ queryKey: queryKeys.admin.all });
  } catch (_) {}
}

function registerAdminListeners(
  onExpire: () => void,
  onExternalLogout: () => void,
  onExternalTokenChange: () => void,
  checkActiveTokenExpiry: () => void
) {
  if (typeof window === 'undefined') return;

  if (!adminStorageListenerRegistered) {
    adminStorageListenerRegistered = true;
    window.addEventListener('storage', (event) => {
      if (event.key !== ADMIN_TOKEN_KEY) return;
      if (!event.newValue) {
        onExternalLogout();
      } else if (event.newValue !== event.oldValue) {
        onExternalTokenChange();
      }
    });
  }

  if (!adminExpiryListenerRegistered) {
    adminExpiryListenerRegistered = true;
    window.addEventListener('senti:admin-auth-expired', () => {
      onExpire();
    });
  }

  if (!adminVisibilityListenerRegistered && typeof document !== 'undefined') {
    adminVisibilityListenerRegistered = true;
    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        checkActiveTokenExpiry();
      }
    };
    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', checkActiveTokenExpiry);
  }
}

function performAdminSignOut(
  set: (partial: Partial<AdminAuthState>) => void,
  reason: 'expired' | 'logout'
) {
  clearAdminExpiryTimer();
  safeStorage.removeItem(ADMIN_TOKEN_KEY);
  clearAdminQueryCache();
  set({
    adminUser: null,
    adminToken: null,
    isAuthenticated: false,
    isLoading: false,
    isHydrated: true,
  });
  if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/admin/login')) {
    window.location.href = reason === 'expired' ? '/admin/login?expired=1' : '/admin/login';
  }
}

export const useAdminAuthStore = create<AdminAuthState>((set, get) => ({
  adminUser: null,
  adminToken: null,
  isAuthenticated: false,
  isLoading: true,
  isHydrated: false,

  initSession: () => {
    if (typeof window === 'undefined') return;

    registerAdminListeners(
      () => get().expireSession(),
      () => get().logout(),
      () => {
        clearAdminQueryCache();
        set({ adminUser: null });
        get().initSession();
      },
      () => {
        const currentToken = get().adminToken || safeStorage.getItem(ADMIN_TOKEN_KEY);
        if (currentToken && isAdminTokenExpired(currentToken)) {
          get().expireSession();
        }
      }
    );

    const rawToken = safeStorage.getItem(ADMIN_TOKEN_KEY);
    if (rawToken && isAdminTokenExpired(rawToken)) {
      get().expireSession();
      return;
    }

    set({
      adminToken: rawToken,
      isAuthenticated: Boolean(rawToken),
      isHydrated: true,
      isLoading: false,
    });

    if (rawToken) {
      scheduleAdminExpiryLogout(rawToken, () => get().expireSession());
    }
  },

  setToken: (token) => {
    let validToken: string | null = token;
    if (typeof window !== 'undefined') {
      if (token && !isAdminTokenExpired(token)) {
        safeStorage.setItem(ADMIN_TOKEN_KEY, token);
      } else {
        safeStorage.removeItem(ADMIN_TOKEN_KEY);
        validToken = null;
      }
    }

    if (validToken) {
      scheduleAdminExpiryLogout(validToken, () => get().expireSession());
      set({
        adminToken: validToken,
        isAuthenticated: true,
        isHydrated: true,
      });
    } else {
      clearAdminExpiryTimer();
      clearAdminQueryCache();
      set({
        adminUser: null,
        adminToken: null,
        isAuthenticated: false,
        isHydrated: true,
      });
    }
  },

  setAdminUser: (adminUser) => set({ adminUser }),

  fetchAdminProfile: async () => {
    let token = get().adminToken;
    if (!token && typeof window !== 'undefined') {
      token = safeStorage.getItem(ADMIN_TOKEN_KEY);
      if (token && !isAdminTokenExpired(token)) {
        set({ adminToken: token, isAuthenticated: true, isHydrated: true });
        scheduleAdminExpiryLogout(token, () => get().expireSession());
      } else if (token) {
        safeStorage.removeItem(ADMIN_TOKEN_KEY);
        token = null;
      }
    }

    if (!token) {
      set({ isLoading: false, isAuthenticated: false, adminUser: null, isHydrated: true });
      return;
    }

    const existing = get().adminUser;
    if (hasAdminAccess(existing)) {
      set({ isAuthenticated: true, isLoading: false, isHydrated: true });
      return;
    }

    try {
      set({ isLoading: true });
      const profile = await getQueryClient().fetchQuery({
        queryKey: queryKeys.admin.me,
        queryFn: () => adminApi.get<AdminUser>('/auth/me/'),
        staleTime: 1000 * 60 * 10,
      });
      if (!hasAdminAccess(profile)) {
        throw new Error('Not authorized as platform admin.');
      }
      set({
        adminUser: profile,
        isAuthenticated: true,
        isLoading: false,
        isHydrated: true,
      });
    } catch (error) {
      console.error('Failed to load admin profile:', error);
      get().logout();
    }
  },

  login: async (token, user) => {
    get().setToken(token);
    if (hasAdminAccess(user)) {
      try {
        getQueryClient().setQueryData(queryKeys.admin.me, user);
      } catch (_) {}
      set({
        adminUser: user ?? null,
        isAuthenticated: true,
        isLoading: false,
        isHydrated: true,
      });
      return;
    }
    await get().fetchAdminProfile();
  },

  expireSession: () => performAdminSignOut(set, 'expired'),

  logout: () => performAdminSignOut(set, 'logout'),
}));
