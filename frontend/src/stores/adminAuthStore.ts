import { create } from 'zustand';
import { AdminUser } from '@/lib/types';
import { adminApi } from '@/lib/adminApi';
import { getQueryClient } from '@/providers/QueryProvider';

interface AdminAuthState {
  adminUser: AdminUser | null;
  adminToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  
  setToken: (token: string | null) => void;
  setAdminUser: (user: AdminUser | null) => void;
  fetchAdminProfile: () => Promise<void>;
  login: (token: string) => Promise<void>;
  logout: () => void;
}

function isAdminTokenExpired(token: string): boolean {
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

let adminStorageListenerRegistered = false;

export const useAdminAuthStore = create<AdminAuthState>((set, get) => ({
  adminUser: null,
  adminToken: null,
  isAuthenticated: false,
  isLoading: true,

  setToken: (token) => {
    if (typeof window !== 'undefined') {
      if (token && !isAdminTokenExpired(token)) {
        localStorage.setItem('admin_access_token', token);
      } else {
        localStorage.removeItem('admin_access_token');
        token = null;
      }
    }
    set({ adminToken: token, isAuthenticated: !!token });
  },

  setAdminUser: (adminUser) => set({ adminUser }),

  fetchAdminProfile: async () => {
    let token = get().adminToken;
    if (!token && typeof window !== 'undefined') {
      token = localStorage.getItem('admin_access_token');
      if (token && !isAdminTokenExpired(token)) {
        set({ adminToken: token, isAuthenticated: true });
      } else if (token) {
        localStorage.removeItem('admin_access_token');
        token = null;
      }
    }

    if (typeof window !== 'undefined' && !adminStorageListenerRegistered) {
      adminStorageListenerRegistered = true;
      window.addEventListener('storage', (event) => {
        if (event.key === 'admin_access_token' && !event.newValue) {
          get().logout();
        }
      });
    }

    if (!token) {
      set({ isLoading: false, isAuthenticated: false, adminUser: null });
      return;
    }

    try {
      set({ isLoading: true });
      const profile = await adminApi.get<AdminUser>('/auth/me/');
      if (!profile.is_platform_admin) {
        throw new Error('Not authorized as platform admin.');
      }
      set({
        adminUser: profile,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (error) {
      console.error('Failed to load admin profile:', error);
      get().logout();
      set({ isLoading: false });
    }
  },

  login: async (token) => {
    get().setToken(token);
    await get().fetchAdminProfile();
  },

  logout: () => {
    get().setToken(null);
    try {
      getQueryClient().clear();
    } catch (_) {}
    set({
      adminUser: null,
      adminToken: null,
      isAuthenticated: false,
      isLoading: false,
    });
    if (typeof window !== 'undefined') {
      window.location.href = '/admin/login';
    }
  },
}));
