'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAdminAuthStore } from '@/stores/adminAuthStore';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { useSidebarStore } from '@/stores/sidebarStore';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminHeader } from '@/components/admin/AdminHeader';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { adminUser, isLoading, isAuthenticated, fetchAdminProfile } = useAdminAuthStore();
  const { theme, initTheme } = useAdminThemeStore();
  const { isAdminCollapsed, initSidebar } = useSidebarStore();
  const [mounted, setMounted] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const isAuthRoute =
    pathname === '/admin/login' ||
    pathname === '/admin/register' ||
    pathname?.startsWith('/admin/invite');

  useEffect(() => {
    initTheme();
    initSidebar();
    if (!isAuthRoute) {
      fetchAdminProfile();
    }
    setMounted(true);
  }, [pathname]);

  useEffect(() => {
    if (!isAuthRoute && !isLoading && mounted && !isAuthenticated) {
      router.push('/admin/login');
    }
  }, [isLoading, isAuthenticated, mounted, router, isAuthRoute]);

  const isDark = theme === 'dark';

  if (isAuthRoute) {
    return <>{children}</>;
  }

  if (!mounted || isLoading) {
    return (
      <div className="min-h-screen bg-[#111820] flex flex-col items-center justify-center text-slate-400 gap-3">
        <div className="w-9 h-9 rounded-2xl border-2 border-amber-500 border-t-transparent animate-spin" />
        <span className="text-xs font-black tracking-widest uppercase text-slate-400">
          Loading Operations Portal...
        </span>
      </div>
    );
  }

  if (!isAuthenticated || !adminUser) {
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
