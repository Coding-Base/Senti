'use client';

import React, { useState, useEffect } from 'react';
import {
  Building,
  RefreshCw,
  Layers,
  Sparkles,
  Users,
  Cpu,
  Trash2,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { adminApi } from '@/lib/adminApi';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { DataTable, Column } from '@/components/admin/DataTable';

interface AdminWorkspaceItem {
  id: number;
  name: string;
  type: 'AGENCY' | 'BRAND';
  owner_email: string;
  use_llm_sentiment_analysis: boolean;
  campaigns_count: number;
  influencers_count: number;
  brands_count: number;
  members_count: number;
  created_at: string;
}

export default function AdminWorkspacesPage() {
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [workspaces, setWorkspaces] = useState<AdminWorkspaceItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [workspaceToDelete, setWorkspaceToDelete] = useState<AdminWorkspaceItem | null>(null);
  const [isDeletingWs, setIsDeletingWs] = useState(false);

  const handleDeleteWorkspaceConfirm = async () => {
    if (!workspaceToDelete) return;
    try {
      setIsDeletingWs(true);
      setErrorMsg('');
      await adminApi.delete(`/workspaces/${workspaceToDelete.id}/`);
      setSuccessMsg(`Workspace "${workspaceToDelete.name}" permanently deleted.`);
      setWorkspaceToDelete(null);
      loadWorkspaces(page);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete workspace.');
    } finally {
      setIsDeletingWs(false);
    }
  };

  const loadWorkspaces = async (targetPage = 1) => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const params: any = { page: targetPage };
      if (search) params.search = search;
      if (typeFilter) params.type = typeFilter;

      const data = await adminApi.get<any>('/workspaces/', { params });
      if (data && data.results) {
        setWorkspaces(data.results);
        setTotalPages(data.total_pages || 1);
        setTotalCount(data.count || 0);
        setPage(data.current_page || targetPage);
      } else {
        setWorkspaces(Array.isArray(data) ? data : []);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load workspaces.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadWorkspaces(1);
  }, [typeFilter]);

  const columns: Column<AdminWorkspaceItem>[] = [
    {
      key: 'name',
      header: 'Workspace Organization',
      render: (ws) => (
        <div className="min-w-0">
          <span className="font-bold text-xs truncate block">{ws.name}</span>
          <span className="text-[10px] text-slate-700 dark:text-slate-400 font-semibold block">Owner: {ws.owner_email}</span>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Tenant Type',
      render: (ws) => (
        <span
          className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${
            ws.type === 'AGENCY'
              ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
              : 'bg-blue-500/15 text-blue-400 border-blue-500/30'
          }`}
        >
          {ws.type}
        </span>
      ),
    },
    {
      key: 'campaigns_count',
      header: 'Campaigns',
      align: 'center',
      render: (ws) => (
        <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-200">{ws.campaigns_count}</span>
      ),
    },
    {
      key: 'influencers_count',
      header: 'Creators',
      align: 'center',
      render: (ws) => (
        <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-200">{ws.influencers_count}</span>
      ),
    },
    {
      key: 'brands_count',
      header: 'Brands',
      align: 'center',
      render: (ws) => (
        <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-200">{ws.brands_count}</span>
      ),
    },
    {
      key: 'use_llm_sentiment_analysis',
      header: 'LLM Sentiment',
      render: (ws) => (
        <span
          className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded ${
            ws.use_llm_sentiment_analysis
              ? 'bg-zinc-100 text-zinc-900 border border-zinc-200 dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700'
              : 'bg-slate-500/15 text-slate-400'
          }`}
        >
          {ws.use_llm_sentiment_analysis ? 'DeepSeek Enabled' : 'Lexicon / VADER'}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: 'Onboarded',
      render: (ws) => (
        <span className="text-[10px] text-slate-700 dark:text-slate-400 font-mono font-medium">
          {new Date(ws.created_at).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (ws) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => setWorkspaceToDelete(ws)}
            className="p-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-xs font-bold flex items-center justify-center cursor-pointer transition-colors"
            title="Delete Workspace"
          >
            <Trash2 size={13} />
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
            <Building className="text-amber-500" size={24} /> Client Workspaces & Organizations
          </h1>
          <p className="text-xs text-slate-700 dark:text-slate-400 font-semibold mt-1">
            Global directory of agencies, enterprise brand clients, and tenant configurations.
          </p>
        </div>

        <button
          onClick={() => loadWorkspaces(page)}
          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
            isDark
              ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <RefreshCw size={13} className={isLoading ? 'animate-spin text-amber-500' : ''} />
          <span>Refresh List</span>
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
        data={workspaces}
        isLoading={isLoading}
        searchPlaceholder="Search organization name..."
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          loadWorkspaces(1);
        }}
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        onPageChange={(p) => {
          setPage(p);
          loadWorkspaces(p);
        }}
        filterComponent={
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className={`text-xs rounded-xl px-2.5 py-1.5 border font-bold ${
              isDark ? 'bg-white dark:bg-[#141722] border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-300' : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            <option value="">All Tenant Types</option>
            <option value="AGENCY">Agency</option>
            <option value="BRAND">Brand</option>
          </select>
        }
      />

      {/* Delete Workspace Confirmation Modal */}
      {workspaceToDelete && (
        <Modal
          isOpen={!!workspaceToDelete}
          onClose={() => setWorkspaceToDelete(null)}
          title="Delete Workspace Organization"
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              Are you sure you want to permanently delete workspace organization{' '}
              <span className="font-bold text-slate-900 dark:text-white">&quot;{workspaceToDelete.name}&quot;</span>?
              This will remove all associated campaigns, tracked posts, and tenant configuration.
            </p>
            <div className="flex items-center justify-end gap-3 pt-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setWorkspaceToDelete(null)}
                className="text-xs"
              >
                Cancel
              </Button>
              <button
                onClick={handleDeleteWorkspaceConfirm}
                disabled={isDeletingWs}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors"
              >
                {isDeletingWs ? <RefreshCw size={12} className="animate-spin" /> : <Trash2 size={12} />}
                <span>Confirm Delete</span>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
