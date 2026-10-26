'use client';

import React, { useState, useEffect } from 'react';
import {
  Clock,
  RefreshCw,
  ExternalLink,
  Layers,
  Sparkles,
} from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { DataTable, Column } from '@/components/admin/DataTable';

interface PollingQueueItem {
  id: number;
  creator: string;
  campaign: string;
  platform: 'IG' | 'TT' | 'X';
  post_url: string;
  tier: 'T1' | 'T2' | 'T3' | 'T4';
  last_fetched_at?: string;
  next_poll_at?: string;
  failures: number;
}

export default function AdminPollingQueuePage() {
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [posts, setPosts] = useState<PollingQueueItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState('ALL');
  const [tierFilter, setTierFilter] = useState('ALL');
  const [errorMsg, setErrorMsg] = useState('');

  const loadPollingQueue = async (targetPage = 1) => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const params: any = { page: targetPage };
      if (search) params.search = search;
      if (platformFilter !== 'ALL') params.platform = platformFilter;
      if (tierFilter !== 'ALL') params.tier = tierFilter;

      const data = await adminApi.get<any>('/system/polling-queue/', { params });
      if (data && data.results) {
        setPosts(data.results);
        setTotalPages(data.total_pages || 1);
        setTotalCount(data.count || 0);
        setPage(data.current_page || targetPage);
      } else {
        setPosts(Array.isArray(data) ? data : []);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load polling queue.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPollingQueue(1);
  }, [platformFilter, tierFilter]);

  const getTierBadge = (tier: string) => {
    switch (tier) {
      case 'T1':
        return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
      case 'T2':
        return 'bg-blue-500/15 text-blue-400 border-blue-500/30';
      case 'T3':
        return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
      default:
        return 'bg-slate-500/15 text-slate-400 border-slate-500/30';
    }
  };

  const columns: Column<PollingQueueItem>[] = [
    {
      key: 'campaign',
      header: 'Campaign & Creator',
      render: (p) => (
        <div className="min-w-0">
          <span className="font-bold text-xs truncate block text-slate-900 dark:text-white">{p.campaign}</span>
          <span className="text-[10px] text-slate-400 block">Creator: {p.creator}</span>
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
            className="text-[11px] text-amber-400 hover:underline inline-flex items-center gap-1 max-w-sm truncate align-middle"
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
        <span className="text-[10px] text-slate-400 font-mono">
          {p.last_fetched_at
            ? new Date(p.last_fetched_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : 'Pending'}
        </span>
      ),
    },
    {
      key: 'next_poll_at',
      header: 'Next Automated Poll',
      render: (p) => (
        <span className="text-[10px] font-mono font-bold text-amber-400 flex items-center gap-1">
          <Clock size={11} />
          {p.next_poll_at
            ? new Date(p.next_poll_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : 'Now / Due'}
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
          <p className="text-xs text-slate-400 font-medium mt-1">
            Active monitored campaign deliverables and their upcoming decaying polling times (T1: 2h, T2: 6h, T3: 24h).
          </p>
        </div>

        <button
          onClick={() => loadPollingQueue(page)}
          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
            isDark
              ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <RefreshCw size={13} className={isLoading ? 'animate-spin text-amber-500' : ''} />
          <span>Refresh Schedules</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      <DataTable
        columns={columns}
        data={posts}
        isLoading={isLoading}
        searchPlaceholder="Search post URL, creator, campaign..."
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          loadPollingQueue(1);
        }}
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        onPageChange={(p) => {
          setPage(p);
          loadPollingQueue(p);
        }}
        filterComponent={
          <div className="flex items-center gap-2">
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="text-xs rounded-xl px-2.5 py-1.5 border font-bold bg-white dark:bg-[#141722] border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-300"
            >
              <option value="ALL">All Platforms</option>
              <option value="IG">Instagram</option>
              <option value="TT">TikTok</option>
              <option value="X">Twitter / X</option>
            </select>

            <select
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
              className="text-xs rounded-xl px-2.5 py-1.5 border font-bold bg-white dark:bg-[#141722] border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-300"
            >
              <option value="ALL">All Tiers</option>
              <option value="T1">T1 (Every 2h)</option>
              <option value="T2">T2 (Every 6h)</option>
              <option value="T3">T3 (Every 24h)</option>
            </select>
          </div>
        }
        emptyMessage="No posts currently scheduled for automated background polling."
      />
    </div>
  );
}
