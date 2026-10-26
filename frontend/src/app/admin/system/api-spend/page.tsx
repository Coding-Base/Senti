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
  Brain,
  Globe,
} from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { DataTable, Column } from '@/components/admin/DataTable';

interface SpendSummary {
  lifetime_total_usd: number;
  lifetime_sociavault_usd?: number;
  lifetime_deepseek_usd?: number;
  lifetime_apify_usd?: number;
  lifetime_socialdata_usd?: number;
  lifetime_jobs_count: number;
  spend_24h: number;
  sociavault_spend_24h?: number;
  deepseek_spend_24h?: number;
  apify_spend_24h?: number;
  socialdata_spend_24h?: number;
  jobs_count_24h: number;
  daily_budget_cap: number;
  budget_utilization_pct: number;
  avg_cost_per_job: number;
}

interface TimeseriesPoint {
  date: string;
  label: string;
  sociavault?: number;
  deepseek?: number;
  apify?: number;
  socialdata?: number;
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
        <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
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
      render: (j) => {
        let badgeColor = 'bg-slate-500/10 text-slate-400 border-slate-500/20';
        if (j.provider === 'SOCIAVAULT') badgeColor = 'bg-amber-500/15 text-amber-400 border-amber-500/30';
        else if (j.provider === 'DEEPSEEK') badgeColor = 'bg-blue-500/15 text-blue-400 border-blue-500/30';
        else if (j.provider === 'APIFY') badgeColor = 'bg-amber-500/15 text-amber-400 border-amber-500/30';
        else if (j.provider === 'SOCIALDATA') badgeColor = 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30';

        return (
          <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border font-mono ${badgeColor}`}>
            {j.provider}
          </span>
        );
      },
    },
    {
      key: 'entity_type',
      header: 'Target / Endpoint',
      render: (j) => (
        <div className="flex flex-col gap-0.5 text-xs">
          <span className="font-bold text-slate-900 dark:text-white truncate max-w-[200px]">
            {j.target_name || j.entity_type}
          </span>
          <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
            {j.endpoint || j.entity_type} {j.entity_id ? `(#${j.entity_id})` : ''}
          </span>
        </div>
      ),
    },
    {
      key: 'cost_credits',
      header: 'Cost (USD)',
      align: 'right',
      render: (j) => (
        <span className="font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400">
          ${parseFloat(j.cost_credits || 0).toFixed(4)}
        </span>
      ),
    },
    {
      key: 'latency',
      header: 'Latency',
      align: 'right',
      render: (j) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
          {j.response_time_ms ? `${j.response_time_ms}ms` : j.duration_seconds ? `${parseFloat(j.duration_seconds).toFixed(1)}s` : '—'}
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
                  ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
              }`}
            >
              {isSuccess ? <CheckCircle2 size={10} /> : isFail ? <XCircle size={10} /> : <Clock size={10} />}
              {j.status}
            </span>
            {j.error_message && isFail && (
              <span className="text-[10px] text-amber-400 font-mono truncate max-w-xs" title={j.error_message}>
                {j.error_message}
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
            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest bg-amber-500/15 text-amber-400 border border-amber-500/30">
              TELEMETRY & USAGE
            </span>
            <span className="text-xs text-slate-600 dark:text-slate-400 font-mono">SociaVault Unified & DeepSeek AI</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
            <DollarSign className="text-emerald-400" size={26} />
            API Spend & Provider Usage
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            Live credit spend tracking, daily budget cap utilization, provider credentials health diagnostics, and scraper cost breakdown.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleProbeKeys}
            disabled={isProbing}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-800 dark:text-slate-200 transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={13} className={isProbing ? 'animate-spin text-amber-500' : ''} />
            {isProbing ? 'Probing Credentials...' : 'Probe Live API Keys'}
          </button>
          <button
            onClick={() => loadSpendData(ledgerPage)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black shadow-sm transition-all cursor-pointer"
          >
            <RefreshCw size={13} />
            Refresh
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2.5">
          <AlertTriangle size={16} className="shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Live Provider Health & Expiration Check Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* SociaVault Status Card */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 font-black text-sm">
                <Globe size={20} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  SociaVault Unified Engine
                  <span className="text-[10px] text-slate-500 font-mono">IG, TikTok, X</span>
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Target: <span className="font-mono text-slate-700 dark:text-slate-300">api.sociavault.com/v1/scrape</span>
                </p>
              </div>
            </div>

            {keyResults?.sociavault && (
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border flex items-center gap-1.5 ${
                  keyResults.sociavault.severity === 'success'
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-400 border-amber-500/30 animate-pulse'
                }`}
              >
                {keyResults.sociavault.severity === 'success' ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                {keyResults.sociavault.badge}
              </span>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-400">
              Response Latency:{' '}
              <span className="font-mono text-slate-800 dark:text-slate-200">
                {keyResults?.sociavault?.latency_ms ? `${keyResults.sociavault.latency_ms} ms` : '—'}
              </span>
            </span>
            <a
              href="https://sociavault.com"
              target="_blank"
              rel="noreferrer"
              className="text-[11px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1"
            >
              SociaVault Dashboard <ExternalLink size={11} />
            </a>
          </div>
          {keyResults?.sociavault?.message && (
            <p className="text-[11px] text-slate-400 mt-2 bg-slate-50 dark:bg-white/[0.02] p-2.5 rounded-lg border border-slate-200 dark:border-white/[0.04] text-slate-700 dark:text-slate-400">
              {keyResults.sociavault.message}
            </p>
          )}
        </div>

        {/* DeepSeek AI Status Card */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 font-black text-sm">
                <Brain size={20} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  DeepSeek AI Engine
                  <span className="text-[10px] text-slate-500 font-mono">Creator Intel & Sentiment</span>
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Target: <span className="font-mono text-slate-700 dark:text-slate-300">api.deepseek.com</span>
                </p>
              </div>
            </div>

            {keyResults?.deepseek && (
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border flex items-center gap-1.5 ${
                  keyResults.deepseek.severity === 'success'
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                }`}
              >
                {keyResults.deepseek.severity === 'success' ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
                {keyResults.deepseek.badge}
              </span>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-400">
              Response Latency:{' '}
              <span className="font-mono text-slate-800 dark:text-slate-200">
                {keyResults?.deepseek?.latency_ms ? `${keyResults.deepseek.latency_ms} ms` : '—'}
              </span>
            </span>
            <a
              href="https://platform.deepseek.com"
              target="_blank"
              rel="noreferrer"
              className="text-[11px] font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1"
            >
              DeepSeek Platform <ArrowUpRight size={11} />
            </a>
          </div>
          {keyResults?.deepseek?.message && (
            <p className="text-[11px] text-slate-400 mt-2 bg-slate-50 dark:bg-white/[0.02] p-2.5 rounded-lg border border-slate-200 dark:border-white/[0.04] text-slate-700 dark:text-slate-400">
              {keyResults.deepseek.message}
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
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Lifetime API Spend</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <DollarSign size={16} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">
              ${(summary?.lifetime_total_usd || 0).toFixed(2)}
            </span>
            <span className="text-xs text-slate-500 font-mono">USD</span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
            Across <span className="font-mono text-slate-800 dark:text-slate-200">{summary?.lifetime_jobs_count || 0}</span> calls (Avg ${((summary?.avg_cost_per_job || 0)).toFixed(4)}/call)
          </p>
        </div>

        {/* SociaVault Spend */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">SociaVault Unified</span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400">
              <Globe size={16} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
              ${(summary?.lifetime_sociavault_usd || 0).toFixed(2)}
            </span>
            <span className="text-xs text-slate-500 font-mono">USD</span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
            24h Spend: <span className="font-mono text-slate-800 dark:text-slate-200">${(summary?.sociavault_spend_24h || 0).toFixed(2)}</span>
          </p>
        </div>

        {/* DeepSeek AI Spend */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">DeepSeek AI Engine</span>
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-400">
              <Brain size={16} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-blue-600 dark:text-blue-400 font-mono">
              ${(summary?.lifetime_deepseek_usd || 0).toFixed(2)}
            </span>
            <span className="text-xs text-slate-500 font-mono">USD</span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
            24h Spend: <span className="font-mono text-slate-800 dark:text-slate-200">${(summary?.deepseek_spend_24h || 0).toFixed(2)}</span>
          </p>
        </div>

        {/* 24h Spend vs Cap */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">24h Budget Burn Rate</span>
            <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
              {summary?.budget_utilization_pct || 0}%
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">
              ${(summary?.spend_24h || 0).toFixed(2)}
            </span>
            <span className="text-xs text-slate-500 font-mono">
              / ${(summary?.daily_budget_cap || 50).toFixed(2)} Cap
            </span>
          </div>
          {/* Progress bar */}
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-white/[0.08] mt-2 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-500 transition-all duration-500"
              style={{ width: `${Math.min(summary?.budget_utilization_pct || 0, 100)}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5 flex items-center justify-between">
            <span>{summary?.jobs_count_24h || 0} calls in last 24h</span>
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
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <BarChart3 size={16} className="text-amber-400" />
                  30-Day Daily API Spend ($ USD)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">Daily cost breakdown across providers</p>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> SociaVault
                </span>
                <span className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> DeepSeek
                </span>
              </div>
            </div>

            {/* Daily Bars */}
            <div className="h-44 flex items-end gap-1.5 pt-6 pb-2 border-b border-slate-200 dark:border-white/[0.06]">
              {timeseries.map((pt, idx) => {
                const totalPct = Math.min((pt.total / maxDailySpend) * 100, 100);
                const svVal = pt.sociavault || 0;
                const dsVal = pt.deepseek || 0;
                const svRatio = pt.total > 0 ? (svVal / pt.total) * 100 : 0;
                const dsRatio = pt.total > 0 ? (dsVal / pt.total) * 100 : 0;

                return (
                  <div
                    key={idx}
                    className="flex-1 flex flex-col justify-end items-center h-full group relative cursor-pointer"
                  >
                    {/* Tooltip */}
                    <div className="absolute bottom-full mb-2 hidden group-hover:flex flex-col items-center z-20 pointer-events-none">
                      <div className="bg-slate-900 border border-white/20 p-2 rounded-lg shadow-xl text-[10px] text-white whitespace-nowrap">
                        <div className="font-bold">{pt.label}</div>
                        <div className="text-amber-400">SociaVault: ${svVal.toFixed(4)}</div>
                        <div className="text-blue-400">DeepSeek: ${dsVal.toFixed(4)}</div>
                        <div className="text-slate-400 font-mono mt-0.5">{pt.jobs} calls</div>
                      </div>
                    </div>

                    <div
                      className="w-full rounded-t-sm flex flex-col overflow-hidden transition-all duration-300 group-hover:opacity-80"
                      style={{ height: `${Math.max(totalPct, 4)}%` }}
                    >
                      <div className="w-full bg-blue-500" style={{ height: `${dsRatio}%` }} />
                      <div className="w-full bg-amber-500 flex-1" />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-between items-center text-[10px] text-slate-600 dark:text-slate-400 mt-2 font-mono">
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
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-1">
              <Layers size={16} className="text-amber-400" />
              Spend by Category
            </h3>
            <p className="text-xs text-slate-400 mb-6">Distribution across Creator Profiling, Post Polling, and AI Intelligence</p>

            <div className="space-y-4">
              {/* Creator Profiling */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-white/[0.02]">
                <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                  <span className="flex items-center gap-2">
                    <Sparkles size={14} className="text-amber-400" />
                    Creator Profiling
                  </span>
                  <span className="font-mono text-emerald-400">
                    ${(byEntity['INFLUENCER']?.cost || 0).toFixed(2)}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/[0.08] mt-2 overflow-hidden">
                  <div
                    className="h-full bg-amber-500 rounded-full"
                    style={{
                      width: `${
                        summary?.lifetime_total_usd
                          ? ((byEntity['INFLUENCER']?.cost || 0) / summary.lifetime_total_usd) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-400 mt-1 font-mono">
                  <span>{byEntity['INFLUENCER']?.count || 0} profile calls</span>
                  <span>
                    {summary?.lifetime_total_usd
                      ? (((byEntity['INFLUENCER']?.cost || 0) / summary.lifetime_total_usd) * 100).toFixed(1)
                      : 0}
                    %
                  </span>
                </div>
              </div>

              {/* Post Metric Polling */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-white/[0.02]">
                <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                  <span className="flex items-center gap-2">
                    <Clock size={14} className="text-amber-400" />
                    Tracked Post Polling
                  </span>
                  <span className="font-mono text-emerald-400">
                    ${(byEntity['POST']?.cost || 0).toFixed(2)}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/[0.08] mt-2 overflow-hidden">
                  <div
                    className="h-full bg-amber-500 rounded-full"
                    style={{
                      width: `${
                        summary?.lifetime_total_usd
                          ? ((byEntity['POST']?.cost || 0) / summary.lifetime_total_usd) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-400 mt-1 font-mono">
                  <span>{byEntity['POST']?.count || 0} post scrape calls</span>
                  <span>
                    {summary?.lifetime_total_usd
                      ? (((byEntity['POST']?.cost || 0) / summary.lifetime_total_usd) * 100).toFixed(1)
                      : 0}
                    %
                  </span>
                </div>
              </div>

              {/* AI Creator Intelligence */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-white/[0.02]">
                <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                  <span className="flex items-center gap-2">
                    <Brain size={14} className="text-blue-400" />
                    DeepSeek Intelligence & Sentiment
                  </span>
                  <span className="font-mono text-emerald-400">
                    ${(byEntity['AI_AUDIT']?.cost || 0).toFixed(2)}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/[0.08] mt-2 overflow-hidden">
                  <div
                    className="h-full bg-blue-500 rounded-full"
                    style={{
                      width: `${
                        summary?.lifetime_total_usd
                          ? ((byEntity['AI_AUDIT']?.cost || 0) / summary.lifetime_total_usd) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-400 mt-1 font-mono">
                  <span>{byEntity['AI_AUDIT']?.count || 0} LLM calls</span>
                  <span>
                    {summary?.lifetime_total_usd
                      ? (((byEntity['AI_AUDIT']?.cost || 0) / summary.lifetime_total_usd) * 100).toFixed(1)
                      : 0}
                    %
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-white/[0.06] text-[11px] text-slate-400 flex items-center gap-2">
            <ShieldCheck size={14} className="text-emerald-400 shrink-0" />
            <span>Budget cap enforced hourly by background worker safeguards.</span>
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
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles size={16} className="text-amber-400" />
                Top 5 Cost Driver Creators
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">Influencer profiles with the highest cumulative API spend</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
            {topInfluencers.map((inf, i) => (
              <div
                key={i}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-white/[0.02] flex flex-col justify-between"
              >
                <div>
                  <div className="text-[10px] font-mono text-slate-500">#{inf.id}</div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate mt-0.5">{inf.name}</div>
                </div>
                <div className="mt-3 flex items-baseline justify-between">
                  <span className="font-mono text-xs font-bold text-emerald-400">${inf.spend.toFixed(2)}</span>
                  <span className="text-[10px] text-slate-500 font-mono">{inf.fetch_count} calls</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* API Spend Ledger */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <DollarSign size={16} className="text-emerald-400" />
              API Spend & Call Ledger
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">Server-side paginated transaction log of all executed API requests</p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Provider:</span>
            <select
              value={providerFilter}
              onChange={(e) => setProviderFilter(e.target.value)}
              className="text-xs rounded-xl px-3 py-1.5 bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 font-bold shadow-xs"
            >
              <option value="ALL">All Providers</option>
              <option value="SOCIAVAULT">SociaVault</option>
              <option value="DEEPSEEK">DeepSeek</option>
              <option value="APIFY">Apify (Legacy)</option>
              <option value="SOCIALDATA">SocialData (Legacy)</option>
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
          emptyMessage="No API transactions recorded yet."
        />
      </div>
    </div>
  );
}
