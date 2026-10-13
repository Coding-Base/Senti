'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAdminAuthStore } from '@/stores/adminAuthStore';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminHeader } from '@/components/admin/AdminHeader';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { adminUser, isLoading, isAuthenticated, fetchAdminProfile } = useAdminAuthStore();
  const { theme, initTheme } = useAdminThemeStore();
  const [mounted, setMounted] = useState(false);

  const isAuthRoute =
    pathname === '/admin/login' ||
    pathname === '/admin/register' ||
    pathname?.startsWith('/admin/invite');

  useEffect(() => {
    initTheme();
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
      <div className="min-h-screen bg-[#07080C] flex flex-col items-center justify-center text-slate-400 gap-3">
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
        isDark ? 'bg-[#08090D] text-slate-200' : 'bg-[#F8FAFC] text-slate-800'
      }`}
    >
      {/* Fixed Admin Sidebar */}
      <AdminSidebar />

      {/* Main Content Area */}
      <div className="pl-64 flex flex-col min-h-screen">
        <AdminHeader />
        <main className="flex-1 p-8 max-w-7xl w-full mx-auto pb-16">{children}</main>
      </div>
    </div>
  );
}
