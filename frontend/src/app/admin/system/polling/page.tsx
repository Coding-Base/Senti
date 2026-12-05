'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Clock,
  RefreshCw,
  ExternalLink,
  Sliders,
  ShieldAlert,
} from 'lucide-react';
import { useAdminAuthStore } from '@/stores/adminAuthStore';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { DataTable, Column } from '@/components/admin/DataTable';
import {
  adminPollingDefaultsOptions,
  adminPollingQueueOptions,
  PollingQueueItem,
} from '@/hooks/queries/useAdminPolling';

export default function AdminPollingQueuePage() {
  const { adminUser } = useAdminAuthStore();
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';
  const role = adminUser?.admin_role || 'SUPPORT';
  const canView = role === 'SUPER_ADMIN' || role === 'DEVELOPER';

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState('ALL');
  const [tierFilter, setTierFilter] = useState('ALL');

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const {
    data: queueData,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery(
    adminPollingQueueOptions(
      {
        page,
        search: debouncedSearch,
        platform: platformFilter,
        tier: tierFilter,
      },
      canView
    )
  );

  const { data: defaults } = useQuery(adminPollingDefaultsOptions(canView));

  if (!canView) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <div
          className={`rounded-2xl border p-6 ${
            isDark ? 'bg-[#151e27] border-white/[0.08]' : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          <div className="flex items-start gap-3 text-rose-600 dark:text-rose-400 text-sm">
            <ShieldAlert size={18} className="shrink-0 mt-0.5" />
            <div>
              <h1 className="font-bold">Access Restricted</h1>
              <p className="text-xs mt-1 text-slate-600 dark:text-slate-400">
                Developer or Super Admin privileges are required to view the polling queue.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const posts = queueData?.results ?? [];
  const totalPages = queueData?.total_pages ?? 1;
  const totalCount = queueData?.count ?? 0;

  const activeInt = defaults?.active_campaign_poll_interval_hours ?? 2;
  const t1Int = defaults?.t1_interval_hours ?? 2;
  const t2Int = defaults?.t2_interval_hours ?? 6;
  const t3Int = defaults?.t3_interval_hours ?? 24;

  const getTierBadge = (tier: string) => {
    switch (tier) {
      case 'T1':
        return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30';
      case 'T2':
        return 'bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30';
      case 'T3':
        return 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30';
      default:
        return 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30';
    }
  };

  const formatTimestamp = (iso: string) =>
    new Date(iso).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const columns: Column<PollingQueueItem>[] = [
    {
      key: 'campaign',
      header: 'Campaign & Creator',
      render: (p) => (
        <div className="min-w-0">
          <span className="font-bold text-xs truncate block text-slate-900 dark:text-white">{p.campaign}</span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Creator: {p.creator}</span>
        </div>
      ),
    },
    {
      key: 'platform',
      header: 'Platform & URL',
      render: (p) => (
        <div className="min-w-0">
          <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded font-mono mr-2 bg-slate-800 text-slate-300">
            {p.platform}
          </span>
          <a
            href={p.post_url}
            target="_blank"
            rel="noreferrer"
            className="text-[11px] text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1 max-w-sm truncate align-middle"
          >
            {p.post_url} <ExternalLink size={10} />
          </a>
        </div>
      ),
    },
    {
      key: 'tier',
      header: 'Decaying Tier',
      align: 'center',
      render: (p) => (
        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border tracking-wider font-mono ${getTierBadge(p.tier)}`}>
          {p.tier}
        </span>
      ),
    },
    {
      key: 'last_fetched_at',
      header: 'Last Scraped',
      render: (p) => (
        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
          {p.last_fetched_at ? formatTimestamp(p.last_fetched_at) : 'Pending'}
        </span>
      ),
    },
    {
      key: 'next_poll_at',
      header: 'Next Automated Poll',
      render: (p) => (
        <span className="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
          <Clock size={11} />
          {p.next_poll_at ? formatTimestamp(p.next_poll_at) : 'Now / Due'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5 border-slate-200 dark:border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5 text-slate-900 dark:text-white">
            <Clock className="text-amber-500" size={24} /> Automated Polling Scheduler
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 font-medium mt-1">
            Active monitored campaign deliverables (Active: {activeInt}h | T1: {t1Int}h, T2: {t2Int}h, T3: {t3Int}h &bull; 1 credit/poll/post).
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/admin/system/polling/settings"
            className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-amber-500/20"
          >
            <Sliders size={13} />
            <span>Polling Settings</span>
          </Link>

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
              isDark
                ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <RefreshCw size={13} className={isFetching ? 'animate-spin text-amber-500' : ''} />
            <span>Refresh Schedules</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold">
          {(error as Error).message || 'Failed to load polling queue.'}
        </div>
      )}

      <DataTable
        columns={columns}
        data={posts}
        isLoading={isLoading}
        searchPlaceholder="Search post URL, creator, campaign..."
        searchValue={searchInput}
        onSearchChange={(v) => {
          setSearchInput(v);
          setPage(1);
        }}
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        onPageChange={(p) => setPage(p)}
        filterComponent={
          <div className="flex items-center gap-2">
            <select
              aria-label="Filter by platform"
              value={platformFilter}
              onChange={(e) => {
                setPlatformFilter(e.target.value);
                setPage(1);
              }}
              className="text-xs rounded-xl px-2.5 py-1.5 border font-bold bg-white dark:bg-[#141722] border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-300"
            >
              <option value="ALL">All Platforms</option>
              <option value="IG">Instagram</option>
              <option value="TT">TikTok</option>
              <option value="X">Twitter / X</option>
            </select>

            <select
              aria-label="Filter by polling tier"
              value={tierFilter}
              onChange={(e) => {
                setTierFilter(e.target.value);
                setPage(1);
              }}
              className="text-xs rounded-xl px-2.5 py-1.5 border font-bold bg-white dark:bg-[#141722] border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-300"
            >
              <option value="ALL">All Tiers</option>
              <option value="T1">T1 (Every {t1Int}h)</option>
              <option value="T2">T2 (Every {t2Int}h)</option>
              <option value="T3">T3 (Every {t3Int}h)</option>
            </select>
          </div>
        }
        emptyMessage="No posts currently scheduled for automated background polling."
      />
    </div>
  );
}
