'use client';

import React from 'react';
import { RefreshCw } from 'lucide-react';
import { EmptyState, Panel, PanelHeader, Pill } from '@/components/ui/kit';
import { DataTable, Metric, TD, TH } from './shared';
import type { CampaignCtx } from './shared';

export function AnalyticsTab({ c }: { c: CampaignCtx }) {
  const { isLoadingAnalytics, analyticsData } = c;

  if (isLoadingAnalytics || !analyticsData) {
    return (
      <div className="flex items-center justify-center gap-2.5 py-20 text-sm text-[var(--muted)]">
        <RefreshCw className="animate-spin text-[var(--accent)]" size={18} /> Compiling campaign analytics and system logs…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <Metric label="API credits used" value={<>{analyticsData.budget_used_24h.toFixed(1)}<span className="ml-1.5 text-sm font-normal text-[var(--muted)]">credits</span></>} sub="Last 24 hours" />
        <Metric label="Completed ingestion tasks" value={analyticsData.overall_stats.total_completed_jobs} sub="Successful API and polling syncs" />
        <Metric label="Monitored deliverables" value={analyticsData.overall_stats.total_monitoring_posts} sub="Scheduled in the background loop" />
      </section>

      <Panel className="p-0">
        <div className="p-5 pb-3"><PanelHeader title="Recent sync and polling logs" subtitle="Audit trail of background worker calls." /></div>
        <DataTable
          empty={analyticsData.jobs_logs.length === 0 ? <EmptyState title="No sync jobs yet" text="Jobs appear here once posts are being monitored." /> : undefined}
          head={<><th className={`${TH} pl-6`}>Job</th><th className={TH}>Provider</th><th className={TH}>Status</th><th className={`${TH} text-right`}>Cost</th><th className={`${TH} pr-6 text-right`}>Time</th></>}
        >
          {analyticsData.jobs_logs.map((job: any) => (
            <tr key={job.id}>
              <td className={`${TD} pl-6 font-medium`}>#{job.id} · {job.entity_name}</td>
              <td className={`${TD} text-[var(--muted)]`}>{job.provider || 'Apify / Basic'}</td>
              <td className={TD}><Pill tone={job.status === 'DONE' ? 'pos' : job.status === 'FAIL' ? 'neg' : 'muted'}>{job.status === 'DONE' ? 'Done' : job.status === 'FAIL' ? 'Failed' : job.status}</Pill></td>
              <td className={`${TD} text-right`}>{job.cost_credits.toFixed(1)} cr</td>
              <td className={`${TD} pr-6 text-right text-[var(--muted)]`}>{job.created_at ? new Date(job.created_at).toLocaleTimeString() : 'Recent'}</td>
            </tr>
          ))}
        </DataTable>
      </Panel>
    </div>
  );
}
