'use client';

import React, { useState, useEffect } from 'react';
import {
  FileText,
  RefreshCw,
  Download,
  Trash2,
  RotateCcw,
  CheckCircle,
  XCircle,
  Clock,
} from 'lucide-react';
import { adminApi, BASE_API_URL } from '@/lib/adminApi';
import { useAdminAuthStore } from '@/stores/adminAuthStore';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { DataTable, Column } from '@/components/admin/DataTable';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

interface AdminReportItem {
  id: number;
  campaign_name: string;
  report_type: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  file_path: string;
  generated_by_email: string;
  generated_at: string;
}

export default function AdminReportsPage() {
  const { adminToken } = useAdminAuthStore();
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [reports, setReports] = useState<AdminReportItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadReports = async (targetPage = 1) => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const params: any = { page: targetPage };
      if (typeFilter) params.report_type = typeFilter;
      if (statusFilter) params.status = statusFilter;

      const data = await adminApi.get<any>('/reports/', { params });
      if (data && data.results) {
        setReports(data.results);
        setTotalPages(data.total_pages || 1);
        setTotalCount(data.count || 0);
        setPage(data.current_page || targetPage);
      } else {
        setReports(Array.isArray(data) ? data : []);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load report archive.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadReports(1);
  }, [typeFilter, statusFilter]);

  const handleRetry = async (report: AdminReportItem) => {
    try {
      await adminApi.post(`/reports/${report.id}/retry/`);
      setSuccessMsg(`PDF compilation task re-queued for report #${report.id}.`);
      loadReports();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to retry report compilation.');
    }
  };

  const [reportToDelete, setReportToDelete] = useState<AdminReportItem | null>(null);
  const [isDeletingReport, setIsDeletingReport] = useState(false);

  const handleDeleteReportConfirm = async () => {
    if (!reportToDelete) return;
    try {
      setIsDeletingReport(true);
      setErrorMsg('');
      await adminApi.delete(`/reports/${reportToDelete.id}/`);
      setSuccessMsg(`Report #${reportToDelete.id} deleted.`);
      setReportToDelete(null);
      loadReports(page);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete report.');
    } finally {
      setIsDeletingReport(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
      case 'FAILED':
        return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
      case 'PROCESSING':
        return 'bg-amber-500/15 text-amber-400 border-amber-500/30 animate-pulse';
      default:
        return 'bg-blue-500/15 text-blue-400 border-blue-500/30';
    }
  };

  const columns: Column<AdminReportItem>[] = [
    {
      key: 'id',
      header: 'Report ID',
      render: (r) => <span className="font-mono font-bold text-xs">#{r.id}</span>,
    },
    {
      key: 'campaign_name',
      header: 'Associated Campaign',
      render: (r) => (
        <div className="min-w-0">
          <span className="font-bold text-xs truncate block">{r.campaign_name || 'System Wide'}</span>
          <span className="text-[10px] text-slate-700 dark:text-slate-400 font-semibold block">Requested by: {r.generated_by_email || 'System'}</span>
        </div>
      ),
    },
    {
      key: 'report_type',
      header: 'Format & Type',
      render: (r) => (
        <span className="text-[10px] font-mono font-bold text-slate-900 dark:text-slate-200">
          {r.report_type.replace('_', ' ')}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Compile Status',
      render: (r) => (
        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border tracking-wider ${getStatusBadge(r.status)}`}>
          {r.status}
        </span>
      ),
    },
    {
      key: 'generated_at',
      header: 'Timestamp',
      render: (r) => (
        <span className="text-[10px] text-slate-700 dark:text-slate-400 font-mono font-medium">
          {new Date(r.generated_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          {r.status === 'COMPLETED' && (
            <button
              type="button"
              onClick={async () => {
                try {
                  const res = await fetch(`${BASE_API_URL}/reports/${r.id}/download/`, {
                    headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
                  });
                  if (!res.ok) throw new Error('Download failed');
                  const blob = await res.blob();
                  const blobUrl = window.URL.createObjectURL(blob);
                  const link = document.createElement('a');
                  link.href = blobUrl;
                  link.download = `report_${r.id}.pdf`;
                  document.body.appendChild(link);
                  link.click();
                  window.URL.revokeObjectURL(blobUrl);
                  document.body.removeChild(link);
                } catch (err) {
                  console.error('Admin report download failed:', err);
                }
              }}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-white/[0.08] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white text-xs font-bold transition-colors cursor-pointer"
              title="Download compiled document"
            >
              <Download size={13} />
            </button>
          )}
          {r.status === 'FAILED' && (
            <button
              onClick={() => handleRetry(r)}
              className="p-1.5 rounded-lg border border-amber-500/30 text-amber-400 hover:bg-amber-500/20 text-xs cursor-pointer"
              title="Retry PDF generation task"
            >
              <RotateCcw size={13} />
            </button>
          )}
          <button
            onClick={() => setReportToDelete(r)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 text-xs cursor-pointer transition-colors"
            title="Delete report entry"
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
            <FileText className="text-amber-500" size={24} /> Generated Reports Archive
          </h1>
          <p className="text-xs text-slate-700 dark:text-slate-400 font-semibold mt-1">
            Audit compiled client PDF reports, review compilation failures, and re-trigger PDF generator tasks.
          </p>
        </div>

        <button
          onClick={() => loadReports(page)}
          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
            isDark
              ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <RefreshCw size={13} className={isLoading ? 'animate-spin text-amber-500' : ''} />
          <span>Refresh Archive</span>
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
        data={reports}
        isLoading={isLoading}
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        onPageChange={(p) => {
          setPage(p);
          loadReports(p);
        }}
        filterComponent={
          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`text-xs rounded-xl px-2.5 py-1.5 border font-bold ${
                isDark ? 'bg-white dark:bg-[#141722] border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-300' : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              <option value="">All Statuses</option>
              <option value="COMPLETED">Completed</option>
              <option value="FAILED">Failed</option>
              <option value="PROCESSING">Processing</option>
            </select>
          </div>
        }
      />

      {/* Delete Report Confirmation Modal */}
      {reportToDelete && (
        <Modal
          isOpen={!!reportToDelete}
          onClose={() => setReportToDelete(null)}
          title="Delete Generated Report"
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              Are you sure you want to permanently delete report #{reportToDelete.id} (
              <span className="font-bold text-slate-900 dark:text-white">{reportToDelete.report_type.replace('_', ' ')}</span>
              ) for campaign <span className="font-bold text-slate-900 dark:text-white">{reportToDelete.campaign_name || 'System Wide'}</span>?
              The stored PDF asset and its database record will be purged.
            </p>
            <div className="flex items-center justify-end gap-3 pt-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setReportToDelete(null)}
                className="text-xs"
              >
                Cancel
              </Button>
              <button
                onClick={handleDeleteReportConfirm}
                disabled={isDeletingReport}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors"
              >
                {isDeletingReport ? <RefreshCw size={12} className="animate-spin" /> : <Trash2 size={12} />}
                <span>Confirm Delete</span>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
