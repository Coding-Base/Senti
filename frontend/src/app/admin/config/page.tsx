'use client';

import React, { useState, useEffect } from 'react';
import {
  Sliders,
  RefreshCw,
  Plus,
  CheckCircle,
  XCircle,
  Key,
  Shield,
  Save,
} from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { useAdminAuthStore } from '@/stores/adminAuthStore';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { SystemConfig } from '@/lib/types';

export default function AdminConfigPage() {
  const { adminUser } = useAdminAuthStore();
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [configs, setConfigs] = useState<SystemConfig[]>([]);
  const [envInfo, setEnvInfo] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // New config state
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [newType, setNewType] = useState<'string' | 'int' | 'float' | 'bool' | 'json'>('string');
  const [newDesc, setNewDesc] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const isSuperAdmin = adminUser?.admin_role === 'SUPER_ADMIN';

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const [configsData, envData] = await Promise.all([
        adminApi.get<SystemConfig[]>('/configs/'),
        adminApi.get<any>('/system/environment/'),
      ]);
      setConfigs(Array.isArray(configsData) ? configsData : (configsData as any).results || []);
      setEnvInfo(envData);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load system settings.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKey.trim()) return;

    try {
      await adminApi.post('/configs/', {
        key: newKey.trim(),
        value: newValue,
        value_type: newType,
        description: newDesc,
      });
      setSuccessMsg(`Config '${newKey}' created successfully.`);
      setNewKey('');
      setNewValue('');
      setNewDesc('');
      setIsAdding(false);
      loadData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create system config.');
    }
  };

  const handleUpdateConfig = async (id: number, val: string) => {
    try {
      await adminApi.patch(`/configs/${id}/`, { value: val });
      setSuccessMsg('Setting updated successfully.');
      loadData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update setting.');
    }
  };

  return (
    <div className="space-y-8 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5 border-slate-200 dark:border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
            <Sliders className="text-amber-400" size={24} /> Runtime System Configurations
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Dynamic runtime threshold overrides, scraping budget policies, and API provider secret indicators.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {isSuperAdmin && (
            <button
              onClick={() => setIsAdding(!isAdding)}
              className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-md shadow-amber-500/20"
            >
              <Plus size={14} /> Add System Variable
            </button>
          )}

          <button
            onClick={loadData}
            className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
              isDark
                ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <RefreshCw size={13} className={isLoading ? 'animate-spin text-amber-500' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
          {successMsg}
        </div>
      )}

      {/* Add Config Form Modal / Accordion */}
      {isAdding && (
        <form
          onSubmit={handleCreateConfig}
          className={`p-5 rounded-2xl border space-y-4 ${
            isDark ? 'bg-[#0E1017] border-amber-500/30' : 'bg-amber-50/50 border-amber-200'
          }`}
        >
          <span className="text-xs font-black uppercase tracking-wider block">Add Runtime Variable</span>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Key Name *</label>
              <input
                type="text"
                required
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="e.g. DAILY_SCRAPER_TIMEOUT_SECONDS"
                className="w-full text-xs rounded-xl p-2.5 border bg-white dark:bg-black/20 border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white font-mono"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Value Type</label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as any)}
                className="w-full text-xs rounded-xl p-2.5 border bg-white dark:bg-black/20 border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white font-mono"
              >
                <option value="string">String</option>
                <option value="int">Integer</option>
                <option value="float">Float</option>
                <option value="bool">Boolean</option>
                <option value="json">JSON</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Initial Value *</label>
              <input
                type="text"
                required
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                placeholder="Value..."
                className="w-full text-xs rounded-xl p-2.5 border bg-white dark:bg-black/20 border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white font-mono"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Description / Notes</label>
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="What this variable governs..."
              className="w-full text-xs rounded-xl p-2.5 border bg-white dark:bg-black/20 border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3 py-1.5 rounded-lg border border-white/[0.08] text-xs font-bold text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-900 text-xs font-black"
            >
              Save Variable
            </button>
          </div>
        </form>
      )}

      {/* Environment Secret Status Grid */}
      <div
        className={`p-6 rounded-2xl border ${
          isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
        }`}
      >
        <span className="text-xs font-black uppercase tracking-wider block mb-4">
          API Provider & Key Configuration Status
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { name: 'Apify API Scraper Token', set: envInfo?.integrations?.apify_configured },
            { name: 'SocialData Twitter Scraper Key', set: envInfo?.integrations?.socialdata_configured },
            { name: 'DeepSeek LLM Secret Token', set: envInfo?.integrations?.deepseek_configured },
          ].map((item, idx) => (
            <div
              key={idx}
              className={`p-4 rounded-xl border flex items-center justify-between ${
                isDark ? 'bg-white/[0.02] border-white/[0.06]' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div>
                <span className="text-xs font-bold block">{item.name}</span>
                <span className="text-[10px] text-slate-500 font-mono">
                  {item.set ? 'Configured in .env' : 'Unset / Mock Fallback'}
                </span>
              </div>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded border ${
                  item.set
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                }`}
              >
                {item.set ? <CheckCircle size={11} /> : <XCircle size={11} />}
                {item.set ? 'Set' : 'Missing'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Runtime Configs Table */}
      <div
        className={`rounded-2xl border overflow-hidden ${
          isDark ? 'bg-[#0D0F16] border-white/[0.08]' : 'bg-white border-slate-200'
        }`}
      >
        <div className="p-4 border-b border-slate-100 dark:border-white/[0.06] flex items-center justify-between">
          <span className="text-xs font-black uppercase tracking-wider">Active System Configs ({configs.length})</span>
        </div>

        <div className="divide-y divide-white/[0.04]">
          {configs.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-xs">
              No custom runtime configs registered. System operating on default Django settings.
            </div>
          ) : (
            configs.map((c) => (
              <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-black text-amber-400">{c.key}</span>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 uppercase">
                      {c.value_type}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">{c.description || 'No description provided.'}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="text"
                    defaultValue={c.value}
                    onBlur={(e) => {
                      if (e.target.value !== c.value) {
                        handleUpdateConfig(c.id, e.target.value);
                      }
                    }}
                    disabled={!isSuperAdmin}
                    className="text-xs font-mono font-bold px-3 py-1.5 rounded-lg border bg-white dark:bg-black/20 border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white focus:border-amber-500"
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
