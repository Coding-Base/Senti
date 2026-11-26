import { create } from 'zustand';

interface SidebarState {
  isCollapsed: boolean;
  isAdminCollapsed: boolean;
  toggleCollapsed: () => void;
  setCollapsed: (collapsed: boolean) => void;
  toggleAdminCollapsed: () => void;
  setAdminCollapsed: (collapsed: boolean) => void;
  initSidebar: () => void;
}

export const useSidebarStore = create<SidebarState>((set, get) => ({
  isCollapsed: false,
  isAdminCollapsed: false,

  initSidebar: () => {
    if (typeof window === 'undefined') return;
    try {
      const stored = localStorage.getItem('senti_sidebar_collapsed');
      if (stored !== null) {
        set({ isCollapsed: stored === 'true' });
      }
      const adminStored = localStorage.getItem('senti_admin_sidebar_collapsed');
      if (adminStored !== null) {
        set({ isAdminCollapsed: adminStored === 'true' });
      }
    } catch (e) {
      // Ignore localStorage access restrictions
    }
  },

  setCollapsed: (collapsed: boolean) => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('senti_sidebar_collapsed', String(collapsed));
      } catch (e) {}
    }
    set({ isCollapsed: collapsed });
  },

  toggleCollapsed: () => {
    const next = !get().isCollapsed;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('senti_sidebar_collapsed', String(next));
      } catch (e) {}
    }
    set({ isCollapsed: next });
  },

  setAdminCollapsed: (collapsed: boolean) => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('senti_admin_sidebar_collapsed', String(collapsed));
      } catch (e) {}
    }
    set({ isAdminCollapsed: collapsed });
  },

  toggleAdminCollapsed: () => {
    const next = !get().isAdminCollapsed;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('senti_admin_sidebar_collapsed', String(next));
      } catch (e) {}
    }
    set({ isAdminCollapsed: next });
  },
}));
