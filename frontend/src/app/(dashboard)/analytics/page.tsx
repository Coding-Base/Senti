'use client';

import React, { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { 
  Activity, 
  Cpu, 
  CheckCircle, 
  XCircle, 
  Clock, 
  RefreshCw,
  AlertTriangle
} from 'lucide-react';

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

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterProvider, setFilterProvider] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');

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

  useEffect(() => {
    fetchAnalytics();
  }, []);

  if (isLoading && !data) {
    return (
      <div className="flex items-center justify-center py-20 text-brand-muted gap-2">
        <RefreshCw className="animate-spin text-brand-primary" size={18} />
        <span>Loading system performance metrics...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-center bg-brand-card border border-brand-border rounded-2xl max-w-xl mx-auto space-y-4">
        <AlertTriangle className="mx-auto text-sentiment-neg" size={32} />
        <h3 className="font-bold text-brand-text">Failed to Synchronize Metrics</h3>
        <p className="text-sm text-brand-muted">{error}</p>
        <button 
          onClick={fetchAnalytics}
          className="px-4 py-2 bg-brand-primary text-black font-bold rounded-lg text-xs hover:bg-opacity-95 transition-all inline-flex items-center gap-1.5"
        >
          <RefreshCw size={13} /> Try Again
        </button>
      </div>
    );
  }

  if (!data) return null;

  // Filter logs
  const filteredJobs = data.jobs_logs.filter(job => {
    if (filterProvider !== 'ALL' && job.provider !== filterProvider) return false;
    if (filterStatus !== 'ALL' && job.status !== filterStatus) return false;
    return true;
  });

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-brand-text flex items-center gap-2">
            <Activity className="text-brand-primary" /> System Performance & Budgets
          </h1>
          <p className="text-sm text-brand-muted mt-1">
            Real-time tracking of scraping tasks, next schedules, and credit spend efficiency.
          </p>
        </div>
        <button
          onClick={fetchAnalytics}
          disabled={isLoading}
          className="p-2.5 bg-brand-card hover:bg-brand-border border border-brand-border rounded-xl text-brand-text transition-all hover:scale-105"
          title="Refresh Data"
        >
          <RefreshCw size={16} className={isLoading ? 'animate-spin text-brand-primary' : ''} />
        </button>
      </div>

      {/* Top Credit & Stats Row */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Credit Consumption Tracker */}
        <Card className="lg:col-span-2 space-y-4">
          <div className="flex justify-between items-start">
            <div>
              <h3 className="text-xs font-bold text-brand-muted uppercase tracking-wider">
                API Budget Consumption (Last 24h)
              </h3>
              <p className="text-2xl font-black text-brand-text mt-1">
                ${data.budget_used_24h.toFixed(4)} <span className="text-sm font-normal text-brand-muted">/ ${data.budget_cap.toFixed(2)}</span>
              </p>
            </div>
            <div className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
              data.budget_pct > 80 ? 'bg-sentiment-neg/20 text-sentiment-neg' : 
              data.budget_pct > 50 ? 'bg-yellow-500/20 text-yellow-500' : 'bg-brand-primary/20 text-brand-primary'
            }`}>
              {data.budget_pct}% Cap Used
            </div>
          </div>
          
          {/* Progress bar */}
          <div className="w-full bg-brand-bg rounded-full h-3.5 border border-brand-border overflow-hidden p-0.5">
            <div 
              style={{ width: `${Math.min(data.budget_pct, 100)}%` }}
              className={`h-full rounded-full transition-all duration-500 ${
                data.budget_pct > 80 ? 'bg-sentiment-neg' : 
                data.budget_pct > 50 ? 'bg-yellow-500' : 'bg-brand-primary'
              }`}
            />
          </div>
          <p className="text-xxs text-brand-muted">
            Daily Budget Cap protects against run-away Celery retries or scraper loops.
          </p>
        </Card>

        {/* Total Monitoring Posts */}
        <Card className="space-y-2">
          <div className="text-xxs uppercase tracking-wider text-brand-muted font-bold flex items-center gap-1">
            <Cpu size={12} className="text-brand-primary" /> Active Post Pollers
          </div>
          <div className="text-3xl font-black text-brand-text pt-1">
            {data.overall_stats.total_monitoring_posts}
          </div>
          <p className="text-xxs text-brand-muted">
            Posts currently scheduled for decaying sentiment checks.
          </p>
        </Card>

        {/* Scraper Jobs Stats */}
        <Card className="space-y-3">
          <h3 className="text-xxs uppercase tracking-wider text-brand-muted font-bold">
            Scraper Run Success Ratio
          </h3>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="p-2 bg-brand-bg rounded-lg border border-brand-border flex items-center gap-2">
              <CheckCircle className="text-brand-primary" size={14} />
              <div>
                <div className="text-xs font-bold text-brand-text">{data.overall_stats.total_completed_jobs}</div>
                <div className="text-[9px] text-brand-muted uppercase font-bold">Success</div>
              </div>
            </div>
            <div className="p-2 bg-brand-bg rounded-lg border border-brand-border flex items-center gap-2">
              <XCircle className="text-sentiment-neg" size={14} />
              <div>
                <div className="text-xs font-bold text-brand-text">{data.overall_stats.total_failed_jobs}</div>
                <div className="text-[9px] text-brand-muted uppercase font-bold">Failed</div>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Main Grid: Active Schedules vs Scraper Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Active Schedules (1/3 width) */}
        <Card className="lg:col-span-1 space-y-4 flex flex-col max-h-[600px]">
          <div>
            <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider text-brand-muted flex items-center gap-1.5">
              <Clock size={14} className="text-brand-primary" /> Active Schedules
            </h3>
            <p className="text-[11px] text-brand-muted mt-0.5">
              Monitored posts next automated scraper query schedules.
            </p>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 pr-1 divide-y divide-brand-border/40">
            {data.active_schedules.length === 0 ? (
              <div className="text-xs text-brand-muted text-center py-10">
                No posts are currently being monitored.
              </div>
            ) : (
              data.active_schedules.map((sched, idx) => (
                <div key={sched.id} className={`pt-3 ${idx === 0 ? 'pt-0' : ''} space-y-1.5`}>
                  <div className="flex justify-between items-center text-xxs font-bold text-brand-text">
                    <span className="truncate max-w-[150px]">{sched.creator}</span>
                    <span className="bg-brand-border px-1.5 py-0.5 rounded text-[9px]">
                      {sched.platform}
                    </span>
                  </div>
                  <a 
                    href={sched.post_url}
                    target="_blank" 
                    rel="noreferrer"
                    className="text-[10px] text-brand-primary hover:underline truncate block"
                  >
                    {sched.post_url}
                  </a>
                  <div className="flex justify-between text-[10px] text-brand-muted pt-0.5">
                    <span>
                      Last: {sched.last_fetched_at ? new Date(sched.last_fetched_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Never'}
                    </span>
                    <span className="text-brand-text font-semibold flex items-center gap-1">
                      <Clock size={9} /> Next: {sched.next_poll_at ? new Date(sched.next_poll_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Pending'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Scraper Logs List (2/3 width) */}
        <Card className="lg:col-span-2 space-y-4 flex flex-col max-h-[600px]">
          <div className="flex flex-wrap justify-between items-center gap-4">
            <div>
              <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider text-brand-muted">
                Scraper Run Logs
              </h3>
              <p className="text-[11px] text-brand-muted mt-0.5">
                Audit trail of recent API scraper requests.
              </p>
            </div>
            
            {/* Filters */}
            <div className="flex items-center gap-3">
              <select
                value={filterProvider}
                onChange={(e) => setFilterProvider(e.target.value)}
                className="bg-brand-bg border border-brand-border rounded-lg text-xxs px-2 py-1 text-brand-text font-bold"
              >
                <option value="ALL">All Providers</option>
                <option value="APIFY">Apify</option>
                <option value="SOCIALDATA">SocialData</option>
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="bg-brand-bg border border-brand-border rounded-lg text-xxs px-2 py-1 text-brand-text font-bold"
              >
                <option value="ALL">All Status</option>
                <option value="DONE">Done</option>
                <option value="FAIL">Failed</option>
                <option value="RUNNING">Running</option>
              </select>
            </div>
          </div>

          {/* Logs table */}
          <div className="flex-1 overflow-auto border border-brand-border/40 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-brand-bg/50 border-b border-brand-border text-brand-muted font-bold">
                  <th className="py-2.5 px-3">Time</th>
                  <th className="py-2.5 px-3">Target</th>
                  <th className="py-2.5 px-3">Provider</th>
                  <th className="py-2.5 px-3 text-right">Cost</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border/20">
                {filteredJobs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-brand-muted">
                      No matching scraper jobs logs found.
                    </td>
                  </tr>
                ) : (
                  filteredJobs.map((job) => (
                    <tr key={job.id} className="hover:bg-white/[0.01] transition-colors">
                      <td className="py-2.5 px-3 text-brand-muted text-xxs whitespace-nowrap">
                        {new Date(job.created_at).toLocaleString([], {month: 'short', day: 'numeric', hour: '2-digit', minute:'2-digit'})}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-brand-text max-w-[160px] truncate" title={job.entity_name}>
                        {job.entity_name}
                      </td>
                      <td className="py-2.5 px-3 text-brand-muted text-xxs">
                        {job.provider}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-brand-muted text-xxs">
                        ${job.cost_credits.toFixed(4)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-flex px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                          job.status === 'DONE' ? 'bg-brand-primary/10 text-brand-primary' :
                          job.status === 'FAIL' ? 'bg-sentiment-neg/10 text-sentiment-neg' :
                          'bg-brand-border/20 text-brand-muted animate-pulse'
                        }`}>
                          {job.status}
                        </span>
                        {job.error_message && (
                          <div className="text-[9px] text-sentiment-neg text-left mt-0.5 truncate max-w-[120px] mx-auto" title={job.error_message}>
                            {job.error_message}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

      </div>
    </div>
  );
}
