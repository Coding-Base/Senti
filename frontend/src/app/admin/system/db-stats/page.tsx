'use client';

import React, { useState, useEffect } from 'react';
import {
  Database,
  RefreshCw,
  Table,
  HardDrive,
  Layers,
} from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { useAdminThemeStore } from '@/stores/adminThemeStore';

export default function AdminDatabaseStatsPage() {
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [stats, setStats] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadStats = async () => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const data = await adminApi.get('/system/db-stats/');
      setStats(data);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to fetch database statistics.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const domains = [
    { key: 'accounts', title: 'Accounts & Tenants', icon: HardDrive },
    { key: 'campaigns', title: 'Campaign Deliverables', icon: Layers },
    { key: 'influencers', title: 'Creators & Scrapers', icon: Table },
    { key: 'sentiment', title: 'NLP Ingested Comments', icon: Database },
    { key: 'scoring', title: 'Calculated Historical Scores', icon: Database },
    { key: 'reports', title: 'Generated Reports', icon: HardDrive },
    { key: 'admin', title: 'Operations & Audit Records', icon: HardDrive },
  ];

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5 border-slate-200 dark:border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
            <Database className="text-amber-500" size={24} /> Database Entity Statistics
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Global table row counts and entity growth metrics across PostgreSQL tables.
          </p>
        </div>

        <button
          onClick={loadStats}
          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
            isDark
              ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <RefreshCw size={13} className={isLoading ? 'animate-spin text-amber-500' : ''} />
          <span>Recalculate Table Rows</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {isLoading ? (
        <div className="text-center py-20 text-slate-500 font-bold text-xs">
          Scanning PostgreSQL catalog...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {domains.map((dom) => {
            const tableData = stats?.[dom.key] || {};
            const Icon = dom.icon;

            return (
              <div
                key={dom.key}
                className={`p-5 rounded-2xl border flex flex-col justify-between ${
                  isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-white/[0.06] mb-3">
                    <Icon size={16} className="text-amber-400" />
                    <span className="text-xs font-black uppercase tracking-wider">{dom.title}</span>
                  </div>

                  <div className="space-y-2.5">
                    {Object.entries(tableData).map(([tableName, count]: [string, any]) => (
                      <div key={tableName} className="flex items-center justify-between text-xs">
                        <span className="text-slate-400 capitalize">{tableName.replace(/_/g, ' ')}</span>
                        <span className="font-mono font-bold text-slate-200">
                          {Number(count || 0).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-white/[0.04] mt-4 flex items-center justify-between text-[10px] text-slate-500 font-mono">
                  <span>Namespace</span>
                  <span>apps.{dom.key}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
