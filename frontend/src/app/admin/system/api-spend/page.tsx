'use client';

import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  TrendingUp,
  AlertTriangle,
  RefreshCw,
  Cpu,
  Layers,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  BarChart3,
  Flame,
  ArrowUpRight,
} from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { DataTable, Column } from '@/components/admin/DataTable';

interface SpendSummary {
  lifetime_total_usd: number;
  lifetime_apify_usd: number;
  lifetime_socialdata_usd: number;
  lifetime_jobs_count: number;
  spend_24h: number;
  apify_spend_24h: number;
  socialdata_spend_24h: number;
  jobs_count_24h: number;
  daily_budget_cap: number;
  budget_utilization_pct: number;
  avg_cost_per_job: number;
}

interface TimeseriesPoint {
  date: string;
  label: string;
  apify: number;
  socialdata: number;
  total: number;
  jobs: number;
}

interface KeyProbeResult {
  provider: string;
  status: string;
  badge: string;
  severity: 'success' | 'warning' | 'critical';
  http_code?: number;
  latency_ms?: number;
  username?: string;
  plan?: string;
  message: string;
  billing_url?: string;
}

export default function ApiSpendPage() {
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [isLoading, setIsLoading] = useState(true);
  const [isProbing, setIsProbing] = useState(false);
  const [summary, setSummary] = useState<SpendSummary | null>(null);
  const [byEntity, setByEntity] = useState<Record<string, { cost: number; count: number }>>({});
  const [timeseries, setTimeseries] = useState<TimeseriesPoint[]>([]);
  const [topCampaigns, setTopCampaigns] = useState<any[]>([]);
  const [topInfluencers, setTopInfluencers] = useState<any[]>([]);
  const [ledgerData, setLedgerData] = useState<any[]>([]);
  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerTotalPages, setLedgerTotalPages] = useState(1);
  const [ledgerTotalCount, setLedgerTotalCount] = useState(0);
  const [providerFilter, setProviderFilter] = useState('ALL');
  const [keyResults, setKeyResults] = useState<Record<string, KeyProbeResult> | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const loadSpendData = async (page = 1) => {
    try {
      setIsLoading(true);
      setErrorMessage('');
      const params: any = { page };
      if (providerFilter !== 'ALL') params.provider = providerFilter;

      const data = await adminApi.get<any>('/system/api-spend/', { params });
      setSummary(data.summary);
      setByEntity(data.by_entity_type || {});
      setTimeseries(data.timeseries_30d || []);
      setTopCampaigns(data.top_campaigns || []);
      setTopInfluencers(data.top_influencers || []);

      if (data.ledger) {
        setLedgerData(data.ledger.results || []);
        setLedgerTotalPages(data.ledger.total_pages || 1);
        setLedgerTotalCount(data.ledger.count || 0);
        setLedgerPage(data.ledger.current_page || page);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load API spend analytics.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleProbeKeys = async () => {
    try {
      setIsProbing(true);
      const res = await adminApi.post<any>('/system/test-keys/', { provider: 'ALL' });
      setKeyResults(res.results || {});
    } catch (err: any) {
      setErrorMessage(err.message || 'Live probe check failed.');
    } finally {
      setIsProbing(false);
    }
  };

  useEffect(() => {
    loadSpendData(1);
    handleProbeKeys();
  }, [providerFilter]);

  const maxDailySpend = Math.max(...timeseries.map((t) => t.total), 0.5);

  const ledgerColumns: Column<any>[] = [
    {
      key: 'created_at',
      header: 'Timestamp',
      render: (j) => (
        <span className="font-mono text-xs text-slate-400">
          {new Date(j.created_at).toLocaleString([], {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
      ),
    },
    {
      key: 'provider',
      header: 'Provider',
      render: (j) => (
        <span
          className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border ${
            j.provider === 'APIFY'
              ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
              : 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20'
          }`}
        >
          {j.provider}
        </span>
      ),
    },
    {
      key: 'entity_type',
      header: 'Target Entity',
      render: (j) => (
        <div className="flex items-center gap-1.5 text-xs font-medium">
          <span className="text-slate-400 font-sans">{j.entity_type}</span>
          <span className="font-mono text-[11px] text-slate-500">#{j.entity_id}</span>
        </div>
      ),
    },
    {
      key: 'cost_credits',
      header: 'Cost (USD)',
      align: 'right',
      render: (j) => (
        <span className="font-mono font-bold text-xs text-emerald-400">
          ${parseFloat(j.cost_credits || 0).toFixed(4)}
        </span>
      ),
    },
    {
      key: 'duration_seconds',
      header: 'Duration',
      align: 'right',
      render: (j) => (
        <span className="font-mono text-xs text-slate-400">
          {j.duration_seconds ? `${parseFloat(j.duration_seconds).toFixed(1)}s` : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Execution Status',
      render: (j) => {
        const isSuccess = j.status === 'DONE';
        const isFail = j.status === 'FAIL';
        return (
          <div className="flex flex-col gap-1">
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider w-fit border ${
                isSuccess
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  : isFail
                  ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
              }`}
            >
              {isSuccess ? <CheckCircle2 size={10} /> : isFail ? <XCircle size={10} /> : <Clock size={10} />}
              {j.status}
            </span>
            {j.diagnostic && isFail && (
              <span className="text-[10px] text-rose-400/90 font-medium max-w-xs truncate" title={j.diagnostic.summary}>
                [{j.diagnostic.badge}] {j.diagnostic.summary}
              </span>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12 font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest bg-rose-500/15 text-rose-400 border border-rose-500/30">
              SCRAPER TELEMETRY
            </span>
            <span className="text-xs text-slate-500 font-mono">Apify & SocialData</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2.5">
            <DollarSign className="text-emerald-400" size={26} />
            API Spend & Provider Usage
          </h1>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Live credit spend tracking, daily budget cap utilization, provider credentials health diagnostics, and scraper cost breakdown.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleProbeKeys}
            disabled={isProbing}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl border border-white/10 hover:bg-white/5 text-slate-200 transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={13} className={isProbing ? 'animate-spin text-rose-500' : ''} />
            {isProbing ? 'Probing Credentials...' : 'Probe Live API Keys'}
          </button>
          <button
            onClick={() => loadSpendData(ledgerPage)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-500 text-white shadow-sm transition-all cursor-pointer"
          >
            <RefreshCw size={13} />
            Refresh
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2.5">
          <AlertTriangle size={16} className="shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Live Provider Health & Expiration Check Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Apify Status Card */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 font-black text-sm">
                A
              </div>
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  Apify Scraper Engine
                  <span className="text-[10px] text-slate-500 font-mono">Instagram & TikTok</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Account:{' '}
                  <span className="font-mono text-slate-300">
                    {keyResults?.apify?.username || 'driven_zillion_xah'}
                  </span>{' '}
                  • Plan:{' '}
                  <span className="font-mono text-amber-400 font-bold">
                    {keyResults?.apify?.plan || 'FREE'}
                  </span>
                </p>
              </div>
            </div>

            {keyResults?.apify && (
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border flex items-center gap-1.5 ${
                  keyResults.apify.severity === 'success'
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                }`}
              >
                {keyResults.apify.severity === 'success' ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                {keyResults.apify.badge}
              </span>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs">
            <span className="text-slate-400">
              Response Latency:{' '}
              <span className="font-mono text-slate-300">
                {keyResults?.apify?.latency_ms ? `${keyResults.apify.latency_ms} ms` : '—'}
              </span>
            </span>
            <a
              href="https://console.apify.com/billing"
              target="_blank"
              rel="noreferrer"
              className="text-[11px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1"
            >
              Console Billing <ExternalLink size={11} />
            </a>
          </div>
          {keyResults?.apify?.message && (
            <p className="text-[11px] text-slate-400 mt-2 bg-white/[0.02] p-2.5 rounded-lg border border-white/[0.04]">
              {keyResults.apify.message}
            </p>
          )}
        </div>

        {/* SocialData Status Card */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 font-black text-sm">
                X
              </div>
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  SocialData Tools
                  <span className="text-[10px] text-slate-500 font-mono">Twitter/X API</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Target: <span className="font-mono text-slate-300">api.socialdata.tools</span>
                </p>
              </div>
            </div>

            {keyResults?.socialdata && (
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border flex items-center gap-1.5 ${
                  keyResults.socialdata.severity === 'success'
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-400 border-rose-500/30 animate-pulse'
                }`}
              >
                {keyResults.socialdata.severity === 'success' ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
                {keyResults.socialdata.badge}
              </span>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs">
            <span className="text-slate-400">
              Response Latency:{' '}
              <span className="font-mono text-slate-300">
                {keyResults?.socialdata?.latency_ms ? `${keyResults.socialdata.latency_ms} ms` : '—'}
              </span>
            </span>
            <a
              href="https://socialdata.tools"
              target="_blank"
              rel="noreferrer"
              className="text-[11px] font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
            >
              Top Up Balance <ArrowUpRight size={11} />
            </a>
          </div>
          {keyResults?.socialdata?.message && (
            <p className="text-[11px] text-slate-400 mt-2 bg-white/[0.02] p-2.5 rounded-lg border border-white/[0.04]">
              {keyResults.socialdata.message}
            </p>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Lifetime Spend */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Lifetime Scraper Spend</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <DollarSign size={16} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-white font-mono">
              ${(summary?.lifetime_total_usd || 0).toFixed(2)}
            </span>
            <span className="text-xs text-slate-500 font-mono">USD</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Across <span className="font-mono text-slate-300">{summary?.lifetime_jobs_count || 0}</span> scrape runs (Avg ${((summary?.avg_cost_per_job || 0)).toFixed(4)}/run)
          </p>
        </div>

        {/* Apify Spend */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Apify Consumption</span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400">
              <Cpu size={16} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-400 font-mono">
              ${(summary?.lifetime_apify_usd || 0).toFixed(2)}
            </span>
            <span className="text-xs text-slate-500 font-mono">USD</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            24h Spend: <span className="font-mono text-slate-300">${(summary?.apify_spend_24h || 0).toFixed(2)}</span>
          </p>
        </div>

        {/* SocialData Spend */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">SocialData Spend</span>
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center text-cyan-400">
              <Flame size={16} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-cyan-400 font-mono">
              ${(summary?.lifetime_socialdata_usd || 0).toFixed(2)}
            </span>
            <span className="text-xs text-slate-500 font-mono">USD</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            24h Spend: <span className="font-mono text-slate-300">${(summary?.socialdata_spend_24h || 0).toFixed(2)}</span>
          </p>
        </div>

        {/* 24h Spend vs Cap */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">24h Budget Burn Rate</span>
            <span className="text-xs font-mono font-bold text-slate-400">
              {summary?.budget_utilization_pct || 0}%
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-white font-mono">
              ${(summary?.spend_24h || 0).toFixed(2)}
            </span>
            <span className="text-xs text-slate-500 font-mono">
              / ${(summary?.daily_budget_cap || 50).toFixed(2)} Cap
            </span>
          </div>
          {/* Progress bar */}
          <div className="w-full h-2 rounded-full bg-white/[0.05] mt-2 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-rose-500 transition-all duration-500"
              style={{ width: `${Math.min(summary?.budget_utilization_pct || 0, 100)}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5 flex items-center justify-between">
            <span>{summary?.jobs_count_24h || 0} jobs in last 24h</span>
            <span className="text-emerald-400 font-medium">Safe Margin</span>
          </p>
        </div>
      </div>

      {/* 30-Day Daily Spend Stacked Chart & Entity Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 30-Day Chart */}
        <div
          className={`lg:col-span-2 p-6 rounded-2xl border flex flex-col justify-between ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <BarChart3 size={16} className="text-rose-400" />
                  30-Day Daily Scraper Spend ($ USD)
                </h3>
                <p className="text-xs text-slate-400">Daily cost breakdown between Apify and SocialData</p>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1.5 text-amber-400 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Apify
                </span>
                <span className="flex items-center gap-1.5 text-cyan-400 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full bg-cyan-500" /> SocialData
                </span>
              </div>
            </div>

            {/* Daily Bars */}
            <div className="h-44 flex items-end gap-1.5 pt-6 pb-2 border-b border-white/[0.06]">
              {timeseries.map((pt, idx) => {
                const totalPct = Math.min((pt.total / maxDailySpend) * 100, 100);
                const apifyRatio = pt.total > 0 ? (pt.apify / pt.total) * 100 : 0;
                const socialRatio = pt.total > 0 ? (pt.socialdata / pt.total) * 100 : 0;

                return (
                  <div
                    key={idx}
                    className="flex-1 flex flex-col justify-end items-center h-full group relative cursor-pointer"
                  >
                    {/* Tooltip */}
                    <div className="absolute bottom-full mb-2 hidden group-hover:flex flex-col items-center z-20 pointer-events-none">
                      <div className="bg-slate-900 border border-white/20 p-2 rounded-lg shadow-xl text-[10px] text-white whitespace-nowrap">
                        <div className="font-bold">{pt.label}</div>
                        <div className="text-amber-400">Apify: ${pt.apify.toFixed(4)}</div>
                        <div className="text-cyan-400">SocialData: ${pt.socialdata.toFixed(4)}</div>
                        <div className="text-slate-400 font-mono mt-0.5">{pt.jobs} jobs</div>
                      </div>
                    </div>

                    <div
                      className="w-full rounded-t-sm flex flex-col overflow-hidden transition-all duration-300 group-hover:opacity-80"
                      style={{ height: `${Math.max(totalPct, 4)}%` }}
                    >
                      <div className="w-full bg-cyan-500" style={{ height: `${socialRatio}%` }} />
                      <div className="w-full bg-amber-500 flex-1" />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-between items-center text-[10px] text-slate-500 mt-2 font-mono">
              <span>{timeseries[0]?.label || '30 days ago'}</span>
              <span>15 days ago</span>
              <span>Today</span>
            </div>
          </div>
        </div>

        {/* Entity Breakdown & Cost Distribution */}
        <div
          className={`p-6 rounded-2xl border flex flex-col justify-between ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-1">
              <Layers size={16} className="text-rose-400" />
              Spend by Target Entity
            </h3>
            <p className="text-xs text-slate-400 mb-6">Distribution between Creator Onboarding vs Post Metrics</p>

            <div className="space-y-4">
              {/* Influencer Benchmarking */}
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                  <span className="flex items-center gap-2">
                    <Sparkles size={14} className="text-purple-400" />
                    Influencer Onboarding
                  </span>
                  <span className="font-mono text-emerald-400">
                    ${(byEntity['INFLUENCER']?.cost || 0).toFixed(2)}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/[0.05] mt-2 overflow-hidden">
                  <div
                    className="h-full bg-purple-500 rounded-full"
                    style={{
                      width: `${
                        summary?.lifetime_total_usd
                          ? ((byEntity['INFLUENCER']?.cost || 0) / summary.lifetime_total_usd) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-500 mt-1 font-mono">
                  <span>{byEntity['INFLUENCER']?.count || 0} benchmark jobs</span>
                  <span>
                    {summary?.lifetime_total_usd
                      ? (((byEntity['INFLUENCER']?.cost || 0) / summary.lifetime_total_usd) * 100).toFixed(1)
                      : 0}
                    %
                  </span>
                </div>
              </div>

              {/* Post Metric Polling */}
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                  <span className="flex items-center gap-2">
                    <Clock size={14} className="text-blue-400" />
                    Tracked Post Polling
                  </span>
                  <span className="font-mono text-emerald-400">
                    ${(byEntity['POST']?.cost || 0).toFixed(2)}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/[0.05] mt-2 overflow-hidden">
                  <div
                    className="h-full bg-blue-500 rounded-full"
                    style={{
                      width: `${
                        summary?.lifetime_total_usd
                          ? ((byEntity['POST']?.cost || 0) / summary.lifetime_total_usd) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-500 mt-1 font-mono">
                  <span>{byEntity['POST']?.count || 0} post scrape runs</span>
                  <span>
                    {summary?.lifetime_total_usd
                      ? (((byEntity['POST']?.cost || 0) / summary.lifetime_total_usd) * 100).toFixed(1)
                      : 0}
                    %
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-white/[0.06] text-[11px] text-slate-400 flex items-center gap-2">
            <ShieldCheck size={14} className="text-emerald-400 shrink-0" />
            <span>Budget cap enforced hourly by PollingScheduler safeguard.</span>
          </div>
        </div>
      </div>

      {/* Top Consuming Creators */}
      {topInfluencers.length > 0 && (
        <div
          className={`p-6 rounded-2xl border ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles size={16} className="text-amber-400" />
                Top 5 Cost Driver Creators
              </h3>
              <p className="text-xs text-slate-400">Influencer profiles with the highest cumulative scraper spend</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
            {topInfluencers.map((inf, i) => (
              <div
                key={i}
                className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06] flex flex-col justify-between"
              >
                <div>
                  <div className="text-[10px] font-mono text-slate-500">#{inf.id}</div>
                  <div className="text-xs font-bold text-white truncate mt-0.5">{inf.name}</div>
                </div>
                <div className="mt-3 flex items-baseline justify-between">
                  <span className="font-mono text-xs font-bold text-emerald-400">${inf.spend.toFixed(2)}</span>
                  <span className="text-[10px] text-slate-500 font-mono">{inf.fetch_count} runs</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Scraper Spend Ledger */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <DollarSign size={16} className="text-emerald-400" />
              Scraper Spend Ledger
            </h3>
            <p className="text-xs text-slate-400">Server-side paginated transaction log of all executed scraper jobs</p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-medium">Provider:</span>
            <select
              value={providerFilter}
              onChange={(e) => setProviderFilter(e.target.value)}
              className="text-xs rounded-xl px-3 py-1.5 bg-white/[0.04] border border-white/[0.08] text-white focus:outline-none focus:border-rose-500"
            >
              <option value="ALL">All Providers</option>
              <option value="APIFY">Apify</option>
              <option value="SOCIALDATA">SocialData</option>
            </select>
          </div>
        </div>

        <DataTable
          columns={ledgerColumns}
          data={ledgerData}
          isLoading={isLoading}
          page={ledgerPage}
          totalPages={ledgerTotalPages}
          totalCount={ledgerTotalCount}
          onPageChange={(p) => {
            setLedgerPage(p);
            loadSpendData(p);
          }}
          emptyMessage="No scraper transactions recorded yet."
        />
      </div>
    </div>
  );
}
