'use client';

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  RefreshCw,
  Zap,
  ShieldCheck,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { DataTable, Column } from '@/components/admin/DataTable';

interface AdminInfluencerItem {
  id: number;
  display_name: string;
  niche: string;
  ig_handle?: string;
  tiktok_handle?: string;
  x_handle?: string;
  senti_score: number;
  senti_label: string;
  fake_follower_score: number;
  consecutive_fetch_failures: number;
  last_fetch_error?: string;
  last_successful_fetch_at?: string;
  workspace_name: string;
  platforms: string[];
}

export default function AdminInfluencersPage() {
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [influencers, setInfluencers] = useState<AdminInfluencerItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadInfluencers = async (targetPage = 1) => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const params: any = { page: targetPage };
      if (search) params.search = search;

      const data = await adminApi.get<any>('/influencers/', { params });
      if (data && data.results) {
        setInfluencers(data.results);
        setTotalPages(data.total_pages || 1);
        setTotalCount(data.count || 0);
        setPage(data.current_page || targetPage);
      } else {
        setInfluencers(Array.isArray(data) ? data : []);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load influencer roster.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadInfluencers(1);
  }, []);

  const handleForceRefresh = async (inf: AdminInfluencerItem) => {
    try {
      await adminApi.post(`/influencers/${inf.id}/force-refresh/`);
      setSuccessMsg(`Background scrape refresh task dispatched for ${inf.display_name}.`);
      loadInfluencers();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to trigger re-scrape.');
    }
  };

  const handleResetFailures = async (inf: AdminInfluencerItem) => {
    try {
      await adminApi.post(`/influencers/${inf.id}/reset-failures/`);
      setSuccessMsg(`Failure counter reset for ${inf.display_name}.`);
      loadInfluencers();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to reset failures.');
    }
  };

  const columns: Column<AdminInfluencerItem>[] = [
    {
      key: 'display_name',
      header: 'Creator Profile',
      render: (i) => (
        <div className="min-w-0">
          <span className="font-bold text-xs truncate block">{i.display_name}</span>
          <span className="text-[10px] text-slate-500 block">
            {i.niche || 'General'} · Workspace: {i.workspace_name}
          </span>
        </div>
      ),
    },
    {
      key: 'platforms',
      header: 'Connected Handles',
      render: (i) => (
        <div className="flex flex-wrap gap-1 text-[10px] font-mono">
          {i.ig_handle && <span className="px-1.5 py-0.5 rounded bg-pink-500/10 text-pink-400">IG: @{i.ig_handle}</span>}
          {i.tiktok_handle && <span className="px-1.5 py-0.5 rounded bg-cyan-400/10 text-cyan-400">TT: @{i.tiktok_handle}</span>}
          {i.x_handle && <span className="px-1.5 py-0.5 rounded bg-white/10 text-slate-300">X: @{i.x_handle}</span>}
        </div>
      ),
    },
    {
      key: 'senti_score',
      header: 'Senti Score',
      align: 'center',
      render: (i) => (
        <div className="flex flex-col items-center">
          <span className="text-base font-black font-mono tracking-tight text-amber-400">
            {i.senti_score || 0}
          </span>
          <span className="text-[9px] font-black uppercase text-slate-500">
            {i.senti_label || 'AVERAGE'}
          </span>
        </div>
      ),
    },
    {
      key: 'fake_follower_score',
      header: 'Authenticity',
      align: 'center',
      render: (i) => (
        <span
          className={`font-mono text-xs font-bold ${
            (i.fake_follower_score || 0) >= 75
              ? 'text-emerald-400'
              : (i.fake_follower_score || 0) >= 50
              ? 'text-amber-400'
              : 'text-rose-400'
          }`}
        >
          {i.fake_follower_score || 0}%
        </span>
      ),
    },
    {
      key: 'consecutive_fetch_failures',
      header: 'Scrape Status',
      render: (i) => (
        <div>
          {i.consecutive_fetch_failures > 0 ? (
            <span
              className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 font-extrabold"
              title={i.last_fetch_error}
            >
              <AlertTriangle size={11} /> {i.consecutive_fetch_failures} errors
            </span>
          ) : (
            <span className="text-[10px] text-emerald-400 font-semibold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Healthy
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Operations Controls',
      align: 'right',
      render: (i) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => handleForceRefresh(i)}
            className="px-2.5 py-1 rounded-lg border border-white/[0.08] hover:bg-white/[0.08] text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
            title="Dispatch immediate profile benchmark scrape"
          >
            <RefreshCw size={11} /> Force Refresh
          </button>
          {i.consecutive_fetch_failures > 0 && (
            <button
              onClick={() => handleResetFailures(i)}
              className="p-1 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/20 text-xs cursor-pointer"
              title="Reset failure counter"
            >
              <RotateCcw size={13} />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5 border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
            <Sparkles className="text-rose-500" size={24} /> Creator Roster Oversight
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Audit Senti Scores, authenticity confidence, and scrape health across all registered creators.
          </p>
        </div>

        <button
          onClick={() => loadInfluencers(page)}
          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
            isDark
              ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <RefreshCw size={13} className={isLoading ? 'animate-spin text-rose-500' : ''} />
          <span>Refresh Roster</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
          {successMsg}
        </div>
      )}

      <DataTable
        columns={columns}
        data={influencers}
        isLoading={isLoading}
        searchPlaceholder="Search creator name or handle..."
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          loadInfluencers(1);
        }}
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        onPageChange={(p) => {
          setPage(p);
          loadInfluencers(p);
        }}
      />
    </div>
  );
}
