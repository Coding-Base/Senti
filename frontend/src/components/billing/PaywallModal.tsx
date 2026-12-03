'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Coins, ArrowRight, Sparkles, MailWarning, RefreshCw, CheckCircle2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { usePaywallStore } from '@/stores/paywallStore';
import { usePublicTopUpConfig } from '@/hooks/queries/useBilling';
import { useCurrentUser } from '@/hooks/queries/useAuth';
import {
  isTrustedPaystackUrl,
  useInitializeTopUp,
  useResendVerification,
} from '@/hooks/mutations/useBillingMutations';
import {
  formatSubunits,
  getTopUpBounds,
  isPackEligible,
  isValidTopUpCredits,
} from '@/lib/billing';

export function PaywallModal() {
  const router = useRouter();
  const {
    isOpen,
    requiredCredits,
    availableCredits,
    action,
    detail,
    canUsePersonalCredits,
    personalCreditsAvailable,
    workspaceName,
    resolvePersonalCreditConsent,
    closePaywall,
  } = usePaywallStore();

  const { data: user, isLoading: userLoading } = useCurrentUser();
  const { data: topupConfig } = usePublicTopUpConfig();
  const initTopUp = useInitializeTopUp();
  const resendVerify = useResendVerification();

  const bounds = getTopUpBounds(topupConfig);
  const { rateKobo, minFloorCredits, maxCredits, currency, isActive } = bounds;

  const [creditsInput, setCreditsInput] = useState<string>(String(minFloorCredits));
  const [checkoutError, setCheckoutError] = useState('');
  const [resendOkMsg, setResendOkMsg] = useState('');
  const [isRedirecting, setIsRedirecting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCheckoutError('');
      setResendOkMsg('');
      setIsRedirecting(false);
      const seeded = Math.min(maxCredits, Math.max(minFloorCredits, requiredCredits));
      setCreditsInput(String(seeded));
    }
  }, [isOpen, minFloorCredits, maxCredits, requiredCredits]);

  if (!isOpen) return null;

  const parsedCredits = creditsInput.trim() === '' ? 0 : Number(creditsInput);
  const isCustomValid = isValidTopUpCredits(parsedCredits, bounds);
  const isUnverified = user?.is_email_verified === false;
  const isCheckoutDisabled = isUnverified || userLoading || initTopUp.isPending || isRedirecting;

  const computedPrice = formatSubunits(
    (isCustomValid ? parsedCredits : minFloorCredits) * rateKobo,
    currency
  );
  const eligiblePacks = (topupConfig?.packs || []).filter((p) => isPackEligible(p, bounds)).slice(0, 6);

  const handleQuickTopUp = async (creditsToBuy: number) => {
    setCheckoutError('');
    if (isUnverified) {
      setCheckoutError('Please verify your email address first to unlock 50 Free Trial credits.');
      return;
    }
    try {
      const callbackUrl = `${window.location.origin}/billing?type=topup`;
      const res = await initTopUp.mutateAsync({
        credits: creditsToBuy,
        callback_url: callbackUrl,
      });
      if (!isTrustedPaystackUrl(res.authorization_url)) {
        setCheckoutError('Invalid payment checkout gateway URL received.');
        return;
      }
      setIsRedirecting(true);
      window.location.href = res.authorization_url;
    } catch (err: any) {
      setIsRedirecting(false);
      setCheckoutError(err?.message || 'Unable to start Paystack checkout.');
    }
  };

  const handleResendVerification = async () => {
    setCheckoutError('');
    setResendOkMsg('');
    try {
      const res = await resendVerify.mutateAsync();
      setResendOkMsg(
        res?.detail || 'Verification link sent! Check your inbox to claim 50 Free Trial credits.'
      );
    } catch (err: any) {
      setCheckoutError(err?.message || 'Unable to resend verification email.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={closePaywall}
      title={canUsePersonalCredits ? 'Workspace Out of Credits' : 'Credits Required to Continue'}
    >
      <div className="space-y-4 font-sans text-xs">
        {canUsePersonalCredits ? (
          <>
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                <Coins size={18} />
              </div>
              <div className="min-w-0 leading-relaxed">
                <p className="text-sm font-bold text-[var(--text)]">
                  {workspaceName ? `“${workspaceName}”` : 'This workspace'} has {availableCredits.toLocaleString()} credits remaining
                </p>
                <p className="mt-1 text-[var(--muted)]">
                  You have <b className="text-[var(--text)]">{personalCreditsAvailable.toLocaleString()} personal credits</b>. Do you want to continue and use <b className="text-[var(--text)]">{requiredCredits} personal {requiredCredits === 1 ? 'credit' : 'credits'}</b> to {action}?
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--line)]">
              <Button type="button" variant="secondary" onClick={() => resolvePersonalCreditConsent(false)} className="text-xs">
                No, cancel
              </Button>
              <Button type="button" onClick={() => resolvePersonalCreditConsent(true)} className="text-xs">
                Continue with my credits ({requiredCredits} cr)
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 flex items-start gap-3">
          <div className="h-9 w-9 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
            <Lock size={18} />
          </div>
          <div className="space-y-1">
            <div className="font-bold text-sm text-[var(--text)]">
              Insufficient Credits ({availableCredits} available, {requiredCredits} needed)
            </div>
            <p className="text-[var(--muted)] leading-relaxed">
              {detail ||
                `Your workspace needs ${requiredCredits} credit(s) to ${action}. Buy a small-quantity top-up or subscribe to a monthly plan to resume immediately.`}
            </p>
          </div>
        </div>

        {isUnverified && (
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3.5 space-y-2.5">
            <div className="flex items-start gap-2.5 text-[var(--text)]">
              <MailWarning size={16} className="text-indigo-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold">Verify your email to claim 50 Free Trial credits</div>
                <p className="text-[var(--muted)]">
                  Your account ({user?.email}) has not verified its email yet. Confirm your inbox link to receive 50 free credits and unlock Paystack purchases.
                </p>
              </div>
            </div>
            {resendOkMsg && (
              <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                <CheckCircle2 size={13} />
                <span>{resendOkMsg}</span>
              </div>
            )}
            <Button
              type="button"
              isLoading={resendVerify.isPending}
              disabled={resendVerify.isPending}
              onClick={handleResendVerification}
              className="text-xs px-3 py-1.5"
            >
              <RefreshCw size={12} className={resendVerify.isPending ? 'animate-spin mr-1' : 'mr-1'} />
              Resend Verification Email
            </Button>
          </div>
        )}

        {checkoutError && (
          <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-400 font-semibold">
            {checkoutError}
          </div>
        )}

        {!isActive ? (
          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-hover)] p-3 text-[var(--muted)]">
            Credit top-ups are currently paused by the administrator. Compare monthly subscription plans below.
          </div>
        ) : (
          <>
            {/* Quick Preset Micro-Packs */}
            {eligiblePacks.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Quick Small-Quantity Packs
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {eligiblePacks.map((pack) => (
                    <button
                      key={pack.id}
                      type="button"
                      disabled={isCheckoutDisabled}
                      onClick={() => handleQuickTopUp(pack.credits)}
                      className="rounded-xl border border-[var(--line)] bg-[var(--surface-hover)] hover:border-[var(--accent)] p-2.5 text-left transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <div className="font-bold text-[var(--text)] flex items-center gap-1">
                        <Coins size={12} className="text-amber-500" />
                        {pack.credits} Credits
                      </div>
                      <div className="text-[11px] font-mono text-[var(--accent-text)] mt-0.5">
                        {formatSubunits(pack.price_kobo, currency, true)}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Custom Small-Quantity Top-Up */}
            <div className="rounded-xl border border-[var(--line)] p-3.5 space-y-2.5 bg-[var(--surface)]">
              <div className="flex items-center justify-between">
                <label htmlFor="paywall-custom-credits" className="font-bold text-[var(--text)]">
                  Or enter custom quantity
                </label>
                <span className="text-[11px] text-[var(--muted)]">
                  {formatSubunits(rateKobo, currency, true)}/credit • min {minFloorCredits} cr
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="paywall-custom-credits"
                  type="number"
                  step={1}
                  min={minFloorCredits}
                  max={maxCredits}
                  aria-label="Custom credit quantity"
                  value={creditsInput}
                  onChange={(e) => setCreditsInput(e.target.value.replace(/[^\d]/g, ''))}
                  className="h-9 w-28 rounded-lg border border-[var(--line)] bg-transparent px-3 font-mono text-sm font-bold text-[var(--text)]"
                />
                <div className="flex-1 text-right font-mono font-bold text-sm text-[var(--text)]">
                  {isCustomValid ? formatSubunits(parsedCredits * rateKobo, currency) : computedPrice}
                </div>
                <Button
                  type="button"
                  disabled={!isCustomValid || isCheckoutDisabled}
                  onClick={() => handleQuickTopUp(parsedCredits)}
                  className="text-xs px-3.5 py-2 shrink-0"
                >
                  {initTopUp.isPending || isRedirecting ? 'Redirecting...' : 'Buy Now'}
                </Button>
              </div>
            </div>
          </>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-[var(--line)]">
          <button
            type="button"
            onClick={() => {
              closePaywall();
              router.push('/billing');
            }}
            className="inline-flex items-center gap-1.5 font-bold text-[var(--accent-text)] hover:underline cursor-pointer"
          >
            <Sparkles size={13} />
            <span>Compare Monthly Subscription Plans</span>
            <ArrowRight size={13} />
          </button>

          <Button type="button" variant="secondary" onClick={closePaywall} className="text-xs">
            Close
          </Button>
        </div>
          </>
        )}
      </div>
    </Modal>
  );
}
