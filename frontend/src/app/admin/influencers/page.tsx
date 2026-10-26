'use client';

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  RefreshCw,
  Clock,
  CheckCircle,
  AlertTriangle,
  RotateCcw,
  Plus,
  Trash2,
  ExternalLink,
  ShieldCheck,
  Check,
  Sliders,
  Users,
} from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { DataTable, Column } from '@/components/admin/DataTable';

interface AdminGlobalInfluencerItem {
  id: number;
  display_name: string;
  niche?: string;
  avatar_url?: string;
  ig_handle?: string;
  tiktok_handle?: string;
  x_handle?: string;
  senti_score: number;
  senti_label: string;
  fake_follower_score: number;
  consecutive_fetch_failures: number;
  last_fetch_error?: string;
  last_scraped_at?: string;
  data_expires_at?: string;
  scrape_in_progress: boolean;
  data_freshness: string;
  is_data_stale: boolean;
  age_hours?: number;
  age_display: string;
  total_followers: number;
  workspaces_count: number;
  platforms: string[];
  created_at: string;
  updated_at: string;
}

export default function AdminInfluencersPage() {
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [influencers, setInfluencers] = useState<AdminGlobalInfluencerItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [ordering, setOrdering] = useState('-created_at');

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Staleness threshold state
  const [thresholdHours, setThresholdHours] = useState<number>(24);
  const [savedThresholdHours, setSavedThresholdHours] = useState<number>(24);
  const [isSavingThreshold, setIsSavingThreshold] = useState(false);

  // Add Creator Modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSubmittingAdd, setIsSubmittingAdd] = useState(false);
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newNiche, setNewNiche] = useState('');
  const [newIgHandle, setNewIgHandle] = useState('');
  const [newTiktokHandle, setNewTiktokHandle] = useState('');
  const [newXHandle, setNewXHandle] = useState('');

  // Delete modal state
  const [creatorToDelete, setCreatorToDelete] = useState<AdminGlobalInfluencerItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Refetch All modal state
  const [isRefetchAllModalOpen, setIsRefetchAllModalOpen] = useState(false);
  const [refetchOnlyStale, setRefetchOnlyStale] = useState(true);
  const [isRefetchingAll, setIsRefetchingAll] = useState(false);

  // Load staleness config
  const loadStalenessConfig = async () => {
    try {
      const data = await adminApi.get<any>('/influencers/staleness-config/');
      if (data && data.threshold_hours) {
        setThresholdHours(data.threshold_hours);
        setSavedThresholdHours(data.threshold_hours);
      }
    } catch (err: any) {
      console.warn('Could not load staleness config:', err);
    }
  };

  // Save staleness threshold
  const handleSaveThreshold = async (targetHours?: number) => {
    const hoursToSave = targetHours !== undefined ? targetHours : thresholdHours;
    try {
      setIsSavingThreshold(true);
      setErrorMsg('');
      setSuccessMsg('');
      const data = await adminApi.post<any>('/influencers/staleness-config/', {
        threshold_hours: hoursToSave,
      });
      setSavedThresholdHours(data.threshold_hours);
      setThresholdHours(data.threshold_hours);
      setSuccessMsg(data.message || `Influencer staleness threshold set to ${data.threshold_hours} hours.`);
      // Reload influencers to re-evaluate staleness badges
      loadInfluencers(page);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update staleness threshold.');
    } finally {
      setIsSavingThreshold(false);
    }
  };

  // Load influencers from server
  const loadInfluencers = async (targetPage = 1) => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const params: any = { page: targetPage };
      if (search) params.search = search;
      if (freshnessFilter !== 'all') params.freshness = freshnessFilter;
      if (ordering) params.ordering = ordering;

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
      setErrorMsg(err.message || 'Failed to load creator directory.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStalenessConfig();
    loadInfluencers(1);
  }, []);

  // Trigger search / filter reload
  const handleFilterChange = (filter: string) => {
    setFreshnessFilter(filter);
    setPage(1);
    setTimeout(() => loadInfluencers(1), 0);
  };

  // Trigger single force-refresh
  const handleForceRefresh = async (inf: AdminGlobalInfluencerItem) => {
    try {
      setErrorMsg('');
      await adminApi.post(`/influencers/${inf.id}/force-refresh/`);
      setSuccessMsg(`Background scrape refresh task dispatched for ${inf.display_name}.`);
      loadInfluencers(page);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to trigger re-scrape.');
    }
  };

  // Reset failures
  const handleResetFailures = async (inf: AdminGlobalInfluencerItem) => {
    try {
      setErrorMsg('');
      await adminApi.post(`/influencers/${inf.id}/reset-failures/`);
      setSuccessMsg(`Failure counter reset for ${inf.display_name}.`);
      loadInfluencers(page);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to reset failures.');
    }
  };

  // Trigger refetch all
  const handleRefetchAllConfirm = async () => {
    try {
      setIsRefetchingAll(true);
      setErrorMsg('');
      const data = await adminApi.post<any>('/influencers/refetch-all/', {
        only_stale: refetchOnlyStale,
      });
      setSuccessMsg(data.message || `Queued creators for background update.`);
      setIsRefetchAllModalOpen(false);
      loadInfluencers(page);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to trigger bulk refresh.');
    } finally {
      setIsRefetchingAll(false);
    }
  };

  // Handle Add Creator Submit
  const handleAddCreator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIgHandle && !newTiktokHandle && !newXHandle) {
      setErrorMsg('Please specify at least one social handle (Instagram, TikTok, or X).');
      return;
    }

    try {
      setIsSubmittingAdd(true);
      setErrorMsg('');
      await adminApi.post('/influencers/', {
        display_name: newDisplayName.trim(),
        niche: newNiche.trim(),
        ig_handle: newIgHandle.trim(),
        tiktok_handle: newTiktokHandle.trim(),
        x_handle: newXHandle.trim(),
      });
      setSuccessMsg(`Creator successfully added! SociaVault profiling task dispatched.`);
      setIsAddModalOpen(false);
      setNewDisplayName('');
      setNewNiche('');
      setNewIgHandle('');
      setNewTiktokHandle('');
      setNewXHandle('');
      loadInfluencers(1);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create influencer record.');
    } finally {
      setIsSubmittingAdd(false);
    }
  };

  // Handle Delete Confirm
  const handleDeleteConfirm = async () => {
    if (!creatorToDelete) return;
    try {
      setIsDeleting(true);
      setErrorMsg('');
      await adminApi.delete(`/influencers/${creatorToDelete.id}/`);
      setSuccessMsg(`Creator ${creatorToDelete.display_name} deleted successfully.`);
      setCreatorToDelete(null);
      loadInfluencers(page);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete creator.');
    } finally {
      setIsDeleting(false);
    }
  };

  const columns: Column<AdminGlobalInfluencerItem>[] = [
    {
      key: 'display_name',
      header: 'Creator Profile',
      sortable: true,
      render: (i) => (
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={i.avatar_url || 'https://abs.twimg.com/sticky/default_profile_images/default_profile_normal.png'}
            alt={i.display_name}
            referrerPolicy="no-referrer"
            onError={(e) => {
              const clean = (i.display_name || 'Creator').trim();
              const parts = clean.split(/\s+/);
              const initials = ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase() || 'CR';
              (e.target as HTMLImageElement).src = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" rx="80" fill="%2318181b"/><text x="50%" y="54%" font-family="system-ui,-apple-system,sans-serif" font-size="52" font-weight="700" fill="%23fafafa" text-anchor="middle" dominant-baseline="middle">${initials}</text></svg>`;
            }}
            className={`w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-white/[0.08] shrink-0`}
          />
          <div className="min-w-0">
            <span className="font-bold text-xs truncate block hover:text-amber-400 transition-colors">
              {i.display_name}
            </span>
            <span className="text-[10px] text-slate-500 block truncate">
              {i.niche || 'General'} · {(i.total_followers || 0).toLocaleString()} total followers
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'platforms',
      header: 'Handles',
      render: (i) => (
        <div className="flex flex-wrap gap-1 text-[10px] font-mono">
          {i.ig_handle && (
            <span className="px-1.5 py-0.5 rounded bg-pink-500/10 text-pink-400 border border-pink-500/20">
              IG: @{i.ig_handle}
            </span>
          )}
          {i.tiktok_handle && (
            <span className="px-1.5 py-0.5 rounded bg-cyan-400/10 text-cyan-400 border border-cyan-400/20">
              TT: @{i.tiktok_handle}
            </span>
          )}
          {i.x_handle && (
            <span className="px-1.5 py-0.5 rounded border bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-white/20">
              X: @{i.x_handle}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'last_scraped_at',
      header: 'Age / Freshness',
      sortable: true,
      render: (i) => (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            {i.scrape_in_progress ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                <RefreshCw size={10} className="animate-spin" /> Scraping...
              </span>
            ) : i.is_data_stale ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                <Clock size={10} /> Stale (&gt;{savedThresholdHours}h)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <CheckCircle size={10} /> Fresh
              </span>
            )}
          </div>
          <span className="text-[10px] text-slate-400 font-mono block">
            {i.age_display}
          </span>
          {i.last_scraped_at && (
            <span className="text-[9px] text-slate-500 block truncate" title={i.last_scraped_at}>
              Last: {new Date(i.last_scraped_at).toLocaleDateString()} {new Date(i.last_scraped_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'senti_score',
      header: 'Senti Score',
      align: 'center',
      sortable: true,
      render: (i) => (
        <div className="flex flex-col items-center">
          <span className="text-base font-black font-mono tracking-tight text-amber-400">
            {i.senti_score || 0}
          </span>
          <span className="text-[9px] font-black uppercase text-slate-500 tracking-wider">
            {i.senti_label || 'AVERAGE'}
          </span>
        </div>
      ),
    },
    {
      key: 'fake_follower_score',
      header: 'Authenticity',
      align: 'center',
      sortable: true,
      render: (i) => (
        <span
          className={`font-mono text-xs font-bold ${
            (i.fake_follower_score || 0) >= 75
              ? 'text-emerald-400'
              : (i.fake_follower_score || 0) >= 50
              ? 'text-amber-400'
              : 'text-amber-600'
          }`}
        >
          {i.fake_follower_score || 0}%
        </span>
      ),
    },
    {
      key: 'workspaces_count',
      header: 'Workspaces',
      align: 'center',
      render: (i) => (
        <span className="text-xs font-mono font-bold text-slate-400 flex items-center justify-center gap-1">
          <Users size={12} className="text-slate-500" />
          {i.workspaces_count || 0}
        </span>
      ),
    },
    {
      key: 'consecutive_fetch_failures',
      header: 'Health',
      render: (i) => (
        <div>
          {i.consecutive_fetch_failures > 0 ? (
            <span
              className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 font-extrabold border border-amber-500/30"
              title={i.last_fetch_error || 'Fetch issues encountered'}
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
      header: 'Actions',
      align: 'right',
      render: (i) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => handleForceRefresh(i)}
            disabled={i.scrape_in_progress}
            className={`px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              isDark
                ? 'border-white/[0.08] hover:bg-amber-500/15 hover:border-amber-500/30 hover:text-amber-300 text-slate-300'
                : 'border-slate-200 hover:bg-amber-50 hover:border-amber-200 hover:text-amber-800 text-slate-700'
            } disabled:opacity-40 disabled:cursor-not-allowed`}
            title="Dispatch immediate background refresh"
          >
            <RefreshCw size={11} className={i.scrape_in_progress ? 'animate-spin text-amber-400' : ''} />
            <span>Refetch</span>
          </button>

          {i.consecutive_fetch_failures > 0 && (
            <button
              onClick={() => handleResetFailures(i)}
              className="p-1 rounded-lg border border-amber-500/30 text-amber-400 hover:bg-amber-500/20 text-xs cursor-pointer"
              title="Reset failure counter"
            >
              <RotateCcw size={13} />
            </button>
          )}

          <button
            onClick={() => setCreatorToDelete(i)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-400 hover:border-amber-500/30 hover:bg-amber-500/15 hover:text-amber-500 text-xs cursor-pointer transition-colors"
            title="Delete from global catalog"
          >
            <Trash2 size={13} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 font-sans">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5 border-slate-200 dark:border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
            <Sparkles className="text-amber-400" size={24} /> Influencer Catalog & Freshness Engine
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Platform-wide directory of analyzed creators. Configure data age thresholds, trigger real-time background refreshes, and onboard new creators.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsRefetchAllModalOpen(true)}
            className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              isDark
                ? 'bg-white/[0.03] border-white/[0.08] text-slate-200 hover:bg-white/[0.08]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <RefreshCw size={13} />
            <span>Refetch All</span>
          </button>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="py-2 px-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-md shadow-amber-500/20 transition-all"
          >
            <Plus size={14} />
            <span>Add Creator</span>
          </button>
        </div>
      </div>

      {/* Staleness Configuration Card */}
      <div
        className={`p-5 rounded-2xl border transition-colors ${
          isDark
            ? 'bg-[#0E1017] border-white/[0.08] shadow-sm'
            : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Clock className="text-amber-400" size={17} />
              <h2 className="text-sm font-extrabold tracking-tight">
                Creator Data Staleness Threshold
              </h2>
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30">
                Active: {savedThresholdHours} Hours
              </span>
            </div>
            <p className="text-xs text-slate-400 max-w-3xl">
              When a user searches for or adds an existing creator older than this threshold, current cached data is served instantly while an automated background task refreshes comments, sentiment, and Senti scores.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              {[12, 24, 48, 72, 168].map((h) => (
                <button
                  key={h}
                  onClick={() => {
                    setThresholdHours(h);
                    handleSaveThreshold(h);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer border ${
                    savedThresholdHours === h
                      ? 'bg-amber-500 text-slate-900 border-amber-500'
                      : isDark
                      ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {h}h
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.08] rounded-xl px-2.5 py-1">
                <input
                  type="number"
                  min={1}
                  max={8760}
                  value={thresholdHours}
                  onChange={(e) => setThresholdHours(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-14 bg-transparent text-xs font-mono font-bold text-center focus:outline-none text-slate-900 dark:text-white"
                />
                <span className="text-[10px] font-mono text-slate-400 uppercase">hrs</span>
              </div>

              <button
                disabled={isSavingThreshold || thresholdHours === savedThresholdHours}
                onClick={() => handleSaveThreshold()}
                className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {isSavingThreshold ? (
                  <RefreshCw size={12} className="animate-spin" />
                ) : (
                  <Check size={12} />
                )}
                <span>Save</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Messages */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg('')} className="text-[10px] uppercase font-bold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center justify-between">
          <span>{successMsg}</span>
          <button onClick={() => setSuccessMsg('')} className="text-[10px] uppercase font-bold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Main Table with Filter Components */}
      <DataTable
        columns={columns}
        data={influencers}
        isLoading={isLoading}
        searchPlaceholder="Search by name, niche, @handle..."
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
          setTimeout(() => loadInfluencers(1), 200);
        }}
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        onPageChange={(p) => {
          setPage(p);
          loadInfluencers(p);
        }}
        sortBy={ordering.replace('-', '')}
        sortOrder={ordering.startsWith('-') ? 'desc' : 'asc'}
        onSort={(key) => {
          const newOrder = ordering === `-${key}` ? key : `-${key}`;
          setOrdering(newOrder);
          setTimeout(() => loadInfluencers(1), 0);
        }}
        filterComponent={
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[10px] text-slate-500 uppercase font-black">Filter:</span>
            {['all', 'fresh', 'stale', 'never_scraped'].map((f) => (
              <button
                key={f}
                onClick={() => handleFilterChange(f)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition-colors cursor-pointer border ${
                  freshnessFilter === f
                    ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                    : isDark
                    ? 'bg-white/[0.02] border-white/[0.06] text-slate-400 hover:text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {f.replace('_', ' ')}
              </button>
            ))}
          </div>
        }
        actionComponent={
          <button
            onClick={() => loadInfluencers(page)}
            className={`p-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              isDark
                ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
            title="Reload table"
          >
            <RefreshCw size={12} className={isLoading ? 'animate-spin text-amber-400' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        }
      />

      {/* Add Influencer Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div
            className={`w-full max-w-lg rounded-2xl border p-6 space-y-4 shadow-2xl transition-all ${
              isDark ? 'bg-[#0E1017] border-white/[0.1] text-slate-200' : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            <div className={`flex items-center justify-between border-b pb-3 border-slate-200 dark:border-white/[0.08]`}>
              <div className="flex items-center gap-2">
                <Plus className="text-amber-400" size={18} />
                <h3 className="text-sm font-extrabold uppercase tracking-wider">
                  Onboard Creator to Catalog
                </h3>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-white text-xs cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddCreator} className="space-y-3.5">
              <div>
                <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">
                  Creator Display Name (Optional)
                </label>
                <input
                  type="text"
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  placeholder="e.g. John Doe"
                  className={`w-full text-xs rounded-xl px-3.5 py-2.5 border focus:outline-none focus:border-amber-500 font-sans ${
                    isDark
                      ? 'bg-white/[0.03] border-white/[0.08] text-white placeholder-slate-500'
                      : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400'
                  }`}
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">
                  Primary Niche / Category
                </label>
                <input
                  type="text"
                  value={newNiche}
                  onChange={(e) => setNewNiche(e.target.value)}
                  placeholder="e.g. Tech, Lifestyle, Gaming, Fitness"
                  className={`w-full text-xs rounded-xl px-3.5 py-2.5 border focus:outline-none focus:border-amber-500 font-sans ${
                    isDark
                      ? 'bg-white/[0.03] border-white/[0.08] text-white placeholder-slate-500'
                      : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400'
                  }`}
                />
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-white/[0.02] space-y-3">
                <span className="text-[10px] font-black uppercase text-slate-400 block">
                  Platform Profiles (Provide at least one)
                </span>

                <div>
                  <label className="text-[10px] font-bold text-pink-400 block mb-1">
                    Instagram Handle or URL
                  </label>
                  <input
                    type="text"
                    value={newIgHandle}
                    onChange={(e) => setNewIgHandle(e.target.value)}
                    placeholder="e.g. @handle or https://instagram.com/handle"
                    className={`w-full text-xs rounded-xl px-3 py-2 border focus:outline-none focus:border-pink-500/60 font-sans ${
                      isDark
                        ? 'bg-white/[0.03] border-white/[0.08] text-white placeholder-slate-500'
                        : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400'
                    }`}
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-cyan-400 block mb-1">
                    TikTok Handle or URL
                  </label>
                  <input
                    type="text"
                    value={newTiktokHandle}
                    onChange={(e) => setNewTiktokHandle(e.target.value)}
                    placeholder="e.g. @handle or https://tiktok.com/@handle"
                    className={`w-full text-xs rounded-xl px-3 py-2 border focus:outline-none focus:border-cyan-400/60 font-sans ${
                      isDark
                        ? 'bg-white/[0.03] border-white/[0.08] text-white placeholder-slate-500'
                        : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400'
                    }`}
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-300 block mb-1">
                    X / Twitter Handle or URL
                  </label>
                  <input
                    type="text"
                    value={newXHandle}
                    onChange={(e) => setNewXHandle(e.target.value)}
                    placeholder="e.g. @handle or https://x.com/handle"
                    className={`w-full text-xs rounded-xl px-3 py-2 border focus:outline-none focus:border-white/40 font-sans ${
                      isDark
                        ? 'bg-white/[0.03] border-white/[0.08] text-white placeholder-slate-500'
                        : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400'
                    }`}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAdd}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-md shadow-amber-500/20 disabled:opacity-40"
                >
                  {isSubmittingAdd ? (
                    <RefreshCw size={12} className="animate-spin" />
                  ) : (
                    <Plus size={12} />
                  )}
                  <span>Add & Profile Creator</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {creatorToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div
            className={`w-full max-w-md rounded-2xl border p-6 space-y-4 shadow-2xl transition-all ${
              isDark ? 'bg-[#0E1017] border-white/[0.1] text-slate-200' : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            <div className="flex items-center gap-2.5 text-amber-400">
              <AlertTriangle size={20} />
              <h3 className="text-sm font-extrabold uppercase tracking-wider">
                Delete Influencer Catalog Record
              </h3>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Are you sure you want to delete <span className="font-bold text-slate-900 dark:text-white">{creatorToDelete.display_name}</span>? This will permanently remove the record, metrics, and DeepSeek cache from the platform directory.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreatorToDelete(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleDeleteConfirm}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                {isDeleting ? <RefreshCw size={12} className="animate-spin" /> : <Trash2 size={12} />}
                <span>Confirm Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Refetch All Modal */}
      {isRefetchAllModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div
            className={`w-full max-w-md rounded-2xl border p-6 space-y-4 shadow-2xl transition-all ${
              isDark ? 'bg-[#0E1017] border-white/[0.1] text-slate-200' : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            <div className="flex items-center gap-2.5 text-amber-400">
              <RefreshCw size={18} />
              <h3 className="text-sm font-extrabold uppercase tracking-wider">
                Bulk Profile Refresh
              </h3>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Dispatch background tasks to re-scrape SociaVault, recalculate comments, sentiment, and Senti scores across the catalog.
            </p>

            <div className="space-y-2 p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-white/[0.02]">
              <label className="flex items-center gap-2.5 cursor-pointer text-xs">
                <input
                  type="radio"
                  name="refetch_scope"
                  checked={refetchOnlyStale}
                  onChange={() => setRefetchOnlyStale(true)}
                  className="accent-amber-500"
                />
                <span className="font-bold text-slate-200">
                  Only Stale Creators (&gt;{savedThresholdHours}h old or unscraped)
                </span>
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer text-xs">
                <input
                  type="radio"
                  name="refetch_scope"
                  checked={!refetchOnlyStale}
                  onChange={() => setRefetchOnlyStale(false)}
                  className="accent-amber-500"
                />
                <span className="font-bold text-slate-200">
                  All Creators in Catalog (up to 100 batch)
                </span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsRefetchAllModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isRefetchingAll}
                onClick={handleRefetchAllConfirm}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-40 shadow-md shadow-amber-500/20"
              >
                {isRefetchingAll ? <RefreshCw size={12} className="animate-spin" /> : <RefreshCw size={12} />}
                <span>Start Background Refetch</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
