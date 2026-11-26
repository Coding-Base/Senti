'use client';

import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  Search,
  Filter,
} from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { DataTable, Column } from '@/components/admin/DataTable';
import { AdminAuditLog } from '@/lib/types';

export default function AdminAuditLogsPage() {
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const loadLogs = async (targetPage = page) => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const params: any = {
        page: targetPage,
        page_size: 25,
      };
      if (search) params.search = search;
      if (actionFilter && actionFilter !== 'ALL') params.action = actionFilter;

      const res = await adminApi.get<{ count: number; total_pages: number; results: AdminAuditLog[] }>(
        '/audit-logs/',
        { params }
      );
      setLogs(res.results || []);
      setTotalCount(res.count || 0);
      setTotalPages(res.total_pages || 1);
      setPage(targetPage);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load audit logs.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadLogs(1);
  }, [actionFilter]);

  const getActionBadge = (action: string) => {
    switch (action) {
      case 'CREATE':
        return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 font-bold';
      case 'UPDATE':
        return 'bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30 font-bold';
      case 'DELETE':
        return 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30 font-bold';
      case 'RETRY':
        return 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 font-bold';
      case 'CONFIG_CHANGE':
        return 'bg-purple-500/15 text-purple-700 dark:text-purple-400 border border-purple-500/30 font-bold';
      default:
        return 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700 font-bold';
    }
  };

  const columns: Column<AdminAuditLog>[] = [
    {
      key: 'action',
      header: 'Action',
      render: (l) => (
        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border tracking-wider font-mono ${getActionBadge(l.action)}`}>
          {l.action}
        </span>
      ),
    },
    {
      key: 'description',
      header: 'Operation Description',
      render: (l) => (
        <div className="min-w-0">
          <span className="font-bold text-xs truncate block">{l.description}</span>
          <span className="text-[10px] text-slate-700 dark:text-slate-400 font-mono font-semibold block">
            Target: {l.entity_type} {l.entity_id ? `#${l.entity_id}` : ''}
          </span>
        </div>
      ),
    },
    {
      key: 'admin_email',
      header: 'Initiated By',
      render: (l) => (
        <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-200 block truncate">
          {l.admin_email || 'System Action'}
        </span>
      ),
    },
    {
      key: 'ip_address',
      header: 'Origin IP',
      render: (l) => (
        <span className="font-mono text-[10px] text-slate-700 dark:text-slate-400 font-semibold">
          {l.ip_address || 'Internal/Docker'}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: 'Timestamp',
      render: (l) => (
        <span className="text-[10px] text-slate-700 dark:text-slate-400 font-mono font-medium">
          {new Date(l.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5 border-slate-200 dark:border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
            <ShieldCheck className="text-amber-400" size={24} /> Administrative Audit Trail
          </h1>
          <p className="text-xs text-slate-700 dark:text-slate-400 font-semibold mt-1">
            Immutable security and compliance log of all mutations, overrides, task retries, and configuration changes.
          </p>
        </div>

        <button
          onClick={() => loadLogs(page)}
          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
            isDark
              ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <RefreshCw size={13} className={isLoading ? 'animate-spin text-amber-500' : ''} />
          <span>Refresh Trail</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      <DataTable
        columns={columns}
        data={logs}
        isLoading={isLoading}
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        onPageChange={(p) => loadLogs(p)}
        searchPlaceholder="Search description or admin email..."
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          loadLogs(1);
        }}
        filterComponent={
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className={`text-xs rounded-xl px-2.5 py-1.5 border font-bold ${
              isDark ? 'bg-white dark:bg-[#141722] border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-300' : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            <option value="ALL">All Actions</option>
            <option value="CREATE">Create</option>
            <option value="UPDATE">Update</option>
            <option value="DELETE">Delete</option>
            <option value="RETRY">Task Retry</option>
            <option value="CONFIG_CHANGE">Config Change</option>
            <option value="LOGIN">Admin Login</option>
          </select>
        }
      />
    </div>
  );
}
