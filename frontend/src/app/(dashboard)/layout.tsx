'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { useSidebarStore } from '@/stores/sidebarStore';
import { Sidebar } from '@/components/layout/Sidebar';
import { DashboardTopBar } from '@/components/layout/DashboardTopBar';
import { cx } from '@/components/ui/kit';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const router = useRouter();
  const { isAuthenticated, isLoading, activeWorkspace, fetchUserAndWorkspaces } = useAuthStore();
  const { fetchBrands } = useWorkspaceStore();
  const { isCollapsed, initSidebar } = useSidebarStore();

  // Load user session and sidebar state on mount
  useEffect(() => { 
    fetchUserAndWorkspaces(); 
    initSidebar();
  }, []);

  // Fetch client brands when the workspace changes
  useEffect(() => { if (activeWorkspace) fetchBrands(activeWorkspace.id); }, [activeWorkspace]);

  // Redirect to login if unauthenticated
  useEffect(() => { if (!isLoading && !isAuthenticated) router.push('/login'); }, [isLoading, isAuthenticated]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-[var(--text)]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="animate-spin text-[var(--accent)]" size={28} />
          <span className="text-sm text-[var(--muted)]">Loading Senti…</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Sidebar mobileOpen={mobileNavOpen} onMobileClose={() => setMobileNavOpen(false)} />
      <div className={cx(
        'flex min-h-screen flex-col transition-all duration-300 ease-in-out',
        isCollapsed ? 'lg:pl-[72px]' : 'lg:pl-64'
      )}>
        <DashboardTopBar onMenuClick={() => setMobileNavOpen(true)} />
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
