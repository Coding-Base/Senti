'use client';

import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  RefreshCw,
  RotateCcw,
  ExternalLink,
  CheckCircle,
  Eye,
  Info,
  ShieldAlert,
  ArrowUpRight,
} from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { DataTable, Column } from '@/components/admin/DataTable';

interface DiagnosticInfo {
  category: string;
  badge: string;
  severity: 'critical' | 'warning' | 'info';
  is_actionable: boolean;
  summary: string;
  remediation?: string;
  raw_error?: string;
}

interface ErrorPostItem {
  id: number;
  campaign_id: number;
  campaign_name: string;
  influencer_id: number;
  influencer_name: string;
  platform: 'IG' | 'TT' | 'X';
  post_url: string;
  status: string;
  polling_tier: string;
  consecutive_fetch_failures: number;
  last_fetch_attempt_at?: string;
  last_successful_fetch_at?: string;
  last_fetch_error?: string;
  created_at: string;
  views: number;
  likes: number;
  comments_count: number;
  diagnostic?: DiagnosticInfo;
}

export default function AdminErrorQueuePage() {
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [posts, setPosts] = useState<ErrorPostItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState('ALL');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadErrorPosts = async (targetPage = 1) => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const params: any = { page: targetPage };
      if (search) params.search = search;
      if (platformFilter !== 'ALL') params.platform = platformFilter;

      const data = await adminApi.get<any>('/system/error-posts/', { params });
      if (data && data.results) {
        setPosts(data.results);
        setTotalPages(data.total_pages || 1);
        setTotalCount(data.count || 0);
        setPage(data.current_page || targetPage);
      } else {
        setPosts(Array.isArray(data) ? data : []);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load error queue.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadErrorPosts(1);
  }, [platformFilter]);

  const handleRetryPost = async (post: ErrorPostItem) => {
    try {
      await adminApi.post(`/system/retry-post/${post.id}/`);
      setSuccessMsg(`Post #${post.id} reset and immediate scrape poll dispatched.`);
      loadErrorPosts(page);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to retry post.');
    }
  };

  const columns: Column<ErrorPostItem>[] = [
    {
      key: 'campaign_name',
      header: 'Campaign & Creator',
      render: (p) => (
        <div className="min-w-0">
          <span className="font-bold text-xs truncate block text-slate-900 dark:text-white">{p.campaign_name}</span>
          <span className="text-[10px] text-slate-400 block">Creator: {p.influencer_name}</span>
        </div>
      ),
    },
    {
      key: 'platform',
      header: 'Platform & URL',
      render: (p) => (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 mb-1">
            <span
              className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded font-mono ${
                p.platform === 'IG'
                  ? 'bg-pink-500/15 text-pink-400'
                  : p.platform === 'TT'
                  ? 'bg-cyan-400/15 text-cyan-400'
                  : 'bg-white/10 text-slate-300'
              }`}
            >
              {p.platform}
            </span>
            <span className="text-[10px] text-slate-500 font-mono">Tier: {p.polling_tier}</span>
          </div>
          <a
            href={p.post_url}
            target="_blank"
            rel="noreferrer"
            className="text-[11px] text-amber-400 hover:underline flex items-center gap-1 truncate max-w-sm"
          >
            {p.post_url} <ExternalLink size={10} className="shrink-0" />
          </a>
        </div>
      ),
    },
    {
      key: 'failures',
      header: 'Failure Tally',
      align: 'center',
      render: (p) => (
        <span
          className={`font-mono text-xs font-black px-2 py-0.5 rounded ${
            p.consecutive_fetch_failures >= 5
              ? 'bg-amber-500/25 text-amber-400 border border-amber-500/40 animate-pulse'
              : 'bg-amber-500/15 text-amber-400'
          }`}
        >
          {p.consecutive_fetch_failures} fails
        </span>
      ),
    },
    {
      key: 'last_fetch_error',
      header: 'Diagnostic Classification & Action',
      render: (p) => {
        const diag = p.diagnostic;
        return (
          <div className="max-w-md space-y-1">
            {diag ? (
              <div>
                <span
                  className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider mb-1 border ${
                    diag.severity === 'critical'
                      ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                      : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                  }`}
                >
                  {diag.badge}
                </span>
                <p className="text-[11px] text-slate-300 font-medium leading-relaxed">
                  {diag.summary}
                </p>
                {diag.remediation && (
                  <p className="text-[10px] text-emerald-400/90 font-mono mt-0.5">
                    Fix: {diag.remediation}
                  </p>
                )}
              </div>
            ) : (
              <span className="text-[10px] font-mono text-amber-400 block truncate">
                {p.last_fetch_error || 'Timeout or empty API response payload'}
              </span>
            )}
            <span className="text-[9px] text-slate-500 block">
              Last Attempt:{' '}
              {p.last_fetch_attempt_at
                ? new Date(p.last_fetch_attempt_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : 'Never'}
            </span>
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (p) => (
        <button
          onClick={() => handleRetryPost(p)}
          className="px-2.5 py-1 rounded-lg border border-amber-500/30 text-amber-400 hover:bg-amber-500/20 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
          title="Reset failure counter and dispatch immediate poll"
        >
          <RotateCcw size={11} /> Reset & Poll Now
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5 border-slate-200 dark:border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5 text-slate-900 dark:text-white">
            <AlertTriangle className="text-amber-500" size={24} /> Post Fetch Failure Queue
          </h1>
          <p className="text-xs text-slate-400 font-medium mt-1">
            Posts with repetitive scraping failures or in ERROR status. Each entry includes automated diagnostic classification and remedial guidance.
          </p>
        </div>

        <button
          onClick={() => loadErrorPosts(page)}
          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
            isDark
              ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <RefreshCw size={13} className={isLoading ? 'animate-spin text-amber-500' : ''} />
          <span>Refresh Queue</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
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
        data={posts}
        isLoading={isLoading}
        searchPlaceholder="Search post URL, error, campaign..."
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          loadErrorPosts(1);
        }}
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        onPageChange={(p) => {
          setPage(p);
          loadErrorPosts(p);
        }}
        filterComponent={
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
        }
        emptyMessage="Clean Error Queue! No tracked posts have failing scraper requests."
      />
    </div>
  );
}
