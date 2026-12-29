'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Download, FileText, FileSpreadsheet, Loader2 } from 'lucide-react';
import { EmptyState, Panel, PanelHeader, Select, buttonClass, cx } from '@/components/ui/kit';
import { useAuthStore } from '@/stores/authStore';
import { BASE_URL } from '@/lib/api';
import { Campaign, GeneratedReport } from '@/lib/types';
import { useToastStore } from '@/stores/toastStore';
import { useReports, fetchReportStatus } from '@/hooks/queries/useReports';
import { useCampaigns } from '@/hooks/queries/useCampaigns';
import { useCompileReport } from '@/hooks/mutations/useReportMutations';
import { useWalkthroughStore } from '@/stores/walkthroughStore';
import { buildDemoCampaign, DEMO_CAMPAIGN_ID, DEMO_REPORTS } from '@/lib/walkthrough/demoData';
import {
  downloadSampleCsv,
  downloadSampleExecutivePdf,
  downloadSampleProposalPdf,
} from '@/lib/walkthrough/sampleDeliverables';

export default function ReportsPage() {
  const { activeWorkspace, token } = useAuthStore();
  const { addToast } = useToastStore();
  const isWalkthroughActive = useWalkthroughStore((s) => s.isActive);
  const [csvCampaignId, setCsvCampaignId] = useState('');
  const [compilingCampaignId, setCompilingCampaignId] = useState<number | null>(null);

  useEffect(() => {
    if (isWalkthroughActive && !csvCampaignId) {
      setCsvCampaignId(String(DEMO_CAMPAIGN_ID));
    }
  }, [isWalkthroughActive, csvCampaignId]);

  // Queries & Mutations
  const {
    data: reportsData,
    isPending: isReportsLoading,
    refetch: refetchReports,
  } = useReports(activeWorkspace?.id);
  const reports = useMemo(() => {
    const base = reportsData || [];
    return isWalkthroughActive ? [...DEMO_REPORTS, ...base] : base;
  }, [reportsData, isWalkthroughActive]);

  const {
    data: campaignsData,
    isPending: isCampaignsLoading,
  } = useCampaigns({ workspaceId: activeWorkspace?.id, page_size: 100 });
  const campaigns = useMemo(() => {
    const base = !campaignsData
      ? []
      : Array.isArray(campaignsData)
      ? campaignsData
      : campaignsData.results || [];
    if (isWalkthroughActive && !base.some((c) => c.id === DEMO_CAMPAIGN_ID)) {
      const demoCamp = buildDemoCampaign({
        status: 'ACTIVE',
        hasAddedPost: true,
        hasProposalAudit: true,
        hasExecAudit: true,
      });
      return [demoCamp, ...base];
    }
    return base;
  }, [campaignsData, isWalkthroughActive]);

  const compileReportMutation = useCompileReport();
  const isLoading = (isReportsLoading || isCampaignsLoading) && reports.length === 0 && campaigns.length === 0;

  // Track intervals for unmount cleanup
  const activeIntervalsRef = useRef<NodeJS.Timeout[]>([]);
  useEffect(() => {
    return () => {
      activeIntervalsRef.current.forEach(clearInterval);
    };
  }, []);

  const downloadAuthenticatedFile = async (url: string, filename: string) => {
    if (url.includes('/reports/999501/')) {
      downloadSampleProposalPdf();
      addToast('Sample Proposal PDF downloaded!', 'success');
      return;
    }
    if (url.includes('/reports/999502/')) {
      downloadSampleExecutivePdf();
      addToast('Sample Executive PDF downloaded!', 'success');
      return;
    }
    const currentToken = token || (typeof window !== 'undefined' ? localStorage.getItem('access_token') : null);
    try {
      const res = await fetch(url, {
        headers: currentToken ? { Authorization: `Bearer ${currentToken}` } : {},
      });
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      window.URL.revokeObjectURL(blobUrl);
      document.body.removeChild(link);
    } catch (err) {
      console.error('Download failed:', err);
      addToast('Failed to download file. Please try again.', 'error');
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    if (!csvCampaignId) return;
    if (Number(csvCampaignId) === DEMO_CAMPAIGN_ID) {
      downloadSampleCsv();
      addToast('Sample Campaign CSV exported!', 'success');
      return;
    }
    downloadAuthenticatedFile(`${BASE_URL}/reports/export-csv/${csvCampaignId}/`, `campaign_${csvCampaignId}_export.csv`);
    setCsvCampaignId('');
  };

  // Compile PDF, then poll until it is ready
  const handleCompilePDF = async (campaignId: number) => {
    if (campaignId === DEMO_CAMPAIGN_ID) {
      downloadSampleExecutivePdf();
      addToast('Sample Executive PDF compiled and downloaded!', 'success');
      return;
    }
    if (compilingCampaignId !== null) return;
    try {
      setCompilingCampaignId(campaignId);
      const res = await compileReportMutation.mutateAsync({ campaign_id: campaignId });
      if (res && res.id) {
        let attempts = 0;
        let isPolling = false;
        let isHandled = false;
        const maxAttempts = 120; // 120 seconds max
        const pollInterval = setInterval(async () => {
          if (isHandled || isPolling) return;
          isPolling = true;
          attempts++;
          try {
            const statusRes = await fetchReportStatus(res.id);
            if (isHandled) return;
            if (statusRes.status === 'COMPLETED' || statusRes.status === 'READY') {
              isHandled = true;
              clearInterval(pollInterval);
              activeIntervalsRef.current = activeIntervalsRef.current.filter((i) => i !== pollInterval);
              setCompilingCampaignId(null);
              downloadAuthenticatedFile(`${BASE_URL}/reports/${res.id}/download/`, `report_${res.id}.pdf`);
              addToast('PDF compilation succeeded! Downloading report...', 'success');
              refetchReports();
            } else if (statusRes.status === 'FAILED' || attempts >= maxAttempts) {
              isHandled = true;
              clearInterval(pollInterval);
              activeIntervalsRef.current = activeIntervalsRef.current.filter((i) => i !== pollInterval);
              setCompilingCampaignId(null);
              addToast('PDF generation failed. Fallen back to HTML format report.', 'info');
              refetchReports();
            }
          } catch (e) {
            // Allow transient network retry
            if (attempts >= maxAttempts) {
              isHandled = true;
              clearInterval(pollInterval);
              activeIntervalsRef.current = activeIntervalsRef.current.filter((i) => i !== pollInterval);
              setCompilingCampaignId(null);
              addToast('Failed checking report compile status.', 'error');
            }
          } finally {
            isPolling = false;
          }
        }, 1000);
        activeIntervalsRef.current.push(pollInterval);
      }
    } catch (err) {
      console.error('Failed to compile PDF report:', err);
      setCompilingCampaignId(null);
      addToast('PDF generation failed. Fallback HTML backup remains available in server logs.', 'error');
    }
  };

  const compilable = campaigns.filter((c) => c.status === 'ACTIVE' || c.status === 'COMPLETED');

  return (
    <div className="mx-auto max-w-[1240px] space-y-6 pb-16">
      <header>
        <h1 className="text-[28px] font-medium leading-[34px] tracking-[-0.02em]">Reports and export</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">Export raw metrics to CSV or download client-ready PDF summaries.</p>
      </header>

      <div data-tour="reports-export-panel" className="grid gap-3.5 lg:grid-cols-3">
        {/* CSV export */}
        <Panel className="h-fit lg:col-span-1">
          <PanelHeader title="Raw CSV export" subtitle="All metrics for one campaign" />
          <div className="space-y-3">
            <Select
              className="w-full [&>button]:w-full [&>button]:justify-between"
              value={csvCampaignId}
              onChange={setCsvCampaignId}
              options={[{ value: '', label: 'Choose a campaign' }, ...campaigns.map((c) => ({ value: String(c.id), label: c.name }))]}
            />
            <button type="button" onClick={handleExportCSV} disabled={!csvCampaignId} className={cx(buttonClass({ variant: 'primary' }), 'w-full')}>
              <FileSpreadsheet size={16} /> Export CSV
            </button>
          </div>
        </Panel>

        {/* Generated reports */}
        <Panel className="p-0 lg:col-span-2">
          <div className="p-5 pb-0"><PanelHeader title="Generated PDF audits" /></div>
          {isLoading ? (
            <p className="px-5 pb-6 text-sm text-[var(--muted)]">Loading reports…</p>
          ) : reports.length === 0 ? (
            <div className="p-5 pt-0">
              <EmptyState title="No PDF reports yet" text="Generate one below, or from a campaign's detail page." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="text-[13px] text-[var(--muted)]">
                    <th className="px-6 py-3 font-normal">Report</th>
                    <th className="px-4 py-3 font-normal">File path</th>
                    <th className="px-4 py-3 font-normal">Generated</th>
                    <th className="px-6 py-3 text-right font-normal"><span className="sr-only">Action</span></th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map((r) => (
                    <tr key={r.id} className="border-t border-[var(--line)] transition-colors hover:bg-[var(--surface-hover)]">
                      <td className="whitespace-nowrap px-6 py-3.5 font-medium">
                        <span className="flex items-center gap-2">
                          <FileText size={16} className="text-[var(--accent-text)]" />
                          {r.report_type === 'CAMPAIGN_PERFORMANCE'
                            ? 'Campaign performance (PDF)'
                            : r.report_type === 'CAMPAIGN_SLIDES_PPTX'
                            ? 'Campaign slides (.pptx)'
                            : r.report_type}
                        </span>
                      </td>
                      <td className="max-w-[200px] truncate px-4 py-3.5 text-[var(--muted)]">
                        {r.file_path ? r.file_path.split('/').pop() : 'Processing...'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[var(--muted)]">{new Date(r.generated_at).toLocaleDateString()}</td>
                      <td className="whitespace-nowrap px-6 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={Boolean((r as any).status && (r as any).status !== 'COMPLETED')}
                          onClick={() =>
                            downloadAuthenticatedFile(
                              `${BASE_URL}/reports/${r.id}/download/`,
                              r.report_type === 'CAMPAIGN_SLIDES_PPTX'
                                ? `campaign_slides_${r.id}.pptx`
                                : `report_${r.id}.pdf`
                            )
                          }
                          className={buttonClass({ size: 'sm' })}
                        >
                          Download <Download size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      {/* Manual compiler */}
      <Panel>
        <PanelHeader title="Compile a report now" subtitle="Gathers views and sentiment shifts and prints a structured audit PDF." />
        {compilable.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Live or completed campaigns will appear here.</p>
        ) : (
          <div className="flex flex-wrap gap-2.5">
            {compilable.map((c) => {
              const isCompiling = compilingCampaignId === c.id;
              return (
                <button key={c.id} type="button" disabled={compilingCampaignId !== null} onClick={() => handleCompilePDF(c.id)} className={buttonClass()}>
                  {isCompiling ? <Loader2 size={16} className="animate-spin text-[var(--accent)]" /> : <FileText size={16} className="text-[var(--muted)]" />}
                  {isCompiling ? `Compiling “${c.name}”…` : c.name}
                </button>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}
