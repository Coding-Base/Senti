'use client';

import React, { useState, useEffect } from 'react';
import {
  Cpu,
  RefreshCw,
  RotateCcw,
  CheckCircle,
  XCircle,
  Clock,
  DollarSign,
} from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { DataTable, Column } from '@/components/admin/DataTable';

interface FetchJobItem {
  id: number;
  entity_type: string;
  entity_id: number;
  provider: 'SOCIAVAULT' | 'APIFY' | 'SOCIALDATA';
  status: 'PENDING' | 'RUNNING' | 'DONE' | 'FAIL';
  cost_credits: string | number;
  error_message?: string;
  created_at: string;
  completed_at?: string;
}

export default function AdminScraperJobsPage() {
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [jobs, setJobs] = useState<FetchJobItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [providerFilter, setProviderFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadJobs = async (targetPage = page) => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const params: any = {
        page: targetPage,
        page_size: 25,
      };
      if (search) params.search = search;
      if (providerFilter && providerFilter !== 'ALL') params.provider = providerFilter;
      if (statusFilter && statusFilter !== 'ALL') params.status = statusFilter;

      const res = await adminApi.get<{ count: number; total_pages: number; results: FetchJobItem[] }>(
        '/system/scraper-jobs/',
        { params }
      );
      setJobs(res.results || []);
      setTotalCount(res.count || 0);
      setTotalPages(res.total_pages || 1);
      setPage(targetPage);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to fetch scraper jobs.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadJobs(1);
  }, [providerFilter, statusFilter]);

  const handleRetryJob = async (job: FetchJobItem) => {
    try {
      await adminApi.post(`/system/retry-job/${job.id}/`);
      setSuccessMsg(`FetchJob #${job.id} re-enqueued for asynchronous execution.`);
      loadJobs(page);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to retry job.');
    }
  };

  const columns: Column<FetchJobItem>[] = [
    {
      key: 'id',
      header: 'Job ID',
      render: (j) => <span className="font-mono font-bold text-xs">#{j.id}</span>,
    },
    {
      key: 'target',
      header: 'Target Entity',
      render: (j) => (
        <span className="font-bold text-xs">
          {j.entity_type} <span className="font-mono text-slate-500">#{j.entity_id}</span>
        </span>
      ),
    },
    {
      key: 'provider',
      header: 'API Provider',
      render: (j) => (
        <span
          className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border font-mono ${
            j.provider === 'SOCIAVAULT'
              ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
              : j.provider === 'APIFY'
              ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
              : 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30'
          }`}
        >
          {j.provider}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Scrape Status',
      render: (j: any) => (
        <div className="max-w-md">
          <span
            className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border tracking-wider ${
              j.status === 'DONE'
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                : j.status === 'FAIL'
                ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                : 'bg-amber-500/15 text-amber-400 border-amber-500/30 animate-pulse'
            }`}
          >
            {j.status}
          </span>
          {j.diagnostic && j.status === 'FAIL' ? (
            <div className="mt-1">
              <span className="text-[10px] text-amber-400 font-bold block">
                [{j.diagnostic.badge}] {j.diagnostic.summary}
              </span>
              {j.diagnostic.remediation && (
                <span className="text-[9px] text-emerald-400/90 font-mono block mt-0.5">
                  Remedy: {j.diagnostic.remediation}
                </span>
              )}
            </div>
          ) : j.error_message ? (
            <p className="text-[10px] text-amber-400 font-mono truncate max-w-xs mt-1" title={j.error_message}>
              {j.error_message}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'cost_credits',
      header: 'Cost Credits',
      align: 'right',
      render: (j) => (
        <span className="font-mono text-xs font-bold text-slate-300">
          ${Number(j.cost_credits || 0).toFixed(4)}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: 'Executed At',
      render: (j) => (
        <span className="text-[10px] text-slate-500 font-mono">
          {new Date(j.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (j) => (
        <div className="flex items-center justify-end">
          {j.status === 'FAIL' && (
            <button
              onClick={() => handleRetryJob(j)}
              className="px-2 py-1 rounded-lg border border-amber-500/30 text-amber-400 hover:bg-amber-500/20 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
              title="Re-enqueue Celery scraper task"
            >
              <RotateCcw size={11} /> Retry
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5 border-slate-200 dark:border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
            <Cpu className="text-amber-500" size={24} /> Scraper Tasks Telemetry & Audit
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Audit log of all Apify and SocialData API scraper executions, credit consumption, and failure diagnostics.
          </p>
        </div>

        <button
          onClick={() => loadJobs(page)}
          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
            isDark
              ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <RefreshCw size={13} className={isLoading ? 'animate-spin text-amber-500' : ''} />
          <span>Refresh Jobs</span>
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
        data={jobs}
        isLoading={isLoading}
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        onPageChange={(p) => loadJobs(p)}
        searchPlaceholder="Search error message or entity..."
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          loadJobs(1);
        }}
        filterComponent={
          <div className="flex items-center gap-2">
            <select
              value={providerFilter}
              onChange={(e) => setProviderFilter(e.target.value)}
              className={`text-xs rounded-xl px-2.5 py-1.5 border font-bold ${
                isDark ? 'bg-white dark:bg-[#141722] border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-300' : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              <option value="ALL">All Providers</option>
              <option value="SOCIAVAULT">SociaVault</option>
              <option value="APIFY">Apify (Legacy)</option>
              <option value="SOCIALDATA">SocialData (Legacy)</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`text-xs rounded-xl px-2.5 py-1.5 border font-bold ${
                isDark ? 'bg-white dark:bg-[#141722] border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-300' : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              <option value="ALL">All Statuses</option>
              <option value="DONE">Done (Success)</option>
              <option value="FAIL">Failed</option>
              <option value="RUNNING">Running</option>
            </select>
          </div>
        }
      />
    </div>
  );
}
