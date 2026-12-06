'use client';

import React, { useState, useEffect } from 'react';
import {
  Layers,
  RefreshCw,
  Play,
  Square,
  AlertTriangle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useAdminCampaigns } from '@/hooks/queries/useAdmin';
import {
  useAdminDeleteCampaign,
  useAdminForceStopCampaign,
  useAdminForceRestartCampaign,
} from '@/hooks/mutations/useAdminMutations';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { DataTable, Column } from '@/components/admin/DataTable';

interface AdminCampaignItem {
  id: number;
  name: string;
  workspace_name: string;
  brand_name: string;
  status: 'DRAFT' | 'PROPOSAL' | 'APPROVED' | 'ACTIVE' | 'STOPPED' | 'COMPLETED' | 'ARCHIVED';
  budget: string | number;
  currency: string;
  influencers_count: number;
  tracked_posts_count: number;
  error_posts_count: number;
  created_at: string;
}

export default function AdminCampaignsPage() {
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [campaignToDelete, setCampaignToDelete] = useState<AdminCampaignItem | null>(null);

  const deleteCampaignMutation = useAdminDeleteCampaign();
  const forceStopMutation = useAdminForceStopCampaign();
  const forceRestartMutation = useAdminForceRestartCampaign();

  const queryParams = {
    page,
    ...(search ? { search } : {}),
    ...(statusFilter ? { status: statusFilter } : {}),
  };

  const { data, isLoading, error, refetch, isFetching } = useAdminCampaigns(queryParams);

  const campaigns: AdminCampaignItem[] = (data && (data as any).results)
    ? (data as any).results
    : (Array.isArray(data) ? (data as AdminCampaignItem[]) : []);
  const totalPages = (data && (data as any).total_pages) || 1;
  const totalCount = (data && (data as any).count) || campaigns.length;

  const handleDeleteCampaignConfirm = async () => {
    if (!campaignToDelete) return;
    try {
      setErrorMsg('');
      await deleteCampaignMutation.mutateAsync(campaignToDelete.id);
      setSuccessMsg(`Campaign "${campaignToDelete.name}" permanently deleted.`);
      setCampaignToDelete(null);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete campaign.');
    }
  };

  const handleForceStop = async (campaign: AdminCampaignItem) => {
    try {
      setErrorMsg('');
      await forceStopMutation.mutateAsync(campaign.id);
      setSuccessMsg(`Campaign '${campaign.name}' force-stopped and all post tracking paused.`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to stop campaign.');
    }
  };

  const handleForceRestart = async (campaign: AdminCampaignItem) => {
    try {
      setErrorMsg('');
      await forceRestartMutation.mutateAsync(campaign.id);
      setSuccessMsg(`Campaign '${campaign.name}' restarted with immediate post poll scheduled.`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to restart campaign.');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
      case 'APPROVED':
        return 'bg-blue-500/15 text-blue-400 border-blue-500/30';
      case 'STOPPED':
        return 'bg-amber-600/15 text-amber-500 border-amber-600/30';
      case 'COMPLETED':
        return 'bg-slate-500/15 text-slate-300 border-slate-500/30';
      default:
        return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
    }
  };

  const columns: Column<AdminCampaignItem>[] = [
    {
      key: 'name',
      header: 'Campaign & Brand',
      render: (c) => (
        <div className="min-w-0">
          <span className="font-bold text-xs truncate block">{c.name}</span>
          <span className="text-[10px] text-slate-700 dark:text-slate-400 font-semibold block">
            {c.brand_name} · {c.workspace_name}
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Lifecycle Status',
      render: (c) => (
        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border tracking-wider ${getStatusBadge(c.status)}`}>
          {c.status}
        </span>
      ),
    },
    {
      key: 'budget',
      header: 'Budget',
      render: (c) => (
        <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-200">
          {c.currency || 'NGN'} {Number(c.budget || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'influencers_count',
      header: 'Creators',
      align: 'center',
      render: (c) => (
        <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-200">{c.influencers_count}</span>
      ),
    },
    {
      key: 'tracked_posts_count',
      header: 'Posts Tracked',
      align: 'center',
      render: (c) => (
        <div className="flex items-center justify-center gap-1.5 font-mono text-xs font-bold">
          <span>{c.tracked_posts_count}</span>
          {c.error_posts_count > 0 && (
            <span
              className="text-[10px] px-1 rounded bg-amber-500/20 text-amber-400 font-extrabold"
              title={`${c.error_posts_count} posts have consecutive fetch errors`}
            >
              ⚠️ {c.error_posts_count}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Operations Controls',
      align: 'right',
      render: (c) => (
        <div className="flex items-center justify-end gap-1.5">
          {c.status === 'ACTIVE' ? (
            <button
              onClick={() => handleForceStop(c)}
              className="px-2.5 py-1 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
              title="Pause campaign and suspend Celery post polling"
            >
              <Square size={11} /> Force Stop
            </button>
          ) : (
            <button
              onClick={() => handleForceRestart(c)}
              className="px-2.5 py-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
              title="Activate campaign and schedule immediate scraper poll"
            >
              <Play size={11} /> Restart
            </button>
          )}
          <button
            onClick={() => setCampaignToDelete(c)}
            className="p-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-xs font-bold flex items-center justify-center cursor-pointer transition-colors"
            title="Delete Campaign"
          >
            <Trash2 size={12} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5 border-slate-200 dark:border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
            <Layers className="text-amber-400" size={24} /> Campaign Operations & Tracking
          </h1>
          <p className="text-xs text-slate-700 dark:text-slate-400 font-semibold mt-1">
            Global campaign oversight, budget allocations, and scraper polling lifecycle control.
          </p>
        </div>

        <button
          onClick={() => refetch()}
          disabled={isLoading || isFetching}
          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
            isDark
              ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <RefreshCw size={13} className={(isLoading || isFetching) ? 'animate-spin text-amber-500' : ''} />
          <span>Refresh Campaigns</span>
        </button>
      </div>

      {(errorMsg || error) && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
          {errorMsg || (error instanceof Error ? error.message : 'Failed to load campaigns.')}
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
          {successMsg}
        </div>
      )}

      <DataTable
        columns={columns}
        data={campaigns}
        isLoading={isLoading}
        searchPlaceholder="Search campaign or brand..."
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        onPageChange={(p) => {
          setPage(p);
        }}
        filterComponent={
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className={`text-xs rounded-xl px-2.5 py-1.5 border font-bold ${
              isDark ? 'bg-white dark:bg-[#141722] border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-300' : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="PROPOSAL">Proposal</option>
            <option value="STOPPED">Stopped</option>
            <option value="COMPLETED">Completed</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        }
      />

      {/* Delete Campaign Confirmation Modal */}
      {campaignToDelete && (
        <Modal
          isOpen={!!campaignToDelete}
          onClose={() => setCampaignToDelete(null)}
          title="Delete Campaign"
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              Are you sure you want to permanently delete campaign{' '}
              <span className="font-bold text-slate-900 dark:text-white">&quot;{campaignToDelete.name}&quot;</span>?
              All tracked posts, metrics snapshots, and pipeline accounting logs will be permanently deleted.
            </p>
            <div className="flex items-center justify-end gap-3 pt-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setCampaignToDelete(null)}
                className="text-xs"
              >
                Cancel
              </Button>
              <button
                onClick={handleDeleteCampaignConfirm}
                disabled={deleteCampaignMutation.isPending}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors"
              >
                {deleteCampaignMutation.isPending ? <RefreshCw size={12} className="animate-spin" /> : <Trash2 size={12} />}
                <span>Confirm Delete</span>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
