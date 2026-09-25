'use client';

import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Download, 
  Table, 
  AlertCircle,
  PlusCircle
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/stores/authStore';
import { api, BASE_URL } from '@/lib/api';
import { Campaign, GeneratedReport } from '@/lib/types';
import { useToastStore } from '@/stores/toastStore';

export default function ReportsPage() {
  const { activeWorkspace, token } = useAuthStore();
  const { addToast } = useToastStore();
  
  const [reports, setReports] = useState<GeneratedReport[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [csvCampaignId, setCsvCampaignId] = useState('');
  const [compilingCampaignId, setCompilingCampaignId] = useState<number | null>(null);

  // Load Reports and Campaigns
  const loadData = async () => {
    if (!activeWorkspace) return;
    try {
      setIsLoading(true);
      const reportsData = await api.get<GeneratedReport[]>('/reports/');
      setReports(reportsData);

      const campaignsRes = await api.get<any>('/campaigns/', {
        params: { workspace_id: activeWorkspace.id }
      });
      setCampaigns(Array.isArray(campaignsRes) ? campaignsRes : (campaignsRes.results || []));
    } catch (err) {
      console.error('Failed to load reports page data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeWorkspace]);

  // Export CSV Handler
  const handleExportCSV = () => {
    if (!csvCampaignId) return;
    window.open(`${BASE_URL}/reports/export-csv/${csvCampaignId}/?token=${token || ''}`, '_blank');
    setCsvCampaignId('');
  };

  // Compile PDF manually
  const handleCompilePDF = async (campaignId: number) => {
    try {
      setCompilingCampaignId(campaignId);
      const res = await api.post<{id: number}>('/reports/', { campaign_id: campaignId });
      if (res && res.id) {
        // Poll status until COMPLETED or FAILED
        let attempts = 0;
        const maxAttempts = 120; // 120 seconds max
        const pollInterval = setInterval(async () => {
          attempts++;
          try {
            const statusRes = await api.get<{status: string}>(`/reports/${res.id}/status/`);
            if (statusRes.status === 'COMPLETED') {
              clearInterval(pollInterval);
              setCompilingCampaignId(null);
              window.open(`${BASE_URL}/reports/${res.id}/download/?token=${token || ''}`, '_blank');
              addToast('PDF compilation succeeded! Downloading report...', 'success');
              await loadData();
            } else if (statusRes.status === 'FAILED' || attempts >= maxAttempts) {
              clearInterval(pollInterval);
              setCompilingCampaignId(null);
              addToast('PDF generation failed. Fallen back to HTML format report.', 'info');
              await loadData();
            }
          } catch (e) {
            clearInterval(pollInterval);
            setCompilingCampaignId(null);
            addToast('Failed checking report compile status.', 'error');
          }
        }, 1000);
      }
    } catch (err) {
      console.error('Failed to compile PDF report:', err);
      setCompilingCampaignId(null);
      addToast('PDF generation failed. Fallback HTML backup remains available in server logs.', 'error');
    }
  };


  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-brand-text mb-1">
          Reports & Export
        </h1>
        <p className="text-sm text-brand-muted">
          Export raw metrics to CSV or download client-ready PDF summaries.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* CSV Exporter tool */}
        <Card className="lg:col-span-1 space-y-5 h-fit bg-brand-card border border-brand-border p-6 rounded-2xl">
          <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider text-brand-muted">
            Raw CSV Exporter
          </h3>
          
          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-brand-muted uppercase block mb-1.5">
                Select Target Campaign
              </label>
              <select
                value={csvCampaignId}
                onChange={(e) => setCsvCampaignId(e.target.value)}
                className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-3 focus:outline-none focus:border-brand-primary appearance-none pr-8 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxNiIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IiM4RThBQTciIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cG9seWxpbmUgcG9pbnRzPSI2IDkgMTIgMTUgMTggOSI+PC9wb2x5bGluZT48L3N2Zz4=')] bg-no-repeat bg-[right_12px_center]"
              >
                <option value="">Choose campaign...</option>
                {campaigns.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <Button
              onClick={handleExportCSV}
              disabled={!csvCampaignId}
              className="w-full py-3 text-sm font-semibold inline-flex justify-center items-center gap-2 bg-brand-primary hover:bg-[#7c3aed] text-white border-0"
            >
              <Table size={16} /> Export Raw metrics CSV
            </Button>
          </div>
        </Card>

        {/* PDF Reports list */}
        <Card className="lg:col-span-2 space-y-4 p-0 overflow-hidden bg-brand-card border border-brand-border rounded-2xl">
          <div className="p-5 border-b border-brand-border">
            <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider text-brand-muted">
              Generated PDF Audits
            </h3>
          </div>

          {isLoading ? (
            <div className="text-center py-6 text-brand-muted text-sm">Loading audits list...</div>
          ) : reports.length === 0 ? (
            <div className="text-center py-8 px-4 text-brand-muted text-sm">
              No PDF reports generated yet. You can trigger PDF compilations directly from your Campaign details page.
            </div>
          ) : (
            <div className="overflow-x-auto pb-2">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-brand-border text-brand-muted uppercase tracking-wider text-[10px] font-bold bg-brand-bg/50">
                    <th className="py-4 px-6 font-medium">Report Type</th>
                    <th className="py-4 px-4 font-medium">File path</th>
                    <th className="py-4 px-4 font-medium">Generated At</th>
                    <th className="py-4 px-6 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="text-sm divide-y divide-brand-border">
                  {reports.map((r) => (
                    <tr key={r.id} className="hover:bg-brand-bg/60 transition-colors">
                      <td className="py-4 px-6 font-semibold text-brand-text flex items-center gap-2 whitespace-nowrap">
                        <FileText size={16} className="text-brand-primary" />
                        {r.report_type === 'CAMPAIGN_PERFORMANCE' ? 'Campaign Performance' : r.report_type}
                      </td>
                      <td className="py-4 px-4 text-brand-muted truncate max-w-[200px]">{r.file_path}</td>
                      <td className="py-4 px-4 text-brand-muted whitespace-nowrap">
                        {new Date(r.generated_at).toLocaleDateString()}
                      </td>
                      <td className="py-4 px-6 text-right whitespace-nowrap">
                        <a 
                          href={`${BASE_URL}/reports/${r.id}/download/?token=${token || ''}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-brand-primary hover:text-brand-text transition-colors font-semibold inline-flex items-center gap-1.5"
                        >
                          Download <Download size={14} />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* Manual Compile Panel */}
      <Card className="space-y-4 bg-brand-card border border-brand-border rounded-2xl p-6">
        <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider text-brand-muted">
          Manual Report Compiler
        </h3>
        <p className="text-sm text-brand-muted">
          Compile active campaign statistics immediately. This gathers views, calculates average sentiment shifts, and prints a structured audit document.
        </p>
        <div className="flex flex-wrap gap-4 pt-2">
          {campaigns.filter(c => c.status === 'ACTIVE' || c.status === 'COMPLETED').map(c => {
            const isCompiling = compilingCampaignId === c.id;
            return (
              <button
                key={c.id}
                disabled={compilingCampaignId !== null}
                onClick={() => handleCompilePDF(c.id)}
                className={`px-4 py-2.5 bg-brand-bg hover:bg-brand-border border border-brand-border rounded-xl text-sm font-medium text-brand-text inline-flex items-center gap-2 transition-all ${
                  isCompiling ? 'opacity-70 cursor-not-allowed' : ''
                }`}
              >
                <PlusCircle size={16} className={isCompiling ? 'animate-spin text-brand-primary' : 'text-brand-primary'} />
                {isCompiling ? `Compiling "${c.name}"...` : `Compile "${c.name}" Report`}
              </button>
            );
          })}
        </div>

      </Card>
    </div>
  );
}
