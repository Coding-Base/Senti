'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  DollarSign,
  ArrowLeft,
  Clock,
  Layers,
  Sparkles,
  FileText,
  Activity,
  CheckCircle2,
  AlertCircle,
  Database,
  Cpu,
} from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { Button } from '@/components/ui/Button';

export default function CampaignPipelineCostPage() {
  const params = useParams();
  const router = useRouter();
  const campaignId = params.id;

  const [costData, setCostData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchCosts = async () => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const data = await adminApi.get<any>(`/campaigns/${campaignId}/pipeline-costs/`);
      setCostData(data);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load campaign pipeline costs.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (campaignId) {
      fetchCosts();
    }
  }, [campaignId]);

  if (isLoading) {
    return (
      <div className="p-8 text-center text-slate-400 font-sans">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-purple-500 mb-3" />
        <p className="text-xs">Auditing campaign pipeline financials...</p>
      </div>
    );
  }

  if (errorMsg || !costData) {
    return (
      <div className="p-8 space-y-4 max-w-4xl mx-auto font-sans">
        <Link
          href="/admin/campaigns"
          className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft size={14} /> Back to Campaigns
        </Link>
        <div className="p-4 bg-amber-500/10 border border-amber-500/30 text-amber-300 rounded-xl text-xs font-semibold">
          {errorMsg || 'Campaign financial data unavailable.'}
        </div>
      </div>
    );
  }

  const {
    campaign_name,
    workspace_name,
    total_cost_usd,
    total_credits_used,
    stage_breakdown,
    provider_breakdown,
    recent_logs,
  } = costData;

  const proposalStage = stage_breakdown?.proposal || { total_usd: 0, categories: {} };
  const monitoringStage = stage_breakdown?.monitoring || { total_usd: 0, categories: {} };
  const reportStage = stage_breakdown?.executive_report || { total_usd: 0, categories: {} };

  return (
    <div className="space-y-8 font-sans p-6 max-w-6xl mx-auto text-slate-900 dark:text-slate-100">
      {/* Navigation & Header */}
      <div className="space-y-3 border-b border-slate-200 dark:border-white/[0.08] pb-6">
        <Link
          href="/admin/campaigns"
          className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-purple-500 transition"
        >
          <ArrowLeft size={14} /> Back to Campaigns Directory
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <span className="p-2 rounded-xl bg-zinc-100 text-zinc-900 border border-zinc-200 dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700">
                <DollarSign size={20} />
              </span>
              <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                {campaign_name}
              </h1>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Pipeline Financial Audit — Workspace:{' '}
              <span className="text-slate-800 dark:text-slate-200 font-semibold">{workspace_name}</span>
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block">
                Total Pipeline Spend
              </span>
              <span className="text-2xl font-black text-emerald-400 font-mono">
                ${total_cost_usd.toFixed(4)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Stage Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Stage 1: Proposal */}
        <div className="bg-white dark:bg-[#0D0F16] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xxs font-extrabold uppercase tracking-wider text-zinc-900 bg-zinc-100 border border-zinc-200 dark:text-zinc-100 dark:bg-zinc-800 dark:border-zinc-700 px-2 py-0.5 rounded">
              Stage 1
            </span>
            <Sparkles size={16} className="text-zinc-600 dark:text-zinc-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Proposal Creation</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Creator scoping, SociaVault profile scraping & DeepSeek proposal generation.
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 dark:border-white/[0.06] flex items-baseline justify-between">
            <span className="text-xs text-slate-500 font-medium">Stage Spend:</span>
            <span className="text-lg font-bold text-slate-900 dark:text-white font-mono">
              ${proposalStage.total_usd.toFixed(4)}
            </span>
          </div>
        </div>

        {/* Stage 2: Monitoring */}
        <div className="bg-white dark:bg-[#0D0F16] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xxs font-extrabold uppercase tracking-wider text-blue-400 bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 rounded">
              Stage 2
            </span>
            <Activity size={16} className="text-blue-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Active Monitoring</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              SociaVault post metrics polling, comments ingestion & sentiment classification.
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 dark:border-white/[0.06] flex items-baseline justify-between">
            <span className="text-xs text-slate-500 font-medium">Stage Spend:</span>
            <span className="text-lg font-bold text-slate-900 dark:text-white font-mono">
              ${monitoringStage.total_usd.toFixed(4)}
            </span>
          </div>
        </div>

        {/* Stage 3: Executive Report */}
        <div className="bg-white dark:bg-[#0D0F16] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xxs font-extrabold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
              Stage 3
            </span>
            <FileText size={16} className="text-emerald-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Executive Report</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              DeepSeek executive audit insights, ROI metrics & worker PDF generation.
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 dark:border-white/[0.06] flex items-baseline justify-between">
            <span className="text-xs text-slate-500 font-medium">Stage Spend:</span>
            <span className="text-lg font-bold text-slate-900 dark:text-white font-mono">
              ${reportStage.total_usd.toFixed(4)}
            </span>
          </div>
        </div>
      </div>

      {/* Provider Breakdown */}
      <div className="bg-white dark:bg-[#0D0F16] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-6 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Cpu size={16} className="text-amber-500 dark:text-amber-400" />
          Spend Breakdown by Service Provider
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          {Object.entries(provider_breakdown || {}).map(([provider, pData]: [string, any]) => (
            <div key={provider} className="p-4 bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.06] rounded-xl space-y-1">
              <span className="text-xxs font-extrabold uppercase tracking-wider text-slate-400">
                {provider}
              </span>
              <div className="text-xl font-black text-slate-900 dark:text-white font-mono">
                ${Number(pData.total_usd || 0).toFixed(4)}
              </div>
              <span className="text-[10px] text-slate-500 block">
                {pData.call_count} API requests
              </span>
            </div>
          ))}
          {Object.keys(provider_breakdown || {}).length === 0 && (
            <div className="col-span-3 text-center py-4 text-xs text-slate-500">
              No external API calls logged yet for this campaign.
            </div>
          )}
        </div>
      </div>

      {/* Itemized API Call Ledger */}
      <div className="bg-white dark:bg-[#0D0F16] border border-slate-200 dark:border-white/[0.08] rounded-2xl overflow-hidden shadow-sm space-y-0">
        <div className="p-5 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-slate-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Itemized Financial Ledger (Recent Calls)</h2>
          </div>
          <span className="text-xs text-slate-400 font-mono">
            {recent_logs?.length || 0} events recorded
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-sans">
            <thead className={`bg-slate-50 dark:bg-slate-950/70 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-white/[0.08] text-xxs uppercase tracking-wider border-b`}>
              <tr>
                <th className="px-5 py-3 font-semibold">Service / Endpoint</th>
                <th className="px-5 py-3 font-semibold">Stage</th>
                <th className="px-5 py-3 font-semibold">Category</th>
                <th className="px-5 py-3 font-semibold font-mono">Cost ($)</th>
                <th className="px-5 py-3 font-semibold font-mono">Latency</th>
                <th className="px-5 py-3 font-semibold text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {recent_logs?.map((log: any) => (
                <tr key={log.id} className="hover:bg-white/[0.02] transition">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">{log.provider}</span>
                      <span className="text-[10px] text-slate-500 truncate max-w-xs">{log.endpoint}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded font-semibold">
                      {log.pipeline_stage}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-slate-400 text-[11px] font-medium">
                    {log.cost_category}
                  </td>
                  <td className="px-5 py-3 font-mono font-bold text-emerald-400">
                    ${Number(log.cost_usd).toFixed(4)}
                  </td>
                  <td className="px-5 py-3 font-mono text-slate-400">
                    {log.response_time_ms}ms
                  </td>
                  <td className="px-5 py-3 text-right text-slate-500 font-mono text-[10px]">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
              {(!recent_logs || recent_logs.length === 0) && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                    No API cost ledger entries found for this campaign.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
