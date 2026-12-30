'use client';

import React, { useEffect, useState } from 'react';
import {
  CreditCard,
  Coins,
  Plus,
  RefreshCw,
  CheckCircle2,
  Archive,
  Edit3,
  Trash2,
  Link2,
  Users,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAdminAuthStore } from '@/stores/adminAuthStore';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { formatCurrency } from '@/lib/currency';
import { StatCard } from '@/components/admin/StatCard';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import {
  useAdminBillingOverview,
  useAdminBillingPlans,
  useAdminBillingTransactions,
  useAdminTopUpConfig,
} from '@/hooks/queries/useAdminBilling';
import {
  PlanPayload,
  useArchiveOrDeleteAdminPlan,
  useCreateAdminPlan,
  useCreateTopUpPack,
  useDeleteTopUpPack,
  useSyncPlanToPaystack,
  useUpdateAdminPlan,
  useUpdateAdminTopUpConfig,
  useUpdateTopUpPack,
} from '@/hooks/mutations/useAdminBillingMutations';
import { AdminSubscriptionPlan, CreditTopUpPack } from '@/lib/types';

function formatNgn(value: string | number | undefined) {
  return Number(value ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function AdminBillingPlansPage() {
  const { adminUser } = useAdminAuthStore();
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';
  const isSuperAdmin =
    adminUser?.admin_role === 'SUPER_ADMIN' || Boolean(adminUser?.is_superuser);

  const { data: overview } = useAdminBillingOverview();
  const {
    data: plans = [],
    isLoading: plansLoading,
    isError: plansError,
    refetch: refetchPlans,
  } = useAdminBillingPlans();
  const {
    data: topupConfig,
    isLoading: topupLoading,
    isError: topupError,
  } = useAdminTopUpConfig();

  const [txPage, setTxPage] = useState(1);
  const [txStatus, setTxStatus] = useState('');
  const [txType, setTxType] = useState('');
  const [txSearch, setTxSearch] = useState('');
  const [debouncedTxSearch, setDebouncedTxSearch] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedTxSearch(txSearch.trim());
      setTxPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [txSearch]);

  const {
    data: txData,
    isLoading: txLoading,
    isError: txError,
  } = useAdminBillingTransactions({
    page: txPage,
    status: txStatus || undefined,
    transaction_type: txType || undefined,
    search: debouncedTxSearch || undefined,
  });

  const createPlan = useCreateAdminPlan();
  const updatePlan = useUpdateAdminPlan();
  const archivePlan = useArchiveOrDeleteAdminPlan();
  const syncPaystack = useSyncPlanToPaystack();
  const updateTopUpConfig = useUpdateAdminTopUpConfig();
  const createPack = useCreateTopUpPack();
  const updatePack = useUpdateTopUpPack();
  const deletePack = useDeleteTopUpPack();

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [planModalError, setPlanModalError] = useState('');
  const [packModalError, setPackModalError] = useState('');

  const [editingPlan, setEditingPlan] = useState<AdminSubscriptionPlan | null>(null);
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [planForm, setPlanForm] = useState<PlanPayload>({
    name: '',
    slug: '',
    description: '',
    price_ngn: '0',
    price_usd: '0',
    currency: 'NGN',
    credits_per_cycle: 5000,
    cycle_days: 30,
    is_free_trial: false,
    is_active: true,
    is_archived: false,
    sort_order: 1,
  });

  const [rateDraft, setRateDraft] = useState<{
    rate_per_credit_kobo: number;
    rate_per_credit_usd_cents: number;
    min_credits: number;
    max_credits: number;
  } | null>(null);

  const [isPackModalOpen, setIsPackModalOpen] = useState(false);
  const [editingPack, setEditingPack] = useState<CreditTopUpPack | null>(null);
  const [packForm, setPackForm] = useState({
    name: '',
    credits: 25,
    amount_ngn: '350',
    amount_usd: '0.25',
    sort_order: 1,
    is_active: true,
  });

  const openCreatePlan = () => {
    setEditingPlan(null);
    setPlanModalError('');
    setPlanForm({
      name: '',
      slug: '',
      description: '',
      price_ngn: '70000',
      price_usd: '50',
      currency: 'NGN',
      credits_per_cycle: 5000,
      cycle_days: 30,
      is_free_trial: false,
      is_active: true,
      is_archived: false,
      sort_order: plans.length + 1,
    });
    setIsPlanModalOpen(true);
  };

  const openEditPlan = (plan: AdminSubscriptionPlan) => {
    setEditingPlan(plan);
    setPlanModalError('');
    setPlanForm({
      name: plan.name,
      slug: plan.slug,
      description: plan.description,
      price_ngn: plan.price_ngn,
      price_usd: plan.price_usd,
      currency: plan.currency,
      credits_per_cycle: plan.credits_per_cycle,
      cycle_days: plan.cycle_days,
      is_free_trial: plan.is_free_trial,
      is_active: plan.is_active,
      is_archived: plan.is_archived,
      sort_order: plan.sort_order,
    });
    setIsPlanModalOpen(true);
  };

  const openCreatePack = () => {
    setEditingPack(null);
    setPackModalError('');
    const defaultCredits = Math.max(25, topupConfig?.min_credits ?? 10);
    const rateKobo = topupConfig?.rate_per_credit_kobo ?? 1400;
    const rateUsdCents = topupConfig?.rate_per_credit_usd_cents ?? 1;
    const defaultAmount = ((defaultCredits * rateKobo) / 100).toFixed(0);
    const defaultUsd = ((defaultCredits * rateUsdCents) / 100).toFixed(2);
    setPackForm({
      name: '',
      credits: defaultCredits,
      amount_ngn: defaultAmount,
      amount_usd: defaultUsd,
      sort_order: (topupConfig?.all_packs?.length ?? 0) + 1,
      is_active: true,
    });
    setIsPackModalOpen(true);
  };

  const openEditPack = (pack: CreditTopUpPack) => {
    setEditingPack(pack);
    setPackModalError('');
    const fallbackUsd = ((pack.credits * (topupConfig?.rate_per_credit_usd_cents ?? 1)) / 100).toFixed(2);
    setPackForm({
      name: pack.name,
      credits: pack.credits,
      amount_ngn: Number(pack.price_ngn || (pack.price_kobo / 100)).toString(),
      amount_usd: pack.price_usd ? Number(pack.price_usd).toFixed(2) : fallbackUsd,
      sort_order: pack.sort_order ?? 0,
      is_active: pack.is_active,
    });
    setIsPackModalOpen(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlanModalError('');
    setFeedback(null);
    try {
      if (editingPlan) {
        const { is_free_trial: _omit, ...updatePayload } = planForm;
        await updatePlan.mutateAsync({ id: editingPlan.id, data: updatePayload });
        setFeedback({ type: 'ok', text: `Plan "${planForm.name}" updated.` });
      } else {
        await createPlan.mutateAsync(planForm);
        setFeedback({ type: 'ok', text: `Plan "${planForm.name}" created.` });
      }
      setIsPlanModalOpen(false);
    } catch (err: any) {
      setPlanModalError(err?.message || 'Failed to save plan.');
    }
  };

  const handleArchivePlan = async (plan: AdminSubscriptionPlan) => {
    if (!window.confirm(`Archive or delete plan "${plan.name}"? Existing subscribers retain history.`)) {
      return;
    }
    setFeedback(null);
    try {
      await archivePlan.mutateAsync(plan.id);
      setFeedback({ type: 'ok', text: `Plan "${plan.name}" archived/removed.` });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to archive plan.' });
    }
  };

  const handleSyncPaystack = async (plan: AdminSubscriptionPlan) => {
    const force = Boolean(plan.paystack_plan_code);
    if (
      force &&
      !window.confirm(
        `Plan "${plan.name}" already has Paystack code ${plan.paystack_plan_code}. Create a new Paystack plan code?`
      )
    ) {
      return;
    }
    setFeedback(null);
    try {
      const updated = await syncPaystack.mutateAsync({ id: plan.id, force });
      setFeedback({
        type: 'ok',
        text: `Synced "${updated.name}" to Paystack (${updated.paystack_plan_code}).`,
      });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Paystack sync failed.' });
    }
  };

  const activeRate = rateDraft ?? {
    rate_per_credit_kobo: topupConfig?.rate_per_credit_kobo ?? 1400,
    rate_per_credit_usd_cents: topupConfig?.rate_per_credit_usd_cents ?? 1,
    min_credits: topupConfig?.min_credits ?? 10,
    max_credits: topupConfig?.max_credits ?? 100000,
  };

  const handleSaveTopUpRate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await updateTopUpConfig.mutateAsync(activeRate);
      setRateDraft(null);
      const deactivated = res.deactivated_packs?.length
        ? ` Deactivated incompatible packs: ${res.deactivated_packs.join(', ')}.`
        : '';
      setFeedback({ type: 'ok', text: `Top-up credit pricing updated.${deactivated}` });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to update top-up config.' });
    }
  };

  const handleSavePack = async (e: React.FormEvent) => {
    e.preventDefault();
    setPackModalError('');
    setFeedback(null);
    const parsedAmount = Number(packForm.amount_ngn);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 100) {
      setPackModalError('NGN amount must be at least ₦100.00 (Paystack minimum floor).');
      return;
    }
    const parsedUsd = packForm.amount_usd.trim() === '' ? null : Number(packForm.amount_usd);
    if (parsedUsd !== null && (!Number.isFinite(parsedUsd) || parsedUsd <= 0)) {
      setPackModalError('USD amount must be greater than $0.00.');
      return;
    }
    try {
      const payload = {
        name: packForm.name.trim(),
        credits: Number(packForm.credits),
        amount_ngn: parsedAmount.toFixed(2),
        amount_usd: parsedUsd !== null ? parsedUsd.toFixed(2) : null,
        sort_order: Number(packForm.sort_order) || 0,
        is_active: packForm.is_active,
      };
      if (editingPack) {
        await updatePack.mutateAsync({ id: editingPack.id, data: payload });
        setFeedback({ type: 'ok', text: `Top-up plan "${payload.name}" updated.` });
      } else {
        await createPack.mutateAsync(payload);
        setFeedback({ type: 'ok', text: `Top-up plan "${payload.name}" created.` });
      }
      setIsPackModalOpen(false);
    } catch (err: any) {
      setPackModalError(err?.message || 'Failed to save top-up plan.');
    }
  };

  const handleTogglePack = async (id: number, currentActive: boolean) => {
    setFeedback(null);
    try {
      await updatePack.mutateAsync({ id, data: { is_active: !currentActive } });
      setFeedback({ type: 'ok', text: `Pack ${!currentActive ? 'activated' : 'hidden'}.` });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to update pack status.' });
    }
  };

  const handleDeletePack = async (id: number, name: string) => {
    if (!window.confirm(`Delete preset pack "${name}"?`)) return;
    setFeedback(null);
    try {
      await deletePack.mutateAsync(id);
      setFeedback({ type: 'ok', text: `Deleted pack "${name}".` });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to delete pack.' });
    }
  };

  const cardSurface = isDark
    ? 'bg-[#0D0F16] border-white/[0.08]'
    : 'bg-white border-slate-200 shadow-xs';

  const floorValid = activeRate.min_credits * activeRate.rate_per_credit_kobo >= 10000;
  const boundsValid =
    activeRate.rate_per_credit_kobo >= 1 &&
    activeRate.min_credits >= 1 &&
    activeRate.max_credits >= activeRate.min_credits;
  const policyValid = floorValid && boundsValid;

  const packsList = topupConfig?.all_packs ?? topupConfig?.packs ?? [];
  const txTotalPages = txData?.total_pages ?? 1;

  return (
    <div className="space-y-8 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5 border-slate-200 dark:border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
            <CreditCard className="text-amber-500" size={24} /> Billing Plans, Top-Ups & Revenue
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold mt-1">
            Configure NGN/USD subscription tiers, sync Paystack plan codes, and manage flexible small-quantity top-up rates.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {isSuperAdmin && (
            <Button onClick={openCreatePlan} className="text-xs font-bold flex items-center gap-1.5">
              <Plus size={14} /> New Subscription Plan
            </Button>
          )}
          <button
            type="button"
            onClick={() => refetchPlans()}
            className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
              isDark
                ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <RefreshCw size={13} className={plansLoading ? 'animate-spin text-amber-500' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold border ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Revenue (NGN)"
          value={`₦${formatNgn(overview?.total_revenue_ngn)}`}
          subtitle={`${overview?.successful_transactions ?? 0} verified payments`}
          icon={TrendingUp}
          accentColor="emerald"
        />
        <StatCard
          title="Active Paid Subscribers"
          value={overview?.active_paid_subscribers ?? 0}
          subtitle={`Sub rev: ₦${formatNgn(overview?.subscription_revenue_ngn)}`}
          icon={Users}
          accentColor="purple"
        />
        <StatCard
          title="Top-Up Revenue (NGN)"
          value={`₦${formatNgn(overview?.topup_revenue_ngn)}`}
          subtitle="Small-quantity micro-packs"
          icon={Coins}
          accentColor="amber"
        />
        <StatCard
          title="Credits In Circulation"
          value={(overview?.total_credits_in_circulation ?? 0).toLocaleString()}
          subtitle="Across all user wallets"
          icon={CheckCircle2}
          accentColor="blue"
        />
      </div>

      <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
        <div className="px-5 py-4 border-b border-slate-200 dark:border-white/[0.06] flex items-center justify-between">
          <h2 className="text-sm font-extrabold">Subscription Plans ({plans.length})</h2>
          <span className="text-[11px] text-slate-500">
            1 Credit = {formatCurrency((topupConfig?.rate_per_credit_kobo ?? 1400) / 100, topupConfig?.currency || 'NGN', 0)}{' '}
            {topupConfig?.currency || 'NGN'} base valuation
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/[0.06] text-[10px] font-black uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Plan</th>
                <th className="py-3 px-4">Price</th>
                <th className="py-3 px-4">Credits / Cycle</th>
                <th className="py-3 px-4">Subscribers</th>
                <th className="py-3 px-4">Paystack Code</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
              {plansLoading ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">
                    Loading subscription plans...
                  </td>
                </tr>
              ) : plansError ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-rose-400">
                    Failed to load subscription plans.
                  </td>
                </tr>
              ) : plans.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500 italic">
                    No subscription plans configured.
                  </td>
                </tr>
              ) : (
                plans.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        {p.name}
                        {p.is_free_trial && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-400 font-bold">
                            TRIAL
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono">{p.slug}</div>
                    </td>
                    <td className="py-3 px-4 font-bold">
                      ₦{formatNgn(p.price_ngn)} / {p.cycle_days}d
                      <div className="text-[10px] text-slate-500">${p.price_usd} USD</div>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-amber-500">
                      {p.credits_per_cycle.toLocaleString()} cr
                    </td>
                    <td className="py-3 px-4 font-mono">{p.subscriber_count}</td>
                    <td className="py-3 px-4">
                      {p.paystack_plan_code ? (
                        <span className="font-mono text-[11px] text-emerald-400">{p.paystack_plan_code}</span>
                      ) : (
                        <span className="text-[11px] text-slate-500 italic">Not synced</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded ${
                          p.is_archived
                            ? 'bg-slate-500/20 text-slate-400'
                            : p.is_active
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-amber-500/15 text-amber-400'
                        }`}
                      >
                        {p.is_archived ? 'Archived' : p.is_active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {isSuperAdmin && (
                        <div className="flex items-center justify-end gap-1.5">
                          {!p.is_free_trial && !p.is_archived && p.is_active && (
                            <button
                              type="button"
                              onClick={() => handleSyncPaystack(p)}
                              disabled={syncPaystack.isPending}
                              className="px-2 py-1 rounded-lg border border-indigo-500/30 bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              title="Create / Sync Plan on Paystack"
                            >
                              <Link2 size={11} /> Sync
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditPlan(p)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-white/[0.08] text-slate-500 hover:text-amber-400 cursor-pointer"
                            title="Edit Plan"
                          >
                            <Edit3 size={13} />
                          </button>
                          {!p.is_free_trial && !p.is_archived && (
                            <button
                              type="button"
                              disabled={archivePlan.isPending}
                              onClick={() => handleArchivePlan(p)}
                              className="p-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                              title="Archive / Delete Plan"
                            >
                              <Archive size={13} />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSaveTopUpRate} className={`rounded-2xl border p-5 space-y-4 ${cardSurface}`}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold flex items-center gap-2">
              <Coins size={16} className="text-amber-500" /> Small-Quantity Top-Up Pricing
            </h2>
            {topupLoading && <RefreshCw size={13} className="animate-spin text-amber-500" />}
          </div>

          {topupError && (
            <p className="text-xs text-rose-400">Failed to load top-up configuration.</p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Rate Per Credit (Kobo)
              </label>
              <input
                type="number"
                min={1}
                disabled={!isSuperAdmin || topupLoading}
                value={activeRate.rate_per_credit_kobo}
                onChange={(e) =>
                  setRateDraft({ ...activeRate, rate_per_credit_kobo: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-white/[0.1] bg-transparent px-3 py-2 text-xs font-mono"
              />
              <span className="text-[10px] text-slate-500">
                = ₦{(activeRate.rate_per_credit_kobo / 100).toFixed(2)} / credit
              </span>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Future USD Cents / Credit
              </label>
              <input
                type="number"
                min={1}
                disabled={!isSuperAdmin || topupLoading}
                value={activeRate.rate_per_credit_usd_cents}
                onChange={(e) =>
                  setRateDraft({ ...activeRate, rate_per_credit_usd_cents: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-white/[0.1] bg-transparent px-3 py-2 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Min Credits Per Top-Up
              </label>
              <input
                type="number"
                min={1}
                disabled={!isSuperAdmin || topupLoading}
                value={activeRate.min_credits}
                onChange={(e) =>
                  setRateDraft({ ...activeRate, min_credits: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-white/[0.1] bg-transparent px-3 py-2 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Max Credits Per Top-Up
              </label>
              <input
                type="number"
                min={1}
                disabled={!isSuperAdmin || topupLoading}
                value={activeRate.max_credits}
                onChange={(e) =>
                  setRateDraft({ ...activeRate, max_credits: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-white/[0.1] bg-transparent px-3 py-2 text-xs font-mono"
              />
            </div>
          </div>

          <div
            className={`text-[11px] px-3 py-2 rounded-xl border ${
              policyValid
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
            }`}
          >
            Min purchase total: ₦{((activeRate.min_credits * activeRate.rate_per_credit_kobo) / 100).toFixed(2)}{' '}
            {!boundsValid
              ? '(Ensure rate >= 1, min >= 1, and max >= min)'
              : floorValid
              ? '(Satisfies Paystack ₦100 minimum floor)'
              : '(Must be >= ₦100.00)'}
          </div>

          {isSuperAdmin && (
            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={updateTopUpConfig.isPending || !policyValid || topupLoading}
                className="text-xs font-bold"
              >
                {updateTopUpConfig.isPending ? 'Saving...' : 'Save Top-Up Policy'}
              </Button>
            </div>
          )}
        </form>

        <div className={`rounded-2xl border p-5 space-y-4 ${cardSurface}`}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold">Preset Top-Up Micro-Packs</h2>
            {isSuperAdmin && (
              <Button
                type="button"
                onClick={openCreatePack}
                className="text-xs font-bold flex items-center gap-1 px-3 py-1.5"
              >
                <Plus size={12} /> Add Pack
              </Button>
            )}
          </div>

          {topupLoading ? (
            <p className="text-xs text-slate-500 py-4">Loading preset packs...</p>
          ) : packsList.length === 0 ? (
            <p className="text-xs text-slate-500 italic py-4">No preset micro-packs configured yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {packsList.map((pack) => (
                <div key={pack.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white">{pack.name}</span>
                    <span className="ml-2 font-mono text-amber-500 font-bold">
                      {pack.credits} cr (₦{formatNgn(pack.price_ngn)}
                      {pack.price_usd ? ` / $${Number(pack.price_usd).toFixed(2)}` : ''})
                    </span>
                  </div>
                  {isSuperAdmin && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={updatePack.isPending}
                        onClick={() => openEditPack(pack)}
                        className="text-slate-400 hover:text-indigo-400 p-1 cursor-pointer disabled:opacity-50"
                        title="Edit Top-Up Plan"
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={updatePack.isPending}
                        onClick={() => handleTogglePack(pack.id, pack.is_active)}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded cursor-pointer disabled:opacity-50 ${
                          pack.is_active
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-slate-500/20 text-slate-400'
                        }`}
                      >
                        {pack.is_active ? 'Active' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        disabled={deletePack.isPending}
                        onClick={() => handleDeletePack(pack.id, pack.name)}
                        className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer disabled:opacity-50"
                        title="Delete Pack"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
        <div className="px-5 py-4 border-b border-slate-200 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-extrabold">Paystack Payment Transactions</h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={txSearch}
              onChange={(e) => setTxSearch(e.target.value)}
              placeholder="Search reference or email..."
              className="text-xs rounded-lg border border-slate-200 dark:border-white/[0.1] bg-transparent px-2.5 py-1.5"
            />
            <select
              value={txType}
              onChange={(e) => {
                setTxType(e.target.value);
                setTxPage(1);
              }}
              className="text-xs rounded-lg border border-slate-200 dark:border-white/[0.1] bg-transparent px-2.5 py-1.5"
            >
              <option value="">All Types</option>
              <option value="subscription">Subscription</option>
              <option value="topup">Top-Up</option>
            </select>
            <select
              value={txStatus}
              onChange={(e) => {
                setTxStatus(e.target.value);
                setTxPage(1);
              }}
              className="text-xs rounded-lg border border-slate-200 dark:border-white/[0.1] bg-transparent px-2.5 py-1.5"
            >
              <option value="">All Statuses</option>
              <option value="success">Success</option>
              <option value="initialized">Initialized</option>
              <option value="failed">Failed</option>
              <option value="reversed">Reversed</option>
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/[0.06] text-[10px] font-black uppercase text-slate-500">
                <th className="py-2.5 px-4">Reference</th>
                <th className="py-2.5 px-4">User</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Amount</th>
                <th className="py-2.5 px-4">Credits</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
              {txLoading ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">
                    Loading transactions...
                  </td>
                </tr>
              ) : txError ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-rose-400">
                    Failed to load payment transactions.
                  </td>
                </tr>
              ) : (txData?.results || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500 italic">
                    No payment transactions matched the filter criteria.
                  </td>
                </tr>
              ) : (
                (txData?.results || []).map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-2.5 px-4 font-mono text-[11px]">{tx.reference}</td>
                    <td className="py-2.5 px-4">{tx.user_email}</td>
                    <td className="py-2.5 px-4">
                      {tx.transaction_type_display}
                      {tx.plan_name ? ` (${tx.plan_name})` : ''}
                    </td>
                    <td className="py-2.5 px-4 font-bold">
                      {tx.currency} {formatNgn(tx.amount_ngn)}
                    </td>
                    <td className="py-2.5 px-4 font-mono">{tx.credits_purchased.toLocaleString()}</td>
                    <td className="py-2.5 px-4 uppercase font-bold text-[10px]">{tx.status}</td>
                    <td className="py-2.5 px-4 text-slate-500">
                      {new Date(tx.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {txTotalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-200 dark:border-white/[0.06] flex items-center justify-between text-xs text-slate-500">
            <span>
              Page {txPage} of {txTotalPages} ({txData?.count ?? 0} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={txPage <= 1}
                onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-white/[0.08] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                disabled={txPage >= txTotalPages}
                onClick={() => setTxPage((p) => Math.min(txTotalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-white/[0.08] disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      <Modal
        isOpen={isPlanModalOpen}
        onClose={() => setIsPlanModalOpen(false)}
        title={editingPlan ? `Edit Plan: ${editingPlan.name}` : 'Create Subscription Plan'}
      >
        <form onSubmit={handleSavePlan} className="space-y-3 font-sans text-xs">
          {planModalError && (
            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 font-semibold">
              {planModalError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Name</label>
              <input
                required
                value={planForm.name}
                onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Slug</label>
              <input
                required
                value={planForm.slug}
                onChange={(e) => setPlanForm({ ...planForm, slug: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Price (NGN)</label>
              <input
                type="number"
                step="0.01"
                min={planForm.is_free_trial ? 0 : 100}
                required
                disabled={Boolean(planForm.is_free_trial)}
                value={planForm.price_ngn}
                onChange={(e) => setPlanForm({ ...planForm, price_ngn: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white font-mono disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Future Price (USD)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                disabled={Boolean(planForm.is_free_trial)}
                value={planForm.price_usd ?? '0'}
                onChange={(e) => setPlanForm({ ...planForm, price_usd: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white font-mono disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Credits / Cycle</label>
              <input
                type="number"
                min={0}
                required
                value={planForm.credits_per_cycle}
                onChange={(e) => setPlanForm({ ...planForm, credits_per_cycle: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Cycle Days</label>
              <input
                type="number"
                min={planForm.is_free_trial ? 0 : 1}
                required
                value={planForm.cycle_days ?? 30}
                onChange={(e) => setPlanForm({ ...planForm, cycle_days: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Sort Order</label>
            <input
              type="number"
              min={0}
              value={planForm.sort_order ?? 0}
              onChange={(e) => setPlanForm({ ...planForm, sort_order: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Description</label>
            <textarea
              rows={2}
              value={planForm.description || ''}
              onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(planForm.is_active)}
                disabled={Boolean(planForm.is_archived)}
                onChange={(e) => setPlanForm({ ...planForm, is_active: e.target.checked })}
              />
              Active on pricing page
            </label>
            {editingPlan && !editingPlan.is_free_trial && (
              <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(planForm.is_archived)}
                  onChange={(e) =>
                    setPlanForm({
                      ...planForm,
                      is_archived: e.target.checked,
                      is_active: e.target.checked ? false : planForm.is_active,
                    })
                  }
                />
                Archived
              </label>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setIsPlanModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createPlan.isPending || updatePlan.isPending}>
              {editingPlan ? 'Save Changes' : 'Create Plan'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isPackModalOpen}
        onClose={() => setIsPackModalOpen(false)}
        title={editingPack ? 'Edit Top-Up Plan' : 'Create Top-Up Plan'}
      >
        <form onSubmit={handleSavePack} className="space-y-3.5 font-sans text-xs">
          {packModalError && (
            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 font-semibold">
              {packModalError}
            </div>
          )}
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Plan Name</label>
            <input
              required
              placeholder="e.g., 75 Credits Boost"
              value={packForm.name}
              onChange={(e) => setPackForm({ ...packForm, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Credits</label>
              <input
                type="number"
                min={1}
                max={topupConfig?.max_credits ?? 1000000}
                required
                value={packForm.credits}
                onChange={(e) => setPackForm({ ...packForm, credits: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Amount (₦ NGN)</label>
              <input
                type="number"
                min={100}
                step="0.01"
                required
                placeholder="e.g., 1050"
                value={packForm.amount_ngn}
                onChange={(e) => setPackForm({ ...packForm, amount_ngn: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Amount ($ USD)</label>
              <input
                type="number"
                min={0.01}
                step="0.01"
                placeholder="e.g., 1.00"
                value={packForm.amount_usd}
                onChange={(e) => setPackForm({ ...packForm, amount_usd: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Sort Order</label>
              <input
                type="number"
                min={0}
                value={packForm.sort_order}
                onChange={(e) => setPackForm({ ...packForm, sort_order: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white font-mono"
              />
            </div>
            <label className="flex items-center gap-2 pb-2 cursor-pointer text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={packForm.is_active}
                onChange={(e) => setPackForm({ ...packForm, is_active: e.target.checked })}
                className="h-4 w-4 rounded accent-indigo-600"
              />
              <span className="font-semibold">Active on Billing page</span>
            </label>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Effective rate</span>
            <span className="font-mono font-semibold text-slate-900 dark:text-white">
              ₦{packForm.credits > 0 && Number(packForm.amount_ngn) > 0
                ? (Number(packForm.amount_ngn) / packForm.credits).toFixed(2)
                : '0.00'}{' '}
              {packForm.credits > 0 && Number(packForm.amount_usd) > 0
                ? `($${(Number(packForm.amount_usd) / packForm.credits).toFixed(3)})`
                : ''}{' '}
              / credit
            </span>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setIsPackModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createPack.isPending || updatePack.isPending}>
              {editingPack ? 'Save Changes' : 'Create Top-Up Plan'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
