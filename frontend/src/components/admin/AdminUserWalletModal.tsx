'use client';

import React, { useState } from 'react';
import { Coins, Plus, Minus, Sliders, RefreshCw, History, Receipt } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useAdminUserWallet } from '@/hooks/queries/useAdminBilling';
import { useAdminAdjustUserCredits } from '@/hooks/mutations/useAdminBillingMutations';
import { AdminUser } from '@/lib/types';

interface AdminUserWalletModalProps {
  user: AdminUser | null;
  isSuperAdmin: boolean;
  onClose: () => void;
}

const TX_STATUS_CLASSES: Record<string, string> = {
  success: 'text-emerald-400',
  failed: 'text-rose-400',
  reversed: 'text-rose-400',
  initialized: 'text-amber-400',
  pending: 'text-amber-400',
};

export function AdminUserWalletModal({ user, isSuperAdmin, onClose }: AdminUserWalletModalProps) {
  const [mode, setMode] = useState<'grant' | 'deduct' | 'set'>('grant');
  const [creditsInput, setCreditsInput] = useState('50');
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const { data, isLoading, isError, error, isFetching, refetch } = useAdminUserWallet(user?.id ?? null);
  const adjustMutation = useAdminAdjustUserCredits();

  if (!user) return null;

  const isBusy = adjustMutation.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    const creditsNum = Number(creditsInput);
    if (
      !Number.isInteger(creditsNum) ||
      creditsNum > 10_000_000 ||
      (mode === 'set' ? creditsNum < 0 : creditsNum < 1)
    ) {
      setFeedback({ type: 'err', text: 'Enter a valid integer credit amount (max 10,000,000).' });
      return;
    }

    setFeedback(null);
    try {
      const res = await adjustMutation.mutateAsync({
        userId: user.id,
        mode,
        credits: creditsNum,
        reason: reason.trim(),
      });
      setFeedback({
        type: 'ok',
        text: `Updated wallet balance to ${(res.credit_balance ?? 0).toLocaleString()} credits.`,
      });
      setReason('');
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Credit adjustment failed.' });
    }
  };

  return (
    <Modal isOpen={Boolean(user)} onClose={onClose} title={`Wallet & Credits — ${user.email}`}>
      <div className="space-y-5 font-sans max-h-[75vh] overflow-y-auto pr-1">
        {isLoading ? (
          <div className="py-10 flex items-center justify-center text-xs text-slate-400 gap-2">
            <RefreshCw size={14} className="animate-spin text-amber-500" />
            <span>Loading wallet telemetry...</span>
          </div>
        ) : isError ? (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center justify-between gap-2">
            <span>{(error as Error)?.message || 'Unable to load user wallet.'}</span>
            <button
              type="button"
              onClick={() => refetch()}
              className="underline font-bold shrink-0 cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : data ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] p-3 bg-slate-50 dark:bg-white/[0.02]">
                <div className="text-[10px] font-bold uppercase text-slate-500">Total Balance</div>
                <div className="text-xl font-black text-amber-500 mt-0.5 flex items-center gap-1.5">
                  <Coins size={16} />
                  {data.wallet.credit_balance.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] p-3 bg-slate-50 dark:bg-white/[0.02]">
                <div className="text-[10px] font-bold uppercase text-slate-500">Plan / Rollover</div>
                <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-1">
                  {data.subscription_credits.toLocaleString()} cr
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  {data.wallet.plan?.name || 'No Plan'} ({data.wallet.subscription_status})
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] p-3 bg-slate-50 dark:bg-white/[0.02]">
                <div className="text-[10px] font-bold uppercase text-slate-500">Non-Expiring Top-Up</div>
                <div className="text-sm font-extrabold text-emerald-500 mt-1">
                  {data.topup_credits.toLocaleString()} cr
                </div>
                <div className="text-[10px] text-slate-500">
                  Trial: {data.wallet.free_trial_claimed ? 'Claimed' : 'Unclaimed'}
                </div>
              </div>
            </div>

            {feedback && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold border ${
                  feedback.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                }`}
              >
                {feedback.text}
              </div>
            )}

            {isSuperAdmin && (
              <form
                onSubmit={handleSubmit}
                className="rounded-xl border border-slate-200 dark:border-white/[0.08] p-4 space-y-3 bg-slate-50/70 dark:bg-white/[0.02]"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Manual Credit Adjustment
                  </h3>
                  <button
                    type="button"
                    disabled={isFetching}
                    onClick={() => refetch()}
                    className="text-[11px] font-semibold text-amber-500 hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw size={11} className={isFetching ? 'animate-spin' : ''} /> Sync
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(['grant', 'deduct', 'set'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      disabled={isBusy}
                      onClick={() => setMode(m)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-bold border flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 ${
                        mode === m
                          ? 'bg-amber-500/20 border-amber-500 text-amber-400'
                          : 'border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {m === 'grant' && <Plus size={12} />}
                      {m === 'deduct' && <Minus size={12} />}
                      {m === 'set' && <Sliders size={12} />}
                      <span className="capitalize">{m === 'set' ? 'Set Exact' : m}</span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Credits
                    </label>
                    <input
                      type="number"
                      min={mode === 'set' ? 0 : 1}
                      max={10000000}
                      required
                      disabled={isBusy}
                      value={creditsInput}
                      onChange={(e) => setCreditsInput(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0D0F16] px-3 py-1.5 text-xs text-slate-900 dark:text-white disabled:opacity-60"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Audit Reason (Required)
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={500}
                      disabled={isBusy}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g., Promotional onboarding bonus or refund adjustment"
                      className="w-full rounded-lg border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0D0F16] px-3 py-1.5 text-xs text-slate-900 dark:text-white disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={isBusy || !reason.trim()}
                    className="text-xs px-4 py-1.5"
                  >
                    {isBusy ? 'Applying...' : 'Apply Adjustment'}
                  </Button>
                </div>
              </form>
            )}

            <div className="space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <History size={13} /> Recent Credit Ledger
                {data.ledger.length > 10
                  ? ` (Latest 10 of ${data.ledger.length})`
                  : ` (${data.ledger.length})`}
              </h4>
              {data.ledger.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-2">No ledger transactions yet.</p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-white/[0.06] border border-slate-200 dark:border-white/[0.08] rounded-xl overflow-hidden">
                  {data.ledger.slice(0, 10).map((entry) => (
                    <div key={entry.id} className="px-3 py-2 flex items-center justify-between text-xs">
                      <div className="min-w-0 pr-3">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">
                          {entry.description || entry.entry_type_display}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {entry.entry_type_display} • {new Date(entry.created_at).toLocaleString()}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className={`font-mono font-extrabold ${
                            entry.credits_change >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {entry.credits_change >= 0
                            ? `+${entry.credits_change.toLocaleString()}`
                            : entry.credits_change.toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Bal: {entry.balance_after.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {data.transactions.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Receipt size={13} /> Payment History
                  {data.transactions.length > 5
                    ? ` (Latest 5 of ${data.transactions.length})`
                    : ` (${data.transactions.length})`}
                </h4>
                <div className="divide-y divide-slate-200 dark:divide-white/[0.06] border border-slate-200 dark:border-white/[0.08] rounded-xl overflow-hidden">
                  {data.transactions.slice(0, 5).map((tx) => (
                    <div key={tx.id} className="px-3 py-2 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-mono text-[11px] font-bold text-slate-800 dark:text-slate-200">
                          {tx.reference}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {tx.transaction_type_display} • {tx.credits_purchased.toLocaleString()} credits
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {tx.currency === 'NGN' ? '₦' : `${tx.currency} `}
                          {Number(tx.amount_ngn).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </div>
                        <span
                          className={`text-[10px] uppercase font-bold ${
                            TX_STATUS_CLASSES[tx.status] || 'text-amber-400'
                          }`}
                        >
                          {tx.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : null}
      </div>
    </Modal>
  );
}
