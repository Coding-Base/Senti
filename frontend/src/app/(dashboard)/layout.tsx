'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { Sidebar } from '@/components/layout/Sidebar';
import { DashboardTopBar } from '@/components/layout/DashboardTopBar';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { isAuthenticated, isLoading, activeWorkspace, fetchUserAndWorkspaces } = useAuthStore();
  const { fetchBrands } = useWorkspaceStore();

  // Load user session on mount
  useEffect(() => {
    fetchUserAndWorkspaces();
  }, []);

  // Fetch client brands if workspace changes
  useEffect(() => {
    if (activeWorkspace) {
      fetchBrands(activeWorkspace.id);
    }
  }, [activeWorkspace]);

  // Redirect to login if unauthenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isLoading, isAuthenticated]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#070B12] text-slate-200">
        <div className="flex flex-col items-center gap-3">
          <svg className="animate-spin h-8 w-8 text-amber-500" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span className="text-xs uppercase tracking-widest text-slate-400 font-bold">
            Synchronizing Sentimentri Engine...
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  return (
    <div className="min-h-screen bg-[var(--bg)] flex flex-col text-[var(--text)] transition-colors">
      {/* Top Header Bar across the whole viewport */}
      <DashboardTopBar />

      <div className="flex flex-1 relative">
        {/* Sidebar Navigation */}
        <Sidebar />

        {/* Main Content Area */}
        <div 
          className="flex-1 flex flex-col bg-[var(--bg)] min-h-[calc(100vh-4rem)]" 
          style={{ marginLeft: '18rem', width: 'calc(100% - 18rem)' }}
        >
          <main className="flex-1 p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
