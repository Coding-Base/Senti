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

export default function ReportsPage() {
  const { activeWorkspace, token } = useAuthStore();
  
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
        const maxAttempts = 30; // 30 seconds max
        const pollInterval = setInterval(async () => {
          attempts++;
          try {
            const statusRes = await api.get<{status: string}>(`/reports/${res.id}/status/`);
            if (statusRes.status === 'COMPLETED') {
              clearInterval(pollInterval);
              setCompilingCampaignId(null);
              window.open(`${BASE_URL}/reports/${res.id}/download/?token=${token || ''}`, '_blank');
              await loadData();
            } else if (statusRes.status === 'FAILED' || attempts >= maxAttempts) {
              clearInterval(pollInterval);
              setCompilingCampaignId(null);
              alert('PDF generation failed. Fallen back to HTML format report.');
              await loadData();
            }
          } catch (e) {
            clearInterval(pollInterval);
            setCompilingCampaignId(null);
            alert('Failed checking report compile status.');
          }
        }, 1000);
      }
    } catch (err) {
      console.error('Failed to compile PDF report:', err);
      setCompilingCampaignId(null);
      alert('PDF generation failed. Fallback HTML backup remains available in server logs.');
    }
  };


  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-brand-text">
          Reports & Export
        </h1>
        <p className="text-sm text-brand-muted mt-1">
          Export raw metrics to CSV or download client-ready PDF summaries.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* CSV Exporter tool */}
        <Card className="lg:col-span-1 space-y-4 h-fit">
          <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider text-brand-muted">
            Raw CSV Exporter
          </h3>
          
          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
                Select Target Campaign
              </label>
              <select
                value={csvCampaignId}
                onChange={(e) => setCsvCampaignId(e.target.value)}
                className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary"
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
              className="w-full py-2.5 text-sm font-bold inline-flex items-center gap-2"
            >
              <Table size={16} /> Export Raw metrics CSV
            </Button>
          </div>
        </Card>

        {/* PDF Reports list */}
        <Card className="lg:col-span-2 space-y-4">
          <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider text-brand-muted">
            Generated PDF Audits
          </h3>

          {isLoading ? (
            <div className="text-center py-6 text-brand-muted text-xs">Loading audits list...</div>
          ) : reports.length === 0 ? (
            <div className="text-center py-8 text-brand-muted text-xs">
              No PDF reports generated yet. You can trigger PDF compilations directly from your Campaign details page.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-brand-border text-xxs uppercase tracking-wider text-brand-muted font-bold">
                    <th className="pb-3">Report Type</th>
                    <th className="pb-3">File path</th>
                    <th className="pb-3">Generated At</th>
                    <th className="pb-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="text-xs divide-y divide-brand-border">
                  {reports.map((r) => (
                    <tr key={r.id} className="hover:bg-brand-card/50">
                      <td className="py-3 font-semibold text-brand-text flex items-center gap-2">
                        <FileText size={14} className="text-brand-primary" />
                        {r.report_type === 'CAMPAIGN_PERFORMANCE' ? 'Campaign Performance' : r.report_type}
                      </td>
                      <td className="py-3 text-brand-muted truncate max-w-[150px]">{r.file_path}</td>
                      <td className="py-3 text-brand-muted">
                        {new Date(r.generated_at).toLocaleDateString()}
                      </td>
                      <td className="py-3 text-right">
                        <a 
                          href={`${BASE_URL}/reports/${r.id}/download/?token=${token || ''}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-brand-primary hover:underline font-bold inline-flex items-center gap-1"
                        >
                          Download <Download size={12} />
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
      <Card className="space-y-4">
        <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider text-brand-muted">
          Manual Report Compiler
        </h3>
        <p className="text-xs text-brand-muted">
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
                className={`px-4 py-2.5 bg-brand-card hover:bg-brand-border border border-brand-border rounded-xl text-xs font-semibold text-brand-text inline-flex items-center gap-2 transition-all ${
                  isCompiling ? 'opacity-70 cursor-not-allowed' : ''
                }`}
              >
                <PlusCircle size={14} className={isCompiling ? 'animate-spin text-brand-primary' : 'text-brand-primary'} />
                {isCompiling ? `Compiling "${c.name}"...` : `Compile "${c.name}" Report`}
              </button>
            );
          })}
        </div>

      </Card>
    </div>
  );
}
