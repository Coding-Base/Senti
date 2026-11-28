'use client';

import React from 'react';
import Link from 'next/link';
import {
  Layers,
  Sparkles,
  DollarSign,
  Cpu,
  AlertTriangle,
  RefreshCw,
  ArrowUpRight,
  ShieldCheck,
  Activity,
  CheckCircle,
  XCircle,
  Clock,
  ExternalLink,
  CreditCard,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { useAdminBillingOverview, useAdminOverview } from '@/hooks/queries/useAdminBilling';
import { useAdminAuthStore } from '@/stores/adminAuthStore';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { StatCard } from '@/components/admin/StatCard';

export default function AdminDashboardPage() {
  const { adminUser } = useAdminAuthStore();
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const {
    data,
    isLoading,
    isFetching,
    error,
    refetch: loadDashboard,
  } = useAdminOverview();
  const { data: billingOverview } = useAdminBillingOverview();

  const errorMsg = error instanceof Error ? error.message : '';
  const kpis = data?.kpis;
  const role = adminUser?.admin_role || 'SUPPORT';

  return (
    <div className="space-y-8 font-sans">
      {/* Top Welcome Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-6 border-slate-200 dark:border-white/[0.08]">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black tracking-tight">Platform Command Center</h1>
            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30">
              {role.replace('_', ' ')} PRIVILEGES
            </span>
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-400 font-semibold mt-1">
            Real-time infrastructure health, scraper budget telemetry, and platform operational metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/billing/plans"
            className={`px-3 py-2 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 ${
              isDark
                ? 'bg-white/[0.03] border-white/[0.08] hover:bg-white/[0.08] text-slate-300'
                : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <CreditCard size={13} className="text-amber-500" />
            <span>Plans & Revenue (₦{Number(billingOverview?.total_revenue_ngn ?? 0).toLocaleString()})</span>
          </Link>
          <button
            type="button"
            onClick={() => loadDashboard()}
            disabled={isFetching}
            className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              isDark
                ? 'bg-white/[0.03] border-white/[0.08] hover:bg-white/[0.08] text-slate-300'
                : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <RefreshCw size={14} className={isFetching || isLoading ? 'animate-spin text-amber-500' : ''} />
            <span>Sync Telemetry</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {/* 5 Executive KPI Cards Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Active Campaigns"
          value={kpis?.active_campaigns ?? '—'}
          subtitle={`${kpis?.total_campaigns ?? 0} total created`}
          icon={Layers}
          accentColor="purple"
        />

        <StatCard
          title="Creator Roster"
          value={kpis?.total_influencers ? kpis.total_influencers.toLocaleString() : '—'}
          subtitle={`${kpis?.monitoring_posts ?? 0} monitored posts`}
          icon={Sparkles}
          accentColor="blue"
        />

        <StatCard
          title="24h Budget Spent"
          value={`$${kpis?.budget?.used_24h ? kpis.budget.used_24h.toFixed(2) : '0.00'}`}
          subtitle={`Cap: $${kpis?.budget?.cap ? kpis.budget.cap.toFixed(2) : '50.00'}`}
          icon={DollarSign}
          accentColor="amber"
          progress={{
            current: kpis?.budget?.used_24h || 0,
            total: kpis?.budget?.cap || 50,
            label: 'Cap Utilized',
          }}
        />

        <StatCard
          title="Scraper Jobs 24h"
          value={kpis?.jobs_24h?.total ?? '—'}
          subtitle={`${kpis?.jobs_24h?.done ?? 0} ok / ${kpis?.jobs_24h?.fail ?? 0} fail`}
          icon={Cpu}
          accentColor="emerald"
        />

        <StatCard
          title="Error Queue"
          value={kpis?.error_posts ?? '0'}
          subtitle="Posts with 5+ failures"
          icon={AlertTriangle}
          accentColor="amber"
        />
      </div>

      {/* Main Charts & Telemetry Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Scraper Success vs Failure Chart (2/3 width) */}
        <div
          className={`lg:col-span-2 p-6 rounded-2xl border flex flex-col justify-between ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <span className="text-xs font-black uppercase tracking-wider block">
                Scraper Volume & Reliability
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                Success vs. failure throughput across Apify and SocialData (Last 7 Days)
              </span>
            </div>
            <div className="flex items-center gap-4 text-xs font-bold">
              <span className="flex items-center gap-1.5 text-amber-400">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Success
              </span>
              <span className="flex items-center gap-1.5 text-slate-400">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-500" /> Failed
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.scraper_trend_7d || []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="successGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="failGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#64748B" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#64748B" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'} />
                <XAxis dataKey="date" stroke={isDark ? '#64748B' : '#94A3B8'} fontSize={10} tickLine={false} />
                <YAxis stroke={isDark ? '#64748B' : '#94A3B8'} fontSize={10} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#141722' : '#FFFFFF',
                    borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
                    borderRadius: '12px',
                    fontSize: '11px',
                    fontFamily: 'monospace',
                  }}
                />
                <Area type="monotone" dataKey="success" stroke="#F59E0B" strokeWidth={2} fillOpacity={1} fill="url(#successGrad)" name="Successful Jobs" />
                <Area type="monotone" dataKey="failed" stroke="#64748B" strokeWidth={2} fillOpacity={1} fill="url(#failGrad)" name="Failed Jobs" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Live Queue / Celery Status (1/3 width) */}
        <div
          className={`p-6 rounded-2xl border flex flex-col justify-between ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/[0.06]">
              <span className="text-xs font-black uppercase tracking-wider">Queue Health</span>
              <Link href="/admin/system" className="text-[10px] text-amber-400 font-extrabold hover:underline flex items-center gap-1">
                Deep Health <ExternalLink size={10} />
              </Link>
            </div>

            <div className="space-y-4 pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-700 dark:text-slate-400 font-semibold">Celery Worker Status</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  Online
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-700 dark:text-slate-400 font-semibold">Active Monitored Posts</span>
                <span className="font-mono font-bold">{kpis?.monitoring_posts ?? 0}</span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-700 dark:text-slate-400 font-semibold">Posts in Error Queue</span>
                <span className={`font-mono font-bold ${kpis?.error_posts ? 'text-amber-500 dark:text-amber-400 font-black' : 'text-slate-700 dark:text-slate-400 font-bold'}`}>
                  {kpis?.error_posts ?? 0}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-700 dark:text-slate-400 font-semibold">Ingested Comments</span>
                <span className="font-mono font-bold">{kpis?.total_comments?.toLocaleString() ?? 0}</span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-700 dark:text-slate-400 font-semibold">Generated PDF Reports</span>
                <span className="font-mono font-bold">{kpis?.total_reports ?? 0}</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-white/[0.06] mt-4">
            <Link
              href="/admin/system/error-queue"
              className="w-full py-2.5 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-400 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
            >
              <AlertTriangle size={13} />
              Inspect Error Queue ({kpis?.error_posts ?? 0})
            </Link>
          </div>
        </div>
      </div>

      {/* Two Column Bottom Audit / Quick Action Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Scraper Failures */}
        <div
          className={`p-6 rounded-2xl border ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/[0.06] mb-3">
            <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <XCircle size={14} /> Recent Scraper Failures
            </span>
            <Link href="/admin/system/scraper-jobs" className="text-[10px] text-slate-500 dark:text-slate-400 hover:text-amber-500 font-bold">
              View All Jobs →
            </Link>
          </div>

          <div className="space-y-2">
            {!data?.recent_failed_jobs || data.recent_failed_jobs.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">Zero recent scraper failures recorded.</p>
            ) : (
              data.recent_failed_jobs.map((job) => (
                <div
                  key={job.id}
                  className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                    isDark ? 'bg-white/[0.02] border-white/[0.06]' : 'bg-slate-50 border-slate-100'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                        {job.provider}
                      </span>
                      <span className="font-bold truncate">{job.entity_type} #{job.entity_id}</span>
                    </div>
                    <p className="text-[10px] text-amber-400 truncate mt-1" title={job.error_message}>
                      {job.error_message || 'Unknown network error'}
                    </p>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono shrink-0">
                    {new Date(job.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Admin Audit Logs */}
        <div
          className={`p-6 rounded-2xl border ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/[0.06] mb-3">
            <span className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-slate-200 flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-amber-400" /> Administrative Audit Trail
            </span>
            <Link href="/admin/audit-logs" className="text-[10px] text-slate-500 dark:text-slate-400 hover:text-amber-500 font-bold">
              View Full Trail →
            </Link>
          </div>

          <div className="space-y-2">
            {!data?.recent_audits || data.recent_audits.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No recent audit actions logged.</p>
            ) : (
              data.recent_audits.map((log) => (
                <div
                  key={log.id}
                  className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                    isDark ? 'bg-white/[0.02] border-white/[0.06]' : 'bg-slate-50 border-slate-100'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="font-bold text-slate-900 dark:text-slate-100 block truncate">{log.description}</span>
                    <span className="text-[10px] text-slate-500">
                      by <span className="text-slate-700 dark:text-slate-400 font-mono font-semibold">{log.admin_email || 'System'}</span>
                    </span>
                  </div>
                  <span className="text-[9px] text-slate-700 dark:text-slate-400 font-mono font-semibold shrink-0">
                    {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
