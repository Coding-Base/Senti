'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Coins,
  CreditCard,
  Check,
  RefreshCw,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Loader2,
} from 'lucide-react';
import { Panel, PanelHeader, Pill, buttonClass } from '@/components/ui/kit';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useCurrentUser } from '@/hooks/queries/useAuth';
import {
  useCreditLedger,
  usePublicPlans,
  usePublicTopUpConfig,
  useWallet,
} from '@/hooks/queries/useBilling';
import {
  isTrustedPaystackUrl,
  useCancelSubscription,
  useInitializeSubscription,
  useInitializeTopUp,
  useVerifySubscription,
  useVerifyTopUp,
} from '@/hooks/mutations/useBillingMutations';
import {
  formatPlanPrice,
  formatPlanSecondaryPrice,
  formatSubunits,
  getTopUpBounds,
  isPackEligible,
  isValidTopUpCredits,
} from '@/lib/billing';
import { usePreferredCurrency } from '@/hooks/usePreferredCurrency';
import { CurrencyToggle } from '@/components/billing/CurrencyToggle';
import { UserWallet } from '@/lib/types';

function getSubscriptionStatusDisplay(wallet?: UserWallet): {
  tone: 'pos' | 'warn' | 'neg' | 'neu';
  periodLabel: string;
} {
  const status = wallet?.subscription_status;
  const formattedDate = wallet?.current_period_end
    ? new Date(wallet.current_period_end).toLocaleDateString()
    : '';

  if (status === 'active') {
    if (wallet?.plan?.is_free_trial) {
      return {
        tone: 'pos',
        periodLabel: formattedDate ? `Trial ends ${formattedDate}` : 'One-time free trial',
      };
    }
    return {
      tone: 'pos',
      periodLabel: formattedDate ? `Renews ${formattedDate}` : 'Active monthly billing',
    };
  }
  if (status === 'cancelled') {
    return {
      tone: 'warn',
      periodLabel: formattedDate
        ? `Access ends ${formattedDate} (rollover forfeited at cycle end)`
        : 'Cancelled • No future auto-renewal',
    };
  }
  if (status === 'past_due') {
    return {
      tone: 'warn',
      periodLabel: formattedDate
        ? `Payment past due since ${formattedDate}`
        : 'Payment past due',
    };
  }
  if (status === 'expired') {
    return {
      tone: 'neg',
      periodLabel: formattedDate
        ? `Expired on ${formattedDate}`
        : 'Subscription expired',
    };
  }
  return {
    tone: 'neu',
    periodLabel: 'Subscribe or top up anytime',
  };
}

function BillingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { displayCurrency, setDisplayCurrency } = usePreferredCurrency();
  const { data: user, isLoading: userLoading } = useCurrentUser();

  const {
    data: wallet,
    isLoading: walletLoading,
    isError: walletError,
    refetch: refetchWallet,
  } = useWallet();
  const {
    data: plans = [],
    isLoading: plansLoading,
    isError: plansError,
    refetch: refetchPlans,
  } = usePublicPlans();
  const { data: topupConfig } = usePublicTopUpConfig();

  const [ledgerPage, setLedgerPage] = useState(1);
  const [entryTypeFilter, setEntryTypeFilter] = useState('');
  const {
    data: ledgerData,
    isLoading: ledgerLoading,
    isError: ledgerError,
    refetch: refetchLedger,
  } = useCreditLedger({
    page: ledgerPage,
    entry_type: entryTypeFilter || undefined,
  });

  const initTopUp = useInitializeTopUp();
  const verifyTopUp = useVerifyTopUp();
  const initSub = useInitializeSubscription();
  const verifySub = useVerifySubscription();
  const cancelSub = useCancelSubscription();

  const bounds = getTopUpBounds(topupConfig);
  const { rateKobo, minFloorCredits, maxCredits, currency, isActive } = bounds;

  const hasEditedRef = useRef(false);
  const topupParamRaw = searchParams.get('topup');
  const preselectedPlanId = Math.floor(Number(searchParams.get('plan') || 0));

  const [customCreditsInput, setCustomCreditsInput] = useState<string>(String(minFloorCredits));
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string; canRetryVerify?: boolean } | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);

  // Sync custom quantity from ?topup= param or topupConfig min floor
  useEffect(() => {
    const parsedParam = Math.floor(Number(topupParamRaw || 0));
    if (parsedParam > 0) {
      const clamped = Math.min(maxCredits, Math.max(minFloorCredits, parsedParam));
      setCustomCreditsInput(String(clamped));
      return;
    }
    if (topupConfig && !hasEditedRef.current) {
      setCustomCreditsInput(String(minFloorCredits));
    }
  }, [topupParamRaw, topupConfig, minFloorCredits, maxCredits]);

  // One-time Paystack return callback verification (StrictMode-safe mountedRef + single shared handler)
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const verifiedRef = useRef<string | null>(null);
  const callbackReference = (
    searchParams.get('reference') ||
    searchParams.get('trxref') ||
    ''
  ).trim();
  const explicitType = searchParams.get('type');
  const callbackType: 'subscription' | 'topup' =
    explicitType === 'subscription' || (!explicitType && callbackReference.startsWith('senti_sub_'))
      ? 'subscription'
      : 'topup';

  const runVerification = React.useCallback(
    (reference: string, mode: 'subscription' | 'topup') => {
      const verifyFn =
        mode === 'subscription' ? verifySub.mutateAsync : verifyTopUp.mutateAsync;

      verifyFn(reference)
        .then((res) => {
          if (!mountedRef.current) return;
          const newBalance = res.credit_balance ?? res.wallet?.credit_balance ?? 0;
          const addedCredits = res.credits_added ?? res.wallet?.plan?.credits_per_cycle ?? 0;
          setBanner({
            type: 'ok',
            text: res.already_processed
              ? `Payment ${res.reference} verified (balance: ${newBalance.toLocaleString()} credits).`
              : `Payment successful! Added ${addedCredits.toLocaleString()} credits (new balance: ${newBalance.toLocaleString()}).`,
          });
          router.replace('/billing');
        })
        .catch((err: any) => {
          if (!mountedRef.current) return;
          setBanner({
            type: 'err',
            text: err?.message || 'Unable to verify Paystack transaction.',
            canRetryVerify: true,
          });
        });
    },
    [router, verifySub.mutateAsync, verifyTopUp.mutateAsync]
  );

  useEffect(() => {
    if (!callbackReference || verifiedRef.current === callbackReference) return;
    verifiedRef.current = callbackReference;
    runVerification(callbackReference, callbackType);
  }, [callbackReference, callbackType, runVerification]);

  const isVerified = Boolean(user?.is_email_verified);
  const parsedCustomCredits = customCreditsInput.trim() === '' ? 0 : Number(customCreditsInput);
  const isCustomValid = isValidTopUpCredits(parsedCustomCredits, bounds);
  const computedPriceLabel = formatSubunits(
    (isCustomValid ? parsedCustomCredits : minFloorCredits) * rateKobo,
    currency
  );
  const eligiblePacks = (topupConfig?.packs || []).filter((p) => isPackEligible(p, bounds));
  const isCheckoutBusy = initTopUp.isPending || initSub.isPending || isRedirecting || userLoading;

  const statusMeta = getSubscriptionStatusDisplay(wallet);
  const ledgerTotalPages = ledgerData?.total_pages ?? 1;

  const showForfeitNotice =
    Boolean(wallet) &&
    ((wallet?.plan?.is_free_trial && (wallet?.subscription_credits ?? 0) > 0) ||
      (wallet?.subscription_status === 'cancelled' && (wallet?.subscription_credits ?? 0) > 0));

  const handleTopUpCheckout = async (creditsToBuy: number, packId?: number) => {
    if (!isVerified) {
      setBanner({ type: 'err', text: 'Verify your email address first before buying credits.' });
      return;
    }
    setBanner(null);
    try {
      const callbackUrl = `${window.location.origin}/billing?type=topup`;
      const res = await initTopUp.mutateAsync({
        credits: creditsToBuy,
        ...(packId ? { pack_id: packId } : {}),
        callback_url: callbackUrl,
      });
      if (!isTrustedPaystackUrl(res.authorization_url)) {
        setBanner({ type: 'err', text: 'Untrusted payment checkout URL.' });
        return;
      }
      setIsRedirecting(true);
      window.location.href = res.authorization_url;
    } catch (err: any) {
      setIsRedirecting(false);
      setBanner({ type: 'err', text: err?.message || 'Failed to initialize Paystack top-up.' });
    }
  };

  const handleSubscribeCheckout = async (planId: number) => {
    if (!isVerified) {
      setBanner({ type: 'err', text: 'Verify your email address first before subscribing.' });
      return;
    }
    setBanner(null);
    try {
      const callbackUrl = `${window.location.origin}/billing?type=subscription`;
      const res = await initSub.mutateAsync({
        plan_id: planId,
        callback_url: callbackUrl,
      });
      if (!isTrustedPaystackUrl(res.authorization_url)) {
        setBanner({ type: 'err', text: 'Untrusted payment checkout URL.' });
        return;
      }
      setIsRedirecting(true);
      window.location.href = res.authorization_url;
    } catch (err: any) {
      setIsRedirecting(false);
      setBanner({ type: 'err', text: err?.message || 'Failed to start subscription checkout.' });
    }
  };

  const handleConfirmCancelSubscription = async () => {
    setBanner(null);
    try {
      const res = await cancelSub.mutateAsync();
      setCancelModalOpen(false);
      const statusLabel = res.subscription_status ?? res.wallet?.subscription_status ?? 'cancelled';
      const balanceLabel = (res.credit_balance ?? res.wallet?.credit_balance ?? 0).toLocaleString();
      setBanner({
        type: 'ok',
        text: `Subscription cancelled (${statusLabel}). Remaining balance: ${balanceLabel} credits.`,
      });
    } catch (err: any) {
      setCancelModalOpen(false);
      setBanner({ type: 'err', text: err?.message || 'Unable to cancel subscription.' });
    }
  };

  return (
    <div className="space-y-7 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)] flex items-center gap-2.5">
            <CreditCard size={24} className="text-[var(--accent)]" /> Billing, Plans & Credit Top-Ups
          </h1>
          <p className="text-xs text-[var(--muted)] mt-1">
            Manage your monthly Senti subscription, buy small-quantity credit top-ups via Paystack, and audit every credit movement.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetchWallet()}
          className={buttonClass({ variant: 'secondary', size: 'sm' })}
        >
          <RefreshCw size={13} className={walletLoading ? 'animate-spin' : ''} /> Refresh Wallet
        </button>
      </div>

      {(verifyTopUp.isPending || verifySub.isPending) && (
        <div className="rounded-2xl border border-indigo-500/35 bg-indigo-500/10 p-4 text-xs font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-2.5">
          <Loader2 size={16} className="animate-spin shrink-0" />
          <span>Verifying Paystack payment ({callbackReference})...</span>
        </div>
      )}

      {banner && (
        <div
          className={`rounded-2xl border p-4 text-xs font-semibold flex flex-wrap items-center justify-between gap-3 ${
            banner.type === 'ok'
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
              : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-400'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {banner.type === 'ok' ? (
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
            ) : (
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
            )}
            <span>{banner.text}</span>
          </div>
          {banner.canRetryVerify && callbackReference && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => runVerification(callbackReference, callbackType)}
              className="text-xs px-3 py-1"
            >
              Retry Verification
            </Button>
          )}
        </div>
      )}

      {/* Wallet Overview */}
      {walletError ? (
        <Panel className="flex items-center justify-between gap-4 border-rose-500/35 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-400">
          <span>Unable to load wallet summary. Please retry.</span>
          <Button type="button" variant="secondary" onClick={() => refetchWallet()} className="text-xs">
            Retry
          </Button>
        </Panel>
      ) : (
        <Panel className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
              Available Credits
            </div>
            <div className="mt-1 text-3xl font-black text-amber-500 flex items-center gap-2">
              <Coins size={24} />
              <span>{walletLoading ? '—' : (wallet?.credit_balance ?? 0).toLocaleString()}</span>
            </div>
            {typeof wallet?.subscription_credits === 'number' && typeof wallet?.topup_credits === 'number' ? (
              <div className="mt-1 text-xs text-[var(--muted)]">
                {wallet.subscription_credits.toLocaleString()} plan/trial •{' '}
                {wallet.topup_credits.toLocaleString()} permanent top-up
              </div>
            ) : (
              <div className="mt-1 text-xs text-[var(--muted)]">
                1 Credit = 1 SociaVault platform pull or tracked post poll
              </div>
            )}
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
              Current Plan
            </div>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-lg font-bold text-[var(--text)]">
                {wallet?.plan?.name || 'No Active Plan'}
              </span>
              {wallet?.subscription_status && (
                <Pill tone={statusMeta.tone}>{wallet.subscription_status}</Pill>
              )}
            </div>
            <div className="mt-1 text-xs text-[var(--muted)]">{statusMeta.periodLabel}</div>
          </div>

          <div className="flex md:justify-end">
            {wallet?.subscription_status === 'active' && !wallet?.plan?.is_free_trial && (
              <button
                type="button"
                disabled={cancelSub.isPending}
                onClick={() => setCancelModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-400 px-3.5 py-2 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <XCircle size={14} />
                <span>{cancelSub.isPending ? 'Cancelling...' : 'Cancel Renewal'}</span>
              </button>
            )}
          </div>
        </Panel>
      )}

      {/* Small-Quantity Credit Top-Ups */}
      <Panel className="space-y-5">
        <PanelHeader
          title="Small-Quantity Credit Top-Ups"
          subtitle={`Top up any quantity starting from ${minFloorCredits} credits (${formatSubunits(minFloorCredits * rateKobo, currency, true)}). Top-up credits never expire and do not affect your active billing cycle.`}
        />

        {!isActive ? (
          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-hover)] p-4 text-xs text-[var(--muted)]">
            Credit top-ups are temporarily disabled by the administrator.
          </div>
        ) : (
          <>
            {eligiblePacks.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {eligiblePacks.map((pack) => (
                  <button
                    key={pack.id}
                    type="button"
                    disabled={isCheckoutBusy || !isVerified}
                    onClick={() => handleTopUpCheckout(pack.credits, pack.id)}
                    className="rounded-2xl border border-[var(--line)] bg-[var(--surface-hover)] hover:border-[var(--accent)] p-4 text-left transition-all cursor-pointer disabled:opacity-50"
                  >
                    <div className="text-xs font-bold text-[var(--muted)]">{pack.name}</div>
                    <div className="mt-1 text-xl font-black text-[var(--text)] flex items-center gap-1.5">
                      <Coins size={16} className="text-amber-500" />
                      {pack.credits.toLocaleString()}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs font-mono font-bold text-[var(--accent-text)]">
                      <span>
                        {displayCurrency === 'USD' && pack.price_usd_cents
                          ? formatSubunits(pack.price_usd_cents, 'USD', true)
                          : formatSubunits(pack.price_kobo, currency, true)}
                      </span>
                      <ArrowRight size={13} />
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Custom Small-Quantity Calculator */}
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-hover)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <label htmlFor="billing-custom-credits" className="text-sm font-bold text-[var(--text)] block">
                  Custom Credit Quantity
                </label>
                <div className="text-xs text-[var(--muted)]">
                  Enter any integer &ge; {minFloorCredits} credits (Paystack {formatSubunits(10000, currency, true)} minimum floor •{' '}
                  {formatSubunits(rateKobo, currency, false)}/credit)
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <input
                  id="billing-custom-credits"
                  type="number"
                  step={1}
                  min={minFloorCredits}
                  max={maxCredits}
                  aria-label="Custom credit quantity"
                  value={customCreditsInput}
                  onChange={(e) => {
                    hasEditedRef.current = true;
                    setCustomCreditsInput(e.target.value.replace(/[^\d]/g, ''));
                  }}
                  className="h-10 w-32 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 font-mono text-sm font-bold text-[var(--text)]"
                />
                <div className="min-w-[100px] text-right font-mono font-black text-base text-[var(--text)]">
                  {isCustomValid ? formatSubunits(parsedCustomCredits * rateKobo, currency) : computedPriceLabel}
                </div>
                <Button
                  type="button"
                  isLoading={initTopUp.isPending || isRedirecting}
                  disabled={!isCustomValid || isCheckoutBusy || !isVerified}
                  onClick={() => handleTopUpCheckout(parsedCustomCredits)}
                  className="text-xs font-bold px-4 py-2.5"
                >
                  {isRedirecting ? 'Redirecting...' : 'Pay with Paystack'}
                </Button>
              </div>
            </div>
          </>
        )}
      </Panel>

      {/* Monthly Subscription Plans */}
      <Panel className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <PanelHeader
            title="Monthly Subscription Plans"
            subtitle="Active paid subscribers automatically roll over unused monthly credits onto their next renewal."
          />
          <CurrencyToggle value={displayCurrency} onChange={setDisplayCurrency} />
        </div>

        {showForfeitNotice && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
            Note: Subscribing from a Free Trial or previously cancelled plan replaces remaining non-purchased plan credits ({wallet?.subscription_credits?.toLocaleString()}) with your new monthly allocation. Permanent top-up credits are always preserved.
          </div>
        )}

        {plansLoading ? (
          <div className="py-8 text-center text-xs text-[var(--muted)]">Loading plans...</div>
        ) : plansError ? (
          <div className="py-6 text-center text-xs text-rose-700 dark:text-rose-400 space-y-2">
            <div>Unable to load subscription plans right now.</div>
            <Button type="button" variant="secondary" onClick={() => refetchPlans()} className="text-xs">
              Retry
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {plans.map((plan) => {
              const isCurrent = wallet?.plan?.id === plan.id && wallet?.subscription_status === 'active';
              const isPreselected = preselectedPlanId === plan.id && !plan.is_free_trial && !isCurrent;
              return (
                <div
                  key={plan.id}
                  className={`rounded-2xl border p-5 flex flex-col justify-between transition-all ${
                    isCurrent
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : isPreselected
                        ? 'border-amber-500 ring-2 ring-amber-500/30 bg-[var(--surface)]'
                        : 'border-[var(--line)] bg-[var(--surface)]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-base text-[var(--text)]">{plan.name}</h3>
                      {isCurrent ? (
                        <Pill tone="accent">Current</Pill>
                      ) : isPreselected ? (
                        <Pill tone="warn">Selected</Pill>
                      ) : null}
                    </div>
                    <div>
                      <div className="text-2xl font-black text-[var(--text)]">
                        {formatPlanPrice(plan, displayCurrency)}
                      </div>
                      <div className="text-[11px] text-[var(--muted)]">
                        {plan.is_free_trial
                          ? 'One-time verified trial'
                          : (() => {
                              const secondary = formatPlanSecondaryPrice(plan, displayCurrency);
                              return `Per ${plan.cycle_days} days${secondary ? ` • ${secondary}` : ''}`;
                            })()}
                      </div>
                      {!plan.is_free_trial && displayCurrency === 'USD' && (plan.currency || 'NGN').toUpperCase() === 'NGN' && (
                        <div className="mt-0.5 text-[10px] text-[var(--muted)]">
                          Settled in NGN via Paystack
                        </div>
                      )}
                    </div>
                    <div className="text-xs font-bold text-amber-500 flex items-center gap-1">
                      <Coins size={13} />
                      <span>{plan.credits_per_cycle.toLocaleString()} Credits</span>
                    </div>
                    <ul className="space-y-1.5 text-[11px] text-[var(--muted)]">
                      <li className="flex items-center gap-1.5">
                        <Check size={12} className="text-emerald-700 dark:text-emerald-400 shrink-0" />
                        <span>0 credits on global cache hits</span>
                      </li>
                      {!plan.is_free_trial && (
                        <li className="flex items-center gap-1.5">
                          <Check size={12} className="text-emerald-700 dark:text-emerald-400 shrink-0" />
                          <span>Monthly rollover while active</span>
                        </li>
                      )}
                    </ul>
                  </div>

                  {!plan.is_free_trial && (
                    <Button
                      type="button"
                      disabled={isCurrent || isCheckoutBusy || !isVerified}
                      onClick={() => handleSubscribeCheckout(plan.id)}
                      className="mt-5 w-full justify-center text-xs font-bold"
                    >
                      {isCurrent
                        ? 'Active Plan'
                        : isRedirecting
                          ? 'Redirecting...'
                          : `Subscribe to ${plan.name}`}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {/* Credit Ledger */}
      <Panel className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PanelHeader
            title="Credit Ledger"
            subtitle="Immutable audit trail of every credit grant, top-up, rollover, and SociaVault/DeepSeek deduction."
          />
          <select
            aria-label="Filter credit ledger by activity type"
            value={entryTypeFilter}
            onChange={(e) => {
              setEntryTypeFilter(e.target.value);
              setLedgerPage(1);
            }}
            className="h-9 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
          >
            <option value="">All Activity Types</option>
            <option value="free_trial">Free Trial Grant</option>
            <option value="topup">Credit Top-Up</option>
            <option value="subscription_renewal">Subscription Renewal</option>
            <option value="rollover">Credit Rollover</option>
            <option value="influencer_pull">Influencer Profile Pull</option>
            <option value="campaign_poll">Campaign Post Polling</option>
            <option value="ai_insights">AI Insights Generation</option>
            <option value="admin_grant">Admin Credit Grant</option>
            <option value="admin_deduct">Admin Credit Deduction</option>
            <option value="refund">Credit Refund</option>
            <option value="expiry_forfeit">Expiry/Cancellation Forfeit</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--line)] text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3 text-right">Change</th>
                <th className="py-2.5 px-3 text-right">Balance After</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {ledgerLoading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[var(--muted)]">
                    Loading credit ledger...
                  </td>
                </tr>
              ) : ledgerError ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-rose-700 dark:text-rose-400">
                    Unable to load credit ledger.{' '}
                    <button
                      type="button"
                      onClick={() => refetchLedger()}
                      className="underline font-bold cursor-pointer"
                    >
                      Retry
                    </button>
                  </td>
                </tr>
              ) : (ledgerData?.results || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[var(--muted)] italic">
                    No credit transactions recorded yet.
                  </td>
                </tr>
              ) : (
                (ledgerData?.results || []).map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 px-3 text-[var(--muted)]">
                      {new Date(entry.created_at).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 font-semibold">{entry.entry_type_display}</td>
                    <td className="py-2.5 px-3 text-[var(--muted)]">{entry.description}</td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono font-bold ${
                        entry.credits_change >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {entry.credits_change >= 0
                        ? `+${entry.credits_change.toLocaleString()}`
                        : entry.credits_change.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-[var(--text)]">
                      {entry.balance_after.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {ledgerTotalPages > 1 && (
          <div className="pt-3 border-t border-[var(--line)] flex items-center justify-between text-xs text-[var(--muted)]">
            <span>
              Page {ledgerPage} of {ledgerTotalPages} ({ledgerData?.count ?? 0} entries)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous ledger page"
                disabled={ledgerPage <= 1}
                onClick={() => setLedgerPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-[var(--line)] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                aria-label="Next ledger page"
                disabled={ledgerPage >= ledgerTotalPages}
                onClick={() => setLedgerPage((p) => Math.min(ledgerTotalPages, p + 1))}
                className="p-1.5 rounded-lg border border-[var(--line)] disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </Panel>

      {/* Cancel Subscription Confirmation Modal */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => !cancelSub.isPending && setCancelModalOpen(false)}
        title="Cancel Automatic Renewal?"
      >
        <div className="space-y-4 text-xs font-sans">
          <p className="text-[var(--muted)] leading-relaxed">
            Your Paystack recurring subscription will be disabled immediately. Unused subscription credits remain usable until your current billing period ends, after which rollover eligibility is forfeited. Purchased top-up credits never expire.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--line)]">
            <Button
              type="button"
              variant="secondary"
              disabled={cancelSub.isPending}
              onClick={() => setCancelModalOpen(false)}
              className="text-xs"
            >
              Keep Subscription
            </Button>
            <Button
              type="button"
              isLoading={cancelSub.isPending}
              disabled={cancelSub.isPending}
              onClick={handleConfirmCancelSubscription}
              className="text-xs bg-rose-600 hover:bg-rose-500 text-white"
            >
              Confirm Cancellation
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-xs text-[var(--muted)]">Loading billing...</div>}>
      <BillingContent />
    </Suspense>
  );
}
