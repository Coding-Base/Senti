'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle, Clock, Cpu, RefreshCw, XCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { Panel, PanelHeader, Pill, Select, buttonClass, cx, type Tone } from '@/components/ui/kit';

interface JobLog {
  id: number;
  entity_type: string;
  entity_name: string;
  provider: string;
  status: string;
  cost_credits: number;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
}

interface ActiveSchedule {
  id: number;
  creator: string;
  campaign: string;
  platform: string;
  post_url: string;
  last_fetched_at: string | null;
  next_poll_at: string | null;
}

interface AnalyticsData {
  budget_cap: number;
  budget_used_24h: number;
  budget_pct: number;
  overall_stats: {
    total_influencers: number;
    total_monitoring_posts: number;
    total_completed_jobs: number;
    total_failed_jobs: number;
  };
  jobs_logs: JobLog[];
  active_schedules: ActiveSchedule[];
}

const PROVIDERS = [
  { value: 'ALL', label: 'All providers' },
  { value: 'APIFY', label: 'Apify' },
  { value: 'SOCIALDATA', label: 'SocialData' },
];
const STATUSES = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'DONE', label: 'Done' },
  { value: 'FAIL', label: 'Failed' },
  { value: 'RUNNING', label: 'Running' },
];

const BAR: Record<string, string> = { pos: 'bg-[var(--pos)]', warn: 'bg-[var(--warn)]', neg: 'bg-[var(--neg)]' };
const time = (iso: string | null, fallback: string) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : fallback;

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterProvider, setFilterProvider] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');

  const fetchAnalytics = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await api.get<AnalyticsData>('/influencers/system/analytics/');
      setData(res);
    } catch (err: any) {
      console.error('Failed fetching analytics:', err);
      setError(err.message || 'Failed to load system analytics');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchAnalytics(); }, []);

  if (isLoading && !data) {
    return (
      <div className="flex items-center justify-center gap-2 py-20 text-sm text-[var(--muted)]">
        <RefreshCw className="animate-spin text-[var(--accent)]" size={18} />
        <span>Loading system metrics…</span>
      </div>
    );
  }

  if (error) {
    return (
      <Panel className="mx-auto max-w-xl space-y-4 p-8 text-center">
        <AlertTriangle className="mx-auto text-[var(--neg)]" size={32} />
        <h3 className="font-medium">Could not load metrics</h3>
        <p className="text-sm text-[var(--muted)]">{error}</p>
        <button type="button" onClick={fetchAnalytics} className={buttonClass({ variant: 'primary', size: 'sm' })}>
          <RefreshCw size={13} /> Try again
        </button>
      </Panel>
    );
  }

  if (!data) return null;

  const filteredJobs = data.jobs_logs.filter((job) => {
    if (filterProvider !== 'ALL' && job.provider !== filterProvider) return false;
    if (filterStatus !== 'ALL' && job.status !== filterStatus) return false;
    return true;
  });

  const budgetTone: Tone = data.budget_pct > 80 ? 'neg' : data.budget_pct > 50 ? 'warn' : 'pos';

  return (
    <div className="mx-auto max-w-[1240px] space-y-6 pb-16">
      {/* Header */}
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium leading-[34px] tracking-[-0.02em]">System analytics</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">Data sync tasks, upcoming schedules and credit spend.</p>
        </div>
        <button type="button" onClick={fetchAnalytics} disabled={isLoading} title="Refresh data" aria-label="Refresh data" className={cx(buttonClass(), 'w-10 px-0')}>
          <RefreshCw size={16} className={cx(isLoading && 'animate-spin text-[var(--accent)]')} />
        </button>
      </header>

      {/* Budget and stats */}
      <div className="grid gap-3.5 lg:grid-cols-4">
        <Panel className="space-y-4 lg:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-[var(--muted)]">API budget used (last 24h)</p>
              <p className="mt-2 text-4xl font-medium tracking-[-0.03em] tabular-nums">
                ${data.budget_used_24h.toFixed(4)}{' '}
                <span className="text-base font-normal text-[var(--muted)]">/ ${data.budget_cap.toFixed(2)}</span>
              </p>
            </div>
            <Pill tone={budgetTone}>{data.budget_pct}% of cap</Pill>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-hover)]" role="progressbar" aria-valuenow={Math.min(data.budget_pct, 100)} aria-valuemin={0} aria-valuemax={100}>
            <div style={{ width: `${Math.min(data.budget_pct, 100)}%` }} className={cx('h-full rounded-full transition-all duration-500', BAR[budgetTone])} />
          </div>
          <p className="text-[13px] text-[var(--muted)]">The daily cap protects against runaway Celery retries or polling loops.</p>
        </Panel>

        <Panel>
          <div className="flex items-center gap-2 text-sm text-[var(--muted)]"><Cpu size={16} /> Active post pollers</div>
          <div className="mt-3.5 text-4xl font-medium tracking-[-0.03em] tabular-nums">{data.overall_stats.total_monitoring_posts}</div>
          <p className="mt-1.5 text-[13px] text-[var(--muted)]">Posts scheduled for decaying sentiment checks.</p>
        </Panel>

        <Panel>
          <p className="text-sm text-[var(--muted)]">Sync runs</p>
          <div className="mt-3.5 grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-[13px] text-[var(--muted)]"><CheckCircle size={14} className="text-[var(--pos)]" /> Success</div>
              <div className="mt-1 text-3xl font-medium tabular-nums">{data.overall_stats.total_completed_jobs}</div>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-[13px] text-[var(--muted)]"><XCircle size={14} className="text-[var(--neg)]" /> Failed</div>
              <div className="mt-1 text-3xl font-medium tabular-nums">{data.overall_stats.total_failed_jobs}</div>
            </div>
          </div>
        </Panel>
      </div>

      {/* Schedules + logs */}
      <div className="grid gap-3.5 lg:grid-cols-3">
        <Panel className="flex max-h-[600px] flex-col lg:col-span-1">
          <PanelHeader title="Active schedules" subtitle="Next automated polling queries" />
          <div className="-mr-1 flex-1 divide-y divide-[var(--line)] overflow-y-auto pr-1">
            {data.active_schedules.length === 0 ? (
              <p className="py-10 text-center text-sm text-[var(--muted)]">No posts are being monitored.</p>
            ) : (
              data.active_schedules.map((s, i) => (
                <div key={s.id} className={cx('space-y-1.5 py-3.5', i === 0 && 'pt-0')}>
                  <div className="flex items-center justify-between gap-2 text-sm font-medium">
                    <span className="truncate">{s.creator}</span>
                    <Pill>{s.platform}</Pill>
                  </div>
                  <a href={s.post_url} target="_blank" rel="noreferrer" className="block truncate text-xs text-[var(--accent-text)] hover:underline">{s.post_url}</a>
                  <div className="flex justify-between text-xs text-[var(--muted)]">
                    <span>Last: {time(s.last_fetched_at, 'Never')}</span>
                    <span className="flex items-center gap-1.5 font-medium text-[var(--text)]"><Clock size={12} /> Next: {time(s.next_poll_at, 'Pending')}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </Panel>

        <Panel className="flex max-h-[600px] flex-col lg:col-span-2">
          <PanelHeader
            title="Sync run logs"
            subtitle="Recent API fetch requests"
            action={
              <div className="flex items-center gap-2">
                <Select value={filterProvider} onChange={setFilterProvider} options={PROVIDERS} size="sm" align="right" />
                <Select value={filterStatus} onChange={setFilterStatus} options={STATUSES} size="sm" align="right" />
              </div>
            }
          />
          <div className="flex-1 overflow-auto rounded-xl border border-[var(--line)]">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="bg-[var(--surface-hover)] text-[var(--muted)]">
                  <th className="px-3 py-2.5 font-normal">Time</th>
                  <th className="px-3 py-2.5 font-normal">Target</th>
                  <th className="px-3 py-2.5 font-normal">Provider</th>
                  <th className="px-3 py-2.5 text-right font-normal">Cost</th>
                  <th className="px-3 py-2.5 text-center font-normal">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredJobs.length === 0 ? (
                  <tr><td colSpan={5} className="py-8 text-center text-[var(--muted)]">No matching sync logs.</td></tr>
                ) : (
                  filteredJobs.map((job) => (
                    <tr key={job.id} className="border-t border-[var(--line)] transition-colors hover:bg-[var(--surface-hover)]">
                      <td className="whitespace-nowrap px-3 py-2.5 text-[var(--muted)]">
                        {new Date(job.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="max-w-[160px] truncate px-3 py-2.5 font-medium" title={job.entity_name}>{job.entity_name}</td>
                      <td className="px-3 py-2.5 text-[var(--muted)]">{job.provider}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-[var(--muted)]">${job.cost_credits.toFixed(4)}</td>
                      <td className="px-3 py-2.5 text-center">
                        <Pill tone={job.status === 'DONE' ? 'pos' : job.status === 'FAIL' ? 'neg' : 'muted'} className={cx(job.status !== 'DONE' && job.status !== 'FAIL' && 'animate-pulse')}>
                          {job.status === 'DONE' ? 'Done' : job.status === 'FAIL' ? 'Failed' : job.status === 'RUNNING' ? 'Running' : job.status}
                        </Pill>
                        {job.error_message && (
                          <div className="mx-auto mt-1 max-w-[140px] truncate text-left text-[11px] text-[var(--neg)]" title={job.error_message}>{job.error_message}</div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}
