'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useIsFetching } from '@tanstack/react-query';
import { Loader2, AlertCircle } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { useSidebarStore } from '@/stores/sidebarStore';
import { useCurrentUser, useUserWorkspaces, useWorkspaceBrands } from '@/hooks/queries/useAuth';
import { Sidebar } from '@/components/layout/Sidebar';
import { DashboardTopBar } from '@/components/layout/DashboardTopBar';
import { VerificationBanner } from '@/components/billing/VerificationBanner';
import { PaywallModal } from '@/components/billing/PaywallModal';
import { WalkthroughController } from '@/components/walkthrough/WalkthroughController';
import { useWalkthroughStore } from '@/stores/walkthroughStore';
import { cx } from '@/components/ui/kit';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  const token = useAuthStore((s) => s.token);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const activeWorkspace = useAuthStore((s) => s.activeWorkspace);
  const activeWorkspaceId = useAuthStore((s) => s.activeWorkspaceId);
  const isSwitchingWorkspace = useAuthStore((s) => s.isSwitchingWorkspace);
  const setSwitchingWorkspace = useAuthStore((s) => s.setSwitchingWorkspace);
  const initSession = useAuthStore((s) => s.initSession);
  const syncServerState = useAuthStore((s) => s.syncServerState);
  const logout = useAuthStore((s) => s.logout);
  const activeFetchingCount = useIsFetching();

  const setBrandsData = useWorkspaceStore((s) => s.setBrandsData);
  const isCollapsed = useSidebarStore((s) => s.isCollapsed);
  const initSidebar = useSidebarStore((s) => s.initSidebar);
  const isWalkthroughActive = useWalkthroughStore((s) => s.isActive);

  // 1. Initial client-side session and sidebar hydration
  useEffect(() => {
    initSession();
    initSidebar();
  }, [initSession, initSidebar]);

  // 2. Fetch server state declaratively via React Query
  const { data: user, isPending: isUserPending, isError: isUserError, refetch: refetchUser } = useCurrentUser();
  const { data: workspaces = [], isPending: isWsPending, isError: isWsError, refetch: refetchWs } = useUserWorkspaces();

  // 3. Sync server data to store for backward compatibility with unmigrated pages
  useEffect(() => {
    if (user && workspaces) {
      syncServerState(user, workspaces);
    }
  }, [user, workspaces, syncServerState]);

  // 4. Prefetch brands for active workspace
  const { data: brands, isFetching: isBrandsFetching, isPending: isBrandsPending } = useWorkspaceBrands(activeWorkspaceId);

  useEffect(() => {
    if (brands !== undefined) {
      setBrandsData(brands);
    }
  }, [brands, setBrandsData]);

  // 4b. Keep blocking workspace-switch loader visible until new workspace queries finish
  const hasObservedSwitchFetchRef = useRef(false);

  useEffect(() => {
    if (!isSwitchingWorkspace) {
      hasObservedSwitchFetchRef.current = false;
      return;
    }
    const safetyTimer = setTimeout(() => {
      setSwitchingWorkspace(false);
    }, 45000);
    return () => clearTimeout(safetyTimer);
  }, [isSwitchingWorkspace, setSwitchingWorkspace]);

  useEffect(() => {
    if (!isSwitchingWorkspace) return;

    const isStillLoading = isBrandsPending || isBrandsFetching || activeFetchingCount > 0;
    if (isStillLoading) {
      hasObservedSwitchFetchRef.current = true;
      return;
    }

    const settleDelayMs = hasObservedSwitchFetchRef.current ? 500 : 1500;
    const settleTimer = setTimeout(() => {
      setSwitchingWorkspace(false);
    }, settleDelayMs);

    return () => clearTimeout(settleTimer);
  }, [isSwitchingWorkspace, isBrandsPending, isBrandsFetching, activeFetchingCount, setSwitchingWorkspace]);

  // 5. Post-hydration authentication guard (uses replace to prevent history traps, preserving destination)
  useEffect(() => {
    if (isHydrated && !token) {
      const redirectUrl =
        pathname && pathname !== '/login' ? `/login?redirect=${encodeURIComponent(pathname)}` : '/login';
      router.replace(redirectUrl);
    }
  }, [isHydrated, token, pathname, router]);

  // 6. Error Fallback Card
  const hasError = (isUserError || isWsError) && Boolean(token);
  if (hasError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-4 text-[var(--text)]">
        <div className="w-full max-w-md rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 text-red-500">
            <AlertCircle size={24} />
          </div>
          <h2 className="text-base font-semibold text-[var(--text)]">Failed to load workspace data</h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            We were unable to connect to the server. Please verify your connection and try again.
          </p>
          <div className="mt-5 flex gap-2.5">
            <button
              type="button"
              onClick={() => {
                refetchUser();
                refetchWs();
              }}
              className="flex-1 rounded-xl bg-[var(--accent)] py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
            >
              Retry Connection
            </button>
            <button
              type="button"
              onClick={() => {
                logout();
                router.replace('/login');
              }}
              className="flex-1 rounded-xl border border-[var(--line)] py-2.5 text-xs font-semibold text-[var(--muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)] cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 7. Loading Shell (Displayed during SSR & initial hydration)
  const hasNoWorkspaces = !isWsPending && workspaces.length === 0;
  const isInitializing =
    !isHydrated ||
    !token ||
    isUserPending ||
    isWsPending ||
    (!activeWorkspace && !hasNoWorkspaces);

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
    <div className={cx('min-h-screen bg-[var(--bg)] text-[var(--text)]', isWalkthroughActive && 'pt-12')}>
      <WalkthroughController />
      <Sidebar mobileOpen={mobileNavOpen} onMobileClose={() => setMobileNavOpen(false)} />
      <div
        className={cx(
          'flex min-h-screen min-w-0 flex-col overflow-x-clip transition-all duration-300 ease-in-out',
          isCollapsed ? 'lg:pl-[72px]' : 'lg:pl-64'
        )}
      >
        <DashboardTopBar onMenuClick={() => setMobileNavOpen(true)} />
        <main className="mx-auto w-full min-w-0 max-w-[1600px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <VerificationBanner />
          {children}
        </main>
        <PaywallModal />
      </div>

      {isSwitchingWorkspace && (
        <div
          role="status"
          aria-live="polite"
          aria-busy="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--bg)]/80 backdrop-blur-sm p-4"
        >
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-7 py-6 shadow-2xl text-center max-w-xs w-full">
            <Loader2 className="animate-spin text-[var(--accent)]" size={28} />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--text)]">Switching workspace…</p>
              {activeWorkspace?.name && (
                <p className="text-xs text-[var(--muted)] truncate">
                  Loading {activeWorkspace.name}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
