'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import { useAdminAuthStore, hasAdminAccess } from '@/stores/adminAuthStore';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { useSidebarStore } from '@/stores/sidebarStore';
import { useAdminMe } from '@/hooks/queries/useAdmin';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminHeader } from '@/components/admin/AdminHeader';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const adminToken = useAdminAuthStore((s) => s.adminToken);
  const adminUser = useAdminAuthStore((s) => s.adminUser);
  const isHydrated = useAdminAuthStore((s) => s.isHydrated);
  const initSession = useAdminAuthStore((s) => s.initSession);
  const setAdminUser = useAdminAuthStore((s) => s.setAdminUser);
  const logout = useAdminAuthStore((s) => s.logout);

  const theme = useAdminThemeStore((s) => s.theme);
  const initTheme = useAdminThemeStore((s) => s.initTheme);
  const isAdminCollapsed = useSidebarStore((s) => s.isAdminCollapsed);
  const initSidebar = useSidebarStore((s) => s.initSidebar);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const isAuthRoute =
    pathname === '/admin/login' ||
    pathname === '/admin/register' ||
    pathname?.startsWith('/admin/invite');

  // 1. Initialize theme, sidebar, and admin token session ONCE on mount (never per-pathname)
  useEffect(() => {
    initTheme();
    initSidebar();
    initSession();
  }, [initTheme, initSidebar, initSession]);

  // 2. Close mobile drawer automatically on route navigation
  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  // 3. Fetch & cache admin profile declaratively via React Query (10m staleTime)
  const {
    data: meData,
    isPending: isMePending,
    isError: isMeError,
    refetch: refetchMe,
  } = useAdminMe();

  useEffect(() => {
    if (hasAdminAccess(meData)) {
      setAdminUser(meData!);
    }
  }, [meData, setAdminUser]);

  // 4. Redirect unauthenticated users on protected admin routes
  useEffect(() => {
    if (!isAuthRoute && isHydrated && !adminToken) {
      router.replace('/admin/login');
    }
  }, [isAuthRoute, isHydrated, adminToken, router]);

  const isDark = theme === 'dark';

  if (isAuthRoute) {
    return <>{children}</>;
  }

  const effectiveAdminUser = adminUser || meData;

  // 5. Error Fallback Card on transient/network failure (401 is handled by api.ts redirect)
  if (isHydrated && adminToken && isMeError && !effectiveAdminUser) {
    return (
      <div className="min-h-screen bg-[#111820] flex items-center justify-center px-4 text-slate-200">
        <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#151e27] p-6 text-center shadow-xl">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 text-red-400">
            <AlertCircle size={24} />
          </div>
          <h2 className="text-base font-bold text-white">Failed to load admin session</h2>
          <p className="mt-1 text-xs text-slate-400">
            We could not verify your administrator session with the server. Please check your connection and try again.
          </p>
          <div className="mt-5 flex gap-2.5">
            <button
              type="button"
              onClick={() => refetchMe()}
              className="flex-1 rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-slate-950 transition-opacity hover:opacity-90 cursor-pointer"
            >
              Retry Connection
            </button>
            <button
              type="button"
              onClick={() => logout()}
              className="flex-1 rounded-xl border border-white/10 py-2.5 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/[0.05] cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isInitializing =
    !isHydrated ||
    !adminToken ||
    (!effectiveAdminUser && isMePending);

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-[#111820] flex flex-col items-center justify-center text-slate-400 gap-3">
        <div className="w-9 h-9 rounded-2xl border-2 border-amber-500 border-t-transparent animate-spin" />
        <span className="text-xs font-black tracking-widest uppercase text-slate-400">
          Loading Operations Portal...
        </span>
      </div>
    );
  }

  if (!effectiveAdminUser) {
    return null;
  }

  return (
    <div
      className={`min-h-screen font-sans transition-colors duration-200 ${
        isDark ? 'dark bg-[#111820] text-slate-200' : 'light bg-[#F6F7F9] text-slate-800'
      }`}
    >
      {/* Fixed Admin Sidebar */}
      <AdminSidebar mobileOpen={mobileNavOpen} onMobileClose={() => setMobileNavOpen(false)} />

      {/* Main Content Area */}
      <div className={`flex flex-col min-h-screen transition-all duration-200 ${isAdminCollapsed ? 'lg:pl-20' : 'lg:pl-64'}`}>
        <AdminHeader onMenuClick={() => setMobileNavOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-16">{children}</main>
      </div>
    </div>
  );
}
