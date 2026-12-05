'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Clock,
  Sliders,
  Save,
  RefreshCw,
  Info,
  Coins,
  ShieldAlert,
  ArrowLeft,
  CheckCircle,
} from 'lucide-react';
import { useAdminAuthStore } from '@/stores/adminAuthStore';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { adminPollingDefaultsOptions } from '@/hooks/queries/useAdminPolling';
import { useUpdatePollingDefaults } from '@/hooks/mutations/useAdminPollingMutations';

export default function AdminPollingSettingsPage() {
  const { adminUser } = useAdminAuthStore();
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';
  const role = adminUser?.admin_role || 'SUPPORT';
  const isSuperAdmin = role === 'SUPER_ADMIN';
  const canView = role === 'SUPER_ADMIN' || role === 'DEVELOPER';

  const {
    data: defaults,
    isLoading,
    isFetching,
    error: fetchError,
    refetch,
  } = useQuery(adminPollingDefaultsOptions(canView));

  const updateMutation = useUpdatePollingDefaults();

  const [activeInterval, setActiveInterval] = useState('2');
  const [t1Max, setT1Max] = useState('24');
  const [t1Int, setT1Int] = useState('2');
  const [t2Max, setT2Max] = useState('72');
  const [t2Int, setT2Int] = useState('6');
  const [t3Max, setT3Max] = useState('168');
  const [t3Int, setT3Int] = useState('24');
  const [isDirty, setIsDirty] = useState(false);

  const [validationError, setValidationError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (defaults && !isDirty) {
      setActiveInterval(String(defaults.active_campaign_poll_interval_hours));
      setT1Max(String(defaults.t1_max_age_hours));
      setT1Int(String(defaults.t1_interval_hours));
      setT2Max(String(defaults.t2_max_age_hours));
      setT2Int(String(defaults.t2_interval_hours));
      setT3Max(String(defaults.t3_max_age_hours));
      setT3Int(String(defaults.t3_interval_hours));
    }
  }, [defaults, isDirty]);

  const markDirty = (setter: React.Dispatch<React.SetStateAction<string>>) => (value: string) => {
    setIsDirty(true);
    setSuccessMsg('');
    setter(value);
  };

  const validateAndParse = () => {
    const raw = [
      { label: 'Active campaign polling interval', v: activeInterval },
      { label: 'Tier 1 max age', v: t1Max },
      { label: 'Tier 1 polling interval', v: t1Int },
      { label: 'Tier 2 max age', v: t2Max },
      { label: 'Tier 2 polling interval', v: t2Int },
      { label: 'Tier 3 max age', v: t3Max },
      { label: 'Tier 3 polling interval', v: t3Int },
    ];
    const parsed: number[] = [];
    for (const item of raw) {
      const n = Number(item.v);
      if (item.v.trim() === '' || !Number.isInteger(n) || n < 1 || n > 8760) {
        return { error: `${item.label} must be a whole number between 1 and 8760 hours.` };
      }
      parsed.push(n);
    }
    const [aInt, t1M, t1I, t2M, t2I, t3M, t3I] = parsed;
    if (t1M >= t2M) {
      return { error: 'Tier 2 max post age must be greater than Tier 1 max post age.' };
    }
    if (t2M >= t3M) {
      return { error: 'Tier 3 max post age must be greater than Tier 2 max post age.' };
    }
    if (t1I > t2I) {
      return { error: 'Tier 2 polling interval must be greater than or equal to Tier 1 polling interval.' };
    }
    if (t2I > t3I) {
      return { error: 'Tier 3 polling interval must be greater than or equal to Tier 2 polling interval.' };
    }
    return {
      values: {
        active_campaign_poll_interval_hours: aInt,
        t1_max_age_hours: t1M,
        t1_interval_hours: t1I,
        t2_max_age_hours: t2M,
        t2_interval_hours: t2I,
        t3_max_age_hours: t3M,
        t3_interval_hours: t3I,
      },
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setValidationError('');
    setSuccessMsg('');

    const result = validateAndParse();
    if ('error' in result && result.error) {
      setValidationError(result.error);
      return;
    }
    if (!result.values) return;

    try {
      await updateMutation.mutateAsync(result.values);
      setIsDirty(false);
      setSuccessMsg(
        'Platform polling settings saved. Active campaign post schedules have been recalculated.'
      );
    } catch (err: any) {
      setValidationError(err?.message || 'Failed to save polling settings.');
    }
  };

  const handleResetDefaults = () => {
    setActiveInterval('2');
    setT1Max('24');
    setT1Int('2');
    setT2Max('72');
    setT2Int('6');
    setT3Max('168');
    setT3Int('24');
    setIsDirty(true);
    setValidationError('');
    setSuccessMsg('');
  };

  const cardClass = `rounded-2xl border p-5 sm:p-6 ${
    isDark
      ? 'bg-[#151e27] border-white/[0.08] text-slate-200'
      : 'bg-white border-slate-200 text-slate-900 shadow-sm'
  }`;

  const inputClass = `w-full rounded-xl border px-3 py-2 text-sm font-mono outline-none transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
    isDark
      ? 'bg-[#0e141b] border-white/[0.1] text-white focus:border-amber-500'
      : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500'
  }`;

  const labelClass = 'block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5';
  const mutedText = 'text-slate-600 dark:text-slate-400';

  if (!canView) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <div className={cardClass}>
          <div className="flex items-start gap-3 text-rose-600 dark:text-rose-400 text-sm">
            <ShieldAlert size={18} className="shrink-0 mt-0.5" />
            <div>
              <h1 className="font-bold">Access Restricted</h1>
              <p className="text-xs mt-1 text-slate-600 dark:text-slate-400">
                Developer or Super Admin privileges are required to view platform polling settings.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-sans max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5 border-slate-200 dark:border-white/[0.08]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              href="/admin/system/polling"
              className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-500 hover:underline"
            >
              <ArrowLeft size={13} /> Polling Queue
            </Link>
          </div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5 text-slate-900 dark:text-white">
            <Sliders className="text-amber-500" size={24} /> Schedule Polling Settings
          </h1>
          <p className={`text-xs font-medium mt-1 ${mutedText}`}>
            Configure platform-wide polling frequencies for active campaign posts and post aging tiers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsDirty(false);
            refetch();
          }}
          disabled={isFetching}
          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer self-start sm:self-auto ${
            isDark
              ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <RefreshCw size={13} className={isFetching ? 'animate-spin text-amber-500' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Role Notice for non-Super Admins */}
      {!isSuperAdmin && (
        <div
          className={`flex items-start gap-3 p-4 rounded-xl border text-xs ${
            isDark
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <ShieldAlert size={16} className="shrink-0 mt-0.5 text-amber-500" />
          <div>
            <p className="font-bold">Read-Only View</p>
            <p className="mt-0.5 opacity-90">
              Only <strong>Super Admins</strong> can modify platform polling schedules. You are viewing the current active configuration.
            </p>
          </div>
        </div>
      )}

      {/* Credit Deduction Callout */}
      <div
        className={`flex items-start gap-3 p-4 rounded-xl border text-xs ${
          isDark
            ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
            : 'bg-emerald-50 border-emerald-200 text-emerald-900'
        }`}
      >
        <Coins size={16} className="shrink-0 mt-0.5 text-emerald-500" />
        <div className="space-y-1">
          <p className="font-bold">Per-Post Credit Deduction Policy</p>
          <p className="opacity-90 leading-relaxed">
            Every scheduled poll deducts <strong>1 credit per post</strong> from the campaign&apos;s workspace owner wallet.
            If a campaign hosts multiple tracked posts (e.g. 5 posts), each poll cycle deducts 5 credits across those posts.
            Failed polls are automatically refunded, and posts are paused if credits reach 0.
          </p>
        </div>
      </div>

      {/* Error / Success / Unsaved Banners */}
      {(fetchError || validationError) && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold">
          {validationError || (fetchError as Error)?.message || 'Failed to load polling settings.'}
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
          <CheckCircle size={15} className="shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {isDirty && !successMsg && (
        <div
          className={`p-3 rounded-xl border text-xs font-medium ${
            isDark
              ? 'bg-amber-500/10 border-amber-500/25 text-amber-300'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          You have unsaved changes. Click <strong>Save Polling Settings</strong> to apply them.
        </div>
      )}

      {isLoading ? (
        <div className={cardClass}>
          <div className={`py-12 flex flex-col items-center justify-center gap-3 text-xs ${mutedText}`}>
            <div className="w-6 h-6 rounded-full border-2 border-amber-500 border-t-transparent animate-spin" />
            <span>Loading platform polling configuration...</span>
          </div>
        </div>
      ) : fetchError && !defaults ? null : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Active Campaign Default Interval */}
          <div className={cardClass}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Clock size={16} className="text-amber-500" />
                  <h2 className="text-sm font-black uppercase tracking-wider">
                    Active Campaign Post Polling Interval
                  </h2>
                </div>
                <p className={`text-xs max-w-xl ${mutedText}`}>
                  All posts belonging to an <strong>ACTIVE</strong> campaign are polled at this interval
                  (default: <strong>2 hours</strong>) and remain monitored until the campaign is stopped or completed.
                </p>
              </div>
              <div className="w-full sm:w-44 shrink-0">
                <label htmlFor="active_campaign_poll_interval_hours" className={labelClass}>
                  Interval (Hours)
                </label>
                <input
                  id="active_campaign_poll_interval_hours"
                  type="number"
                  min={1}
                  max={8760}
                  step={1}
                  disabled={!isSuperAdmin || updateMutation.isPending}
                  value={activeInterval}
                  onChange={(e) => markDirty(setActiveInterval)(e.target.value)}
                  className={inputClass}
                />
                <span className={`text-[11px] mt-1 block ${mutedText}`}>Default: 2h</span>
              </div>
            </div>
          </div>

          {/* Decaying Aging Flow */}
          <div className={`${cardClass} space-y-5`}>
            <div className="border-b pb-4 border-slate-200 dark:border-white/[0.08]">
              <h2 className="text-sm font-black uppercase tracking-wider">
                Post Aging &amp; Decay Tiers
              </h2>
              <p className={`text-xs mt-1 ${mutedText}`}>
                Controls how post age maps to Tiers 1–3 and the polling intervals used for decaying posts.
              </p>
            </div>

            {/* Tier 1 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center border-b pb-4 border-slate-200 dark:border-white/[0.06]">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Tier 1 (Fresh Posts)
                </h3>
                <p className={`text-xs mt-0.5 ${mutedText}`}>
                  Active updates right after publication
                </p>
              </div>
              <div>
                <label htmlFor="t1_max_age_hours" className={labelClass}>
                  Max Post Age (Hours)
                </label>
                <input
                  id="t1_max_age_hours"
                  type="number"
                  min={1}
                  max={8760}
                  step={1}
                  disabled={!isSuperAdmin || updateMutation.isPending}
                  value={t1Max}
                  onChange={(e) => markDirty(setT1Max)(e.target.value)}
                  className={inputClass}
                />
                <span className={`text-[11px] mt-1 block ${mutedText}`}>Default: 24h</span>
              </div>
              <div>
                <label htmlFor="t1_interval_hours" className={labelClass}>
                  Polling Interval (Hours)
                </label>
                <input
                  id="t1_interval_hours"
                  type="number"
                  min={1}
                  max={8760}
                  step={1}
                  disabled={!isSuperAdmin || updateMutation.isPending}
                  value={t1Int}
                  onChange={(e) => markDirty(setT1Int)(e.target.value)}
                  className={inputClass}
                />
                <span className={`text-[11px] mt-1 block ${mutedText}`}>Default: 2h</span>
              </div>
            </div>

            {/* Tier 2 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center border-b pb-4 border-slate-200 dark:border-white/[0.06]">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Tier 2 (Recent Posts)
                </h3>
                <p className={`text-xs mt-0.5 ${mutedText}`}>Slowing activity tracking</p>
              </div>
              <div>
                <label htmlFor="t2_max_age_hours" className={labelClass}>
                  Max Post Age (Hours)
                </label>
                <input
                  id="t2_max_age_hours"
                  type="number"
                  min={1}
                  max={8760}
                  step={1}
                  disabled={!isSuperAdmin || updateMutation.isPending}
                  value={t2Max}
                  onChange={(e) => markDirty(setT2Max)(e.target.value)}
                  className={inputClass}
                />
                <span className={`text-[11px] mt-1 block ${mutedText}`}>Default: 72h</span>
              </div>
              <div>
                <label htmlFor="t2_interval_hours" className={labelClass}>
                  Polling Interval (Hours)
                </label>
                <input
                  id="t2_interval_hours"
                  type="number"
                  min={1}
                  max={8760}
                  step={1}
                  disabled={!isSuperAdmin || updateMutation.isPending}
                  value={t2Int}
                  onChange={(e) => markDirty(setT2Int)(e.target.value)}
                  className={inputClass}
                />
                <span className={`text-[11px] mt-1 block ${mutedText}`}>Default: 6h</span>
              </div>
            </div>

            {/* Tier 3 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center border-b pb-4 border-slate-200 dark:border-white/[0.06]">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Tier 3 (Stable Posts)
                </h3>
                <p className={`text-xs mt-0.5 ${mutedText}`}>Occasional long-term monitoring</p>
              </div>
              <div>
                <label htmlFor="t3_max_age_hours" className={labelClass}>
                  Max Post Age (Hours)
                </label>
                <input
                  id="t3_max_age_hours"
                  type="number"
                  min={1}
                  max={8760}
                  step={1}
                  disabled={!isSuperAdmin || updateMutation.isPending}
                  value={t3Max}
                  onChange={(e) => markDirty(setT3Max)(e.target.value)}
                  className={inputClass}
                />
                <span className={`text-[11px] mt-1 block ${mutedText}`}>Default: 168h</span>
              </div>
              <div>
                <label htmlFor="t3_interval_hours" className={labelClass}>
                  Polling Interval (Hours)
                </label>
                <input
                  id="t3_interval_hours"
                  type="number"
                  min={1}
                  max={8760}
                  step={1}
                  disabled={!isSuperAdmin || updateMutation.isPending}
                  value={t3Int}
                  onChange={(e) => markDirty(setT3Int)(e.target.value)}
                  className={inputClass}
                />
                <span className={`text-[11px] mt-1 block ${mutedText}`}>Default: 24h</span>
              </div>
            </div>

            {/* Tier 4 Info */}
            <div
              className={`flex gap-3 p-3.5 rounded-xl border text-xs ${
                isDark
                  ? 'bg-white/[0.02] border-white/[0.06] text-slate-400'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              <Info size={16} className="text-amber-500 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong className="text-slate-900 dark:text-white">Tier 4 (Archived Status):</strong>{' '}
                Posts on non-active campaigns that exceed the Tier 3 max age limit ({t3Max || 168}h) are automatically
                archived to conserve API limits. Active campaign posts remain in monitoring at the active campaign interval ({activeInterval || 2}h).
              </p>
            </div>

            {/* Footer Metadata + Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
              <div className={`text-[11px] ${mutedText}`}>
                {defaults?.updated_at && (
                  <span>
                    Last updated {new Date(defaults.updated_at).toLocaleString()}
                    {defaults.updated_by_email ? ` by ${defaults.updated_by_email}` : ''}
                  </span>
                )}
              </div>

              {isSuperAdmin && (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={updateMutation.isPending}
                    onClick={handleResetDefaults}
                    className={`px-4 py-2.5 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-60 ${
                      isDark
                        ? 'border-white/[0.1] text-slate-300 hover:bg-white/[0.05]'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Reset to Defaults
                  </button>
                  <button
                    type="submit"
                    disabled={updateMutation.isPending}
                    className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer shadow-md shadow-amber-500/20 disabled:opacity-60"
                  >
                    <Save size={14} />
                    <span>{updateMutation.isPending ? 'Saving...' : 'Save Polling Settings'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
