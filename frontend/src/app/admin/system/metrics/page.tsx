'use client';

import React, { useState, useEffect } from 'react';
import {
  Activity,
  Cpu,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  Clock,
  Layers,
  Database,
  BarChart3,
  Server,
  Zap,
} from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { useAdminThemeStore } from '@/stores/adminThemeStore';

interface TaskMetric {
  queue: string;
  total: number;
  success: number;
  failure: number;
  retried: number;
  revoked: number;
  avg_duration_s: number;
  total_duration_s: number;
  executions: number;
}

interface CeleryMetricsResponse {
  tasks: Record<string, TaskMetric>;
  active_by_queue: Record<string, number>;
  queue_depths: Record<string, number>;
  workers_online: number;
  active_workers: string[];
  timestamp: string;
}

interface PerformanceMetricsResponse {
  http: {
    total_requests: number;
    by_method: Record<string, number>;
    by_status: Record<string, number>;
    avg_latency_s: number;
  };
  database: {
    total_queries: number;
    errors: number;
  };
  timestamp: string;
}

export default function AdminMetricsPage() {
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [celeryMetrics, setCeleryMetrics] = useState<CeleryMetricsResponse | null>(null);
  const [perfMetrics, setPerfMetrics] = useState<PerformanceMetricsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadMetrics = async () => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const [celeryData, perfData] = await Promise.all([
        adminApi.get<CeleryMetricsResponse>('/system/celery-metrics/'),
        adminApi.get<PerformanceMetricsResponse>('/system/performance/'),
      ]);
      setCeleryMetrics(celeryData);
      setPerfMetrics(perfData);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to fetch Prometheus telemetry metrics.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadMetrics();
    const interval = setInterval(loadMetrics, 10000); // 10s auto-refresh
    return () => clearInterval(interval);
  }, []);

  const taskEntries = Object.entries(celeryMetrics?.tasks || {});
  const totalExecutions = taskEntries.reduce((acc, [, t]) => acc + t.total, 0);
  const totalFailures = taskEntries.reduce((acc, [, t]) => acc + t.failure, 0);
  const overallSuccessRate =
    totalExecutions > 0 ? (((totalExecutions - totalFailures) / totalExecutions) * 100).toFixed(1) : '100.0';

  return (
    <div className="space-y-8 font-sans pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5 border-slate-200 dark:border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
            <BarChart3 className="text-amber-500" size={24} /> Celery & Prometheus Metrics
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Real-time runtime telemetry for Celery task latency, error rates, queue depths, and Django request performance.
          </p>
        </div>

        <button
          onClick={loadMetrics}
          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
            isDark
              ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <RefreshCw size={13} className={isLoading ? 'animate-spin text-amber-500' : ''} />
          <span>Refresh Metrics</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {/* Top Level Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          className={`p-5 rounded-2xl border ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Workers Online</span>
            <Cpu size={16} className="text-amber-400" />
          </div>
          <div className="text-2xl font-black font-mono text-amber-400">
            {celeryMetrics?.workers_online ?? 0}
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">
            {celeryMetrics?.active_workers?.length
              ? `${celeryMetrics.active_workers.length} nodes connected`
              : 'No active node ping'}
          </span>
        </div>

        <div
          className={`p-5 rounded-2xl border ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Task Success Rate</span>
            <CheckCircle size={16} className="text-emerald-400" />
          </div>
          <div className="text-2xl font-black font-mono text-emerald-400">
            {overallSuccessRate}%
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">
            {totalExecutions} total tasks run ({totalFailures} failures)
          </span>
        </div>

        <div
          className={`p-5 rounded-2xl border ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">HTTP Avg Latency</span>
            <Clock size={16} className="text-indigo-400" />
          </div>
          <div className="text-2xl font-black font-mono text-indigo-400">
            {perfMetrics?.http?.avg_latency_s ? `${(perfMetrics.http.avg_latency_s * 1000).toFixed(0)} ms` : '0 ms'}
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">
            {perfMetrics?.http?.total_requests ?? 0} requests recorded
          </span>
        </div>

        <div
          className={`p-5 rounded-2xl border ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Database Queries</span>
            <Database size={16} className="text-sky-400" />
          </div>
          <div className="text-2xl font-black font-mono text-sky-400">
            {perfMetrics?.database?.total_queries ?? 0}
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">
            {perfMetrics?.database?.errors ?? 0} query errors
          </span>
        </div>
      </div>

      {/* Queue Depths & In-Flight Tasks */}
      <div
        className={`p-6 rounded-2xl border ${
          isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-black uppercase tracking-wider flex items-center gap-2">
            <Layers size={14} className="text-amber-400" /> Queue Depths & In-Flight Activity
          </span>
          <span className="text-[10px] text-slate-500 font-mono">Real-time Redis Broker Inspect</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {['fetch', 'sentiment', 'scoring', 'reports', 'scheduled'].map((qName) => {
            const depth = celeryMetrics?.queue_depths?.[qName] ?? 0;
            const inFlight = celeryMetrics?.active_by_queue?.[qName] ?? 0;
            const qTasks = Object.values(celeryMetrics?.tasks || {}).filter(t => t.queue === qName);
            const processed = qTasks.reduce((sum, t) => sum + (t.total || 0), 0);
            return (
              <div
                key={qName}
                className={`p-4 rounded-xl border flex flex-col justify-between ${
                  isDark ? 'bg-white/[0.02] border-white/[0.06]' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-xs font-bold text-amber-400 uppercase">Q: {qName}</span>
                    <span
                      className={`w-2 h-2 rounded-full ${
                        inFlight > 0 ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'
                      }`}
                    />
                  </div>
                  <div className={`text-lg font-black font-mono mt-1 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                    {inFlight} <span className="text-[10px] text-slate-500 font-sans font-normal">active</span>
                  </div>
                </div>
                <div className="space-y-1 mt-2 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
                  <div className="text-[10px] text-slate-400 font-mono flex justify-between">
                    <span>{qName === 'scheduled' ? 'Scheduled:' : 'Queued:'}</span>
                    <span className={`font-bold ${depth > 0 ? 'text-amber-400' : ''}`}>{depth}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono flex justify-between">
                    <span>Processed:</span>
                    <span className="font-bold text-emerald-400">{processed}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Task Performance Analysis Table */}
      <div
        className={`rounded-2xl border overflow-hidden ${
          isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
        }`}
      >
        <div className="p-6 border-b border-slate-100 dark:border-white/[0.06] flex items-center justify-between">
          <div>
            <span className="text-xs font-black uppercase tracking-wider block">
              Celery Task Execution & Latency Telemetry
            </span>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Instrumented via Prometheus signal handlers observing runtime durations and state transitions.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead
              className={`border-b ${
                isDark ? 'bg-white/[0.02] border-white/[0.06] text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              <tr>
                <th className="py-3 px-4 font-bold">Task Identifier</th>
                <th className="py-3 px-4 font-bold">Queue</th>
                <th className="py-3 px-4 font-bold">Executions</th>
                <th className="py-3 px-4 font-bold">Success</th>
                <th className="py-3 px-4 font-bold">Failures</th>
                <th className="py-3 px-4 font-bold">Retries</th>
                <th className="py-3 px-4 font-bold">Avg Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {taskEntries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 text-xs">
                    No task executions recorded since server restart. Tasks will register automatically as they run.
                  </td>
                </tr>
              ) : (
                [...taskEntries]
                  .sort((a, b) => b[1].total - a[1].total)
                  .map(([name, data]) => {
                    const shortName = name.replace(/^tasks\./, '');
                    return (
                      <tr
                        key={name}
                        className={isDark ? 'hover:bg-white/[0.02]' : 'hover:bg-slate-50'}
                      >
                        <td className={`py-3.5 px-4 font-mono font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          {shortName}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                            {data.queue}
                          </span>
                        </td>
                        <td className={`py-3.5 px-4 font-mono font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                          {data.total}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-emerald-400">
                          {data.success}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-rose-400">
                          {data.failure}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-400">
                          {data.retried}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-amber-300 font-bold">
                          {data.avg_duration_s > 0 ? `${data.avg_duration_s.toFixed(2)}s` : '—'}
                        </td>
                      </tr>
                    );
                  })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
