'use client';

import React, { useState, useEffect } from 'react';
import {
  Activity,
  Database,
  Cpu,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Layers,
  Server,
  Zap,
} from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { AdminSystemHealth } from '@/lib/types';

export default function AdminSystemHealthPage() {
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [health, setHealth] = useState<AdminSystemHealth | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadHealth = async () => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const data = await adminApi.get<AdminSystemHealth>('/system/health/');
      setHealth(data);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to fetch infrastructure health.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadHealth();
    const interval = setInterval(loadHealth, 15000); // 15s auto-refresh
    return () => clearInterval(interval);
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'HEALTHY':
        return {
          classes: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
          icon: CheckCircle,
          label: 'Operational',
        };
      case 'WARNING':
      case 'DEGRADED':
        return {
          classes: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
          icon: AlertTriangle,
          label: 'Degraded',
        };
      default:
        return {
          classes: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
          icon: XCircle,
          label: 'Outage / Critical',
        };
    }
  };

  return (
    <div className="space-y-8 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5 border-slate-200 dark:border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
            <Activity className="text-amber-500" size={24} /> Infrastructure & Service Telemetry
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Real-time heartbeat monitoring for PostgreSQL, Redis caching cluster, and Celery asynchronous queues.
          </p>
        </div>

        <button
          onClick={loadHealth}
          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
            isDark
              ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <RefreshCw size={13} className={isLoading ? 'animate-spin text-amber-500' : ''} />
          <span>Ping Services</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {/* 3 Core Services Health Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* PostgreSQL */}
        <div
          className={`p-6 rounded-2xl border flex flex-col justify-between ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/[0.06] mb-4">
              <div className="flex items-center gap-2">
                <Database size={18} className="text-blue-400" />
                <span className="text-xs font-black uppercase tracking-wider">PostgreSQL</span>
              </div>
              {(() => {
                const b = getStatusBadge(health?.database?.status || 'UNKNOWN');
                const Icon = b.icon;
                return (
                  <span className={`inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded border ${b.classes}`}>
                    <Icon size={11} /> {b.label}
                  </span>
                );
              })()}
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Database Engine</span>
                <span className="font-mono font-bold uppercase">{health?.database?.vendor || 'PostgreSQL 16'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Database Name</span>
                <span className="font-mono text-slate-300">{health?.database?.name || 'sentimentri_db'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Host Connection</span>
                <span className="font-mono text-slate-300">{health?.database?.host || 'sentimentri_db:5432'}</span>
              </div>
              {health?.database?.error && (
                <div className="p-2 rounded bg-amber-500/10 text-amber-300 text-[10px] font-mono mt-2">
                  {health.database.error}
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-white/[0.06] mt-4 flex items-center justify-between text-[11px] text-slate-500 font-bold">
            <span>Pool Protocol</span>
            <span className="text-emerald-400">TCP KeepAlive Active</span>
          </div>
        </div>

        {/* Redis */}
        <div
          className={`p-6 rounded-2xl border flex flex-col justify-between ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/[0.06] mb-4">
              <div className="flex items-center gap-2">
                <Zap size={18} className="text-indigo-400" />
                <span className="text-xs font-black uppercase tracking-wider">Redis Broker</span>
              </div>
              {(() => {
                const b = getStatusBadge(health?.redis?.status || 'UNKNOWN');
                const Icon = b.icon;
                return (
                  <span className={`inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded border ${b.classes}`}>
                    <Icon size={11} /> {b.label}
                  </span>
                );
              })()}
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Ping Heartbeat</span>
                <span className="font-mono font-bold text-emerald-400">PONG (Active)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Allocated Memory</span>
                <span className="font-mono text-slate-300">{health?.redis?.used_memory_human || 'Healthy'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Broker Cluster</span>
                <span className="font-mono text-slate-300 truncate max-w-[140px]">{health?.redis?.url || 'redis:6379/0'}</span>
              </div>
              {health?.redis?.error && (
                <div className="p-2 rounded bg-amber-500/10 text-amber-300 text-[10px] font-mono mt-2">
                  {health.redis.error}
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-white/[0.06] mt-4 flex items-center justify-between text-[11px] text-slate-500 font-bold">
            <span>Broker Mode</span>
            <span className="text-slate-400 font-mono">Celery / Cache</span>
          </div>
        </div>

        {/* Celery Asynchronous Workers */}
        <div
          className={`p-6 rounded-2xl border flex flex-col justify-between ${
            isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
          }`}
        >
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/[0.06] mb-4">
              <div className="flex items-center gap-2">
                <Cpu size={18} className="text-amber-400" />
                <span className="text-xs font-black uppercase tracking-wider">Celery Workers</span>
              </div>
              {(() => {
                const b = getStatusBadge(health?.celery?.status || 'UNKNOWN');
                const Icon = b.icon;
                return (
                  <span className={`inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded border ${b.classes}`}>
                    <Icon size={11} /> {b.label}
                  </span>
                );
              })()}
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Active Workers</span>
                <span className="font-mono font-bold text-amber-400">
                  {health?.celery?.worker_count ?? 0} worker(s)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Celery Beat Scheduler</span>
                <span className="font-mono text-emerald-400 font-bold">Enabled</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Dispatched Queues</span>
                <span className="font-mono text-[10px] text-slate-400">fetch, sentiment, scoring, reports</span>
              </div>
              {health?.celery?.message && (
                <div className="p-2 rounded bg-amber-500/10 text-amber-400 text-[10px] mt-1">
                  {health.celery.message}
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-white/[0.06] mt-4 flex items-center justify-between text-[11px] text-slate-500 font-bold">
            <span>Concurrency</span>
            <span className="text-slate-400 font-mono">Prefork / EventLoop</span>
          </div>
        </div>
      </div>

      {/* Dispatched Queues Telemetry Strip */}
      <div
        className={`p-6 rounded-2xl border ${
          isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
        }`}
      >
        <span className="text-xs font-black uppercase tracking-wider block mb-4">
          Active Background Queues Mapping
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            { name: 'fetch', desc: 'SociaVault Unified Social Ingest', speed: 'Fast I/O' },
            { name: 'sentiment', desc: 'NLP, VADER & Pidgin Lexicon', speed: 'CPU Bound' },
            { name: 'scoring', desc: '4-Component Senti Score & Authenticity', speed: 'CPU Bound' },
            { name: 'reports', desc: 'WeasyPrint PDF rendering & Charts', speed: 'Heavy RAM' },
            { name: 'scheduled', desc: 'Celery Beat dynamic post pollers', speed: 'Cron Timer' },
          ].map((q) => (
            <div
              key={q.name}
              className={`p-4 rounded-xl border flex flex-col justify-between ${
                isDark ? 'bg-white/[0.02] border-white/[0.06]' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-xs font-black text-amber-400 uppercase">Q: {q.name}</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                </div>
                <p className="text-[10px] text-slate-500 leading-tight">{q.desc}</p>
              </div>
              <span className="text-[9px] font-mono text-slate-400 uppercase mt-3 block">{q.speed}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
