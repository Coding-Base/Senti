import { create } from 'zustand';

export type AdminTheme = 'dark' | 'light';

interface AdminThemeState {
  theme: AdminTheme;
  toggleTheme: () => void;
  setTheme: (theme: AdminTheme) => void;
  initTheme: () => void;
}

export const useAdminThemeStore = create<AdminThemeState>((set, get) => ({
  theme: 'dark',

  initTheme: () => {
    if (typeof window === 'undefined') return;
    const stored = localStorage.getItem('admin_theme') as AdminTheme | null;
    const initialTheme = stored || 'dark';
    set({ theme: initialTheme });
  },

  setTheme: (theme) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('admin_theme', theme);
    }
    set({ theme });
  },

  toggleTheme: () => {
    const nextTheme = get().theme === 'dark' ? 'light' : 'dark';
    if (typeof window !== 'undefined') {
      localStorage.setItem('admin_theme', nextTheme);
    }
    set({ theme: nextTheme });
  },
}));
