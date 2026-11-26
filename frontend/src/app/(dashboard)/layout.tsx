'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { useSidebarStore } from '@/stores/sidebarStore';
import { useCurrentUser, useUserWorkspaces, useWorkspaceBrands } from '@/hooks/queries/useAuth';
import { Sidebar } from '@/components/layout/Sidebar';
import { DashboardTopBar } from '@/components/layout/DashboardTopBar';
import { cx } from '@/components/ui/kit';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const router = useRouter();

  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const activeWorkspace = useAuthStore((s) => s.activeWorkspace);
  const activeWorkspaceId = useAuthStore((s) => s.activeWorkspaceId);
  const initSession = useAuthStore((s) => s.initSession);
  const syncServerState = useAuthStore((s) => s.syncServerState);

  const setBrandsData = useWorkspaceStore((s) => s.setBrandsData);
  const { isCollapsed, initSidebar } = useSidebarStore();

  // 1. Initial client-side session and sidebar hydration
  useEffect(() => {
    initSession();
    initSidebar();
  }, [initSession, initSidebar]);

  // 2. Fetch server state declaratively via React Query
  const { data: user, isPending: isUserPending } = useCurrentUser();
  const { data: workspaces = [], isPending: isWsPending } = useUserWorkspaces();

  // 3. Sync server data to store for backward compatibility with unmigrated pages
  useEffect(() => {
    if (user && workspaces.length > 0) {
      syncServerState(user, workspaces);
    }
  }, [user, workspaces, syncServerState]);

  // 4. Prefetch brands for active workspace
  const { data: brands } = useWorkspaceBrands(activeWorkspaceId);

  useEffect(() => {
    if (brands) {
      setBrandsData(brands);
    }
  }, [brands, setBrandsData]);

  // 5. Post-hydration authentication guard (uses replace to prevent history traps)
  useEffect(() => {
    if (isHydrated && !token) {
      router.replace('/login');
    }
  }, [isHydrated, token, router]);

  // 6. Loading Shell (Displayed during SSR & initial hydration)
  const isInitializing = !isHydrated || !token || isUserPending || isWsPending || !activeWorkspace;

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-[var(--text)]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="animate-spin text-[var(--accent)]" size={28} />
          <span className="text-sm text-[var(--muted)]">Loading Senti…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Sidebar mobileOpen={mobileNavOpen} onMobileClose={() => setMobileNavOpen(false)} />
      <div
        className={cx(
          'flex min-h-screen flex-col transition-all duration-300 ease-in-out',
          isCollapsed ? 'lg:pl-[72px]' : 'lg:pl-64'
        )}
      >
        <DashboardTopBar onMenuClick={() => setMobileNavOpen(true)} />
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
