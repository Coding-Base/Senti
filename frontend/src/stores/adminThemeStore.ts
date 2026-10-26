import { create } from 'zustand';

export type AdminTheme = 'dark' | 'light';

interface AdminThemeState {
  theme: AdminTheme;
  toggleTheme: () => void;
  setTheme: (theme: AdminTheme) => void;
  initTheme: () => void;
}

const applyThemeToDom = (theme: AdminTheme) => {
  if (typeof window === 'undefined') return;
  const root = window.document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
    root.classList.remove('light');
    root.setAttribute('data-mode', 'dark');
  } else {
    root.classList.add('light');
    root.classList.remove('dark');
    root.setAttribute('data-mode', 'light');
  }
};

export const useAdminThemeStore = create<AdminThemeState>((set, get) => ({
  theme: 'dark',

  initTheme: () => {
    if (typeof window === 'undefined') return;
    const stored = localStorage.getItem('admin_theme') as AdminTheme | null;
    const initialTheme = stored || 'dark';
    set({ theme: initialTheme });
    applyThemeToDom(initialTheme);
  },

  setTheme: (theme) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('admin_theme', theme);
    }
    applyThemeToDom(theme);
    set({ theme });
  },

  toggleTheme: () => {
    const nextTheme = get().theme === 'dark' ? 'light' : 'dark';
    if (typeof window !== 'undefined') {
      localStorage.setItem('admin_theme', nextTheme);
    }
    applyThemeToDom(nextTheme);
    set({ theme: nextTheme });
  },
}));
