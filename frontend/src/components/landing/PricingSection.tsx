'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Coins, Sparkles, ArrowRight } from 'lucide-react';
import { usePublicPlans, usePublicTopUpConfig } from '@/hooks/queries/useBilling';
import { useAuthStore } from '@/stores/authStore';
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

interface PricingSectionProps {
  headingAs?: 'h1' | 'h2';
  showTopUp?: boolean;
}

export const PricingSection: React.FC<PricingSectionProps> = ({ headingAs = 'h2', showTopUp = true }) => {
  const token = useAuthStore((s) => s.token);
  const { displayCurrency, setDisplayCurrency } = usePreferredCurrency();
  const { data: plans = [], isLoading: plansLoading, isError: plansError } = usePublicPlans();
  const { data: topupConfig } = usePublicTopUpConfig();

  const bounds = getTopUpBounds(topupConfig);
  const { rateKobo, minFloorCredits, maxCredits, currency, isActive } = bounds;

  const hasEditedRef = useRef(false);
  const [calcInput, setCalcInput] = useState<string>('25');

  useEffect(() => {
    if (topupConfig && !hasEditedRef.current) {
      const initial = Math.max(minFloorCredits, Math.min(maxCredits, 25));
      setCalcInput(String(initial));
    }
  }, [topupConfig, minFloorCredits, maxCredits]);

  const parsedCredits = Math.floor(Number(calcInput) || 0);
  const safeCredits = isValidTopUpCredits(parsedCredits, bounds)
    ? parsedCredits
    : Math.min(maxCredits, Math.max(minFloorCredits, parsedCredits || minFloorCredits));

  const calcPriceLabel = formatSubunits(safeCredits * rateKobo, currency, true);
  const perCreditExact = formatSubunits(rateKobo, currency, true);
  const eligiblePacks = (topupConfig?.packs || []).filter((p) => isPackEligible(p, bounds));
  const ctaBaseHref = token ? '/billing' : '/register';

  return (
    <section
      id="pricing"
      className="relative max-w-7xl mx-auto px-4 py-20 sm:px-6 lg:px-8 lg:py-24"
    >
      <div className="mx-auto mb-12 max-w-3xl text-center sm:mb-14">
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/20 bg-[var(--accent-soft)] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--accent-text)]">
          <Sparkles size={13} strokeWidth={2.2} />
          <span>Transparent Pay-As-You-Grow Pricing</span>
        </div>
        {headingAs === 'h1' ? (
          <h1 className="mt-5 text-3xl font-extrabold leading-[1.12] tracking-tight text-[var(--text)] sm:text-4xl lg:text-[46px]">
            Start free with 50 credits. Scale or top up in small quantities anytime.
          </h1>
        ) : (
          <h2 className="mt-5 text-3xl font-extrabold leading-[1.12] tracking-tight text-[var(--text)] sm:text-4xl lg:text-[46px]">
            Start free with 50 credits. Scale or top up in small quantities anytime.
          </h2>
        )}
        <div className="mt-6 flex justify-center">
          <CurrencyToggle value={displayCurrency} onChange={setDisplayCurrency} />
        </div>
      </div>

      {plansLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-[390px] rounded-[20px] border border-[var(--line)] bg-[var(--surface)] animate-pulse p-6"
            />
          ))}
        </div>
      ) : plansError ? (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center text-sm text-rose-600 dark:text-rose-400">
          Unable to load live pricing plans right now. Please refresh shortly.
        </div>
      ) : (
        <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 lg:grid-cols-4">
          {plans.map((plan) => {
            const isPopular = plan.slug === 'premium';
            const planHref = token
              ? plan.is_free_trial
                ? '/billing'
                : `${ctaBaseHref}?plan=${plan.id}`
              : ctaBaseHref;
            return (
              <div
                key={plan.id}
                className={`group relative flex min-h-[390px] flex-col justify-between overflow-hidden rounded-[20px] border p-6 transition-all duration-300 ${
                  isPopular
                    ? 'border-[var(--accent)] bg-[var(--surface)] shadow-[0_18px_45px_-18px_rgba(79,70,229,0.38)] lg:-translate-y-2'
                    : 'border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-sm)] hover:-translate-y-1 hover:border-[var(--line-strong)] hover:shadow-[var(--shadow-md)]'
                }`}
              >
                {isPopular && (
                  <div className="absolute inset-x-0 top-0 h-1 bg-[var(--accent)]" />
                )}
                <div className="space-y-5">
                  <div className="flex min-h-7 items-center justify-between gap-3">
                    {headingAs === 'h1' ? (
                      <h2 className="text-[17px] font-extrabold text-[var(--text)]">{plan.name}</h2>
                    ) : (
                      <h3 className="text-[17px] font-extrabold text-[var(--text)]">{plan.name}</h3>
                    )}
                    {plan.is_free_trial ? (
                      <span className="shrink-0 rounded-full bg-[var(--pos-soft)] px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.12em] text-[var(--pos)]">
                        Free Trial
                      </span>
                    ) : isPopular ? (
                      <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.12em] text-[var(--accent-text)]">
                        Popular
                      </span>
                    ) : null}
                  </div>

                  <div>
                    <div className="text-[32px] font-black leading-none tracking-tight text-[var(--text)]">
                      {formatPlanPrice(plan, displayCurrency)}
                    </div>
                    <div className="mt-2 text-xs text-[var(--muted)]">
                      {plan.is_free_trial
                        ? 'One-time on email verification'
                        : (() => {
                            const secondary = formatPlanSecondaryPrice(plan, displayCurrency);
                            return `Per ${plan.cycle_days} days${secondary ? ` • ${secondary}` : ''}`;
                          })()}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 rounded-xl border border-[var(--accent)]/15 bg-[var(--accent-soft)] px-3 py-2.5 text-xs font-extrabold text-[var(--accent-text)]">
                    <Coins size={15} strokeWidth={2} />
                    <span>{plan.credits_per_cycle.toLocaleString()} Credits</span>
                  </div>

                  <p className="min-h-[38px] text-xs leading-[1.65] text-[var(--muted)]">
                    {plan.description ||
                      `${plan.credits_per_cycle.toLocaleString()} SociaVault profile pulls & AI-analyzed campaign post polls.`}
                  </p>

                  <ul className="space-y-2.5 text-xs text-[var(--text)]">
                    <li className="flex items-start gap-2.5">
                      <span className="mt-px flex size-4 shrink-0 items-center justify-center rounded-full bg-[var(--pos-soft)]">
                        <Check size={10} strokeWidth={3} className="text-[var(--pos)]" />
                      </span>
                      <span>0 credits for cached creator hits</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-px flex size-4 shrink-0 items-center justify-center rounded-full bg-[var(--pos-soft)]">
                        <Check size={10} strokeWidth={3} className="text-[var(--pos)]" />
                      </span>
                      <span>
                        {plan.is_free_trial
                          ? 'Unlocked instantly after email verification'
                          : 'Monthly unused credits roll over automatically'}
                      </span>
                    </li>
                  </ul>
                </div>

                <Link
                  href={planHref}
                  className={`mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-extrabold transition-all ${
                    isPopular
                      ? 'bg-[var(--accent)] text-[var(--on-accent)] shadow-[var(--shadow-brand)] hover:bg-[var(--accent-hover)]'
                      : 'border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)]'
                  }`}
                >
                  <span>{plan.is_free_trial ? 'Start 50-Credit Free Trial' : `Choose ${plan.name}`}</span>
                  <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            );
          })}
        </div>
      )}

      {/* Small-Quantity Credit Top-Up Calculator */}
      {showTopUp && topupConfig && isActive && (
        <div className="mt-10 grid grid-cols-1 items-center gap-8 rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-soft)] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[var(--accent-text)]">
              <Coins size={14} strokeWidth={2.2} aria-hidden="true" />
              <span>Flexible Small-Quantity Credit Top-Ups</span>
            </div>
            {headingAs === 'h1' ? (
              <h2 className="max-w-xl text-xl font-extrabold tracking-tight text-[var(--text)] sm:text-2xl">
                Need just a few extra credits to finish a campaign?
              </h2>
            ) : (
              <h3 className="max-w-xl text-xl font-extrabold tracking-tight text-[var(--text)] sm:text-2xl">
                Need just a few extra credits to finish a campaign?
              </h3>
            )}
            <p className="max-w-xl text-xs leading-6 text-[var(--muted)] sm:text-sm">
              Buy small micro-packs starting from {minFloorCredits} credits ({formatSubunits(minFloorCredits * rateKobo, currency, true)}) or enter any exact quantity—never pay for a full monthly tier when you only need a boost.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              {eligiblePacks.map((pack) => (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => {
                    hasEditedRef.current = true;
                    setCalcInput(String(pack.credits));
                  }}
                  className={`cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-all ${
                    parsedCredits === pack.credits
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] shadow-[0_0_0_3px_var(--accent-soft)]'
                      : 'border-[var(--line)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)] hover:text-[var(--accent-text)]'
                  }`}
                >
                  {pack.credits} credits
                  <span className="ml-1.5 text-[var(--muted)]">
                    — {formatSubunits(pack.price_kobo, currency, true)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-[18px] border border-[var(--line)] bg-[var(--surface-hover)] p-5 lg:col-span-5">
            <label
              htmlFor="pricing-calc-credits"
              className="block text-[10px] font-extrabold uppercase tracking-[0.14em] text-[var(--muted)]"
            >
              Custom Credit Quantity (min {minFloorCredits})
            </label>
            <div className="flex items-end gap-3">
              <input
                id="pricing-calc-credits"
                type="number"
                step={1}
                min={minFloorCredits}
                max={maxCredits}
                value={calcInput}
                onChange={(e) => {
                  hasEditedRef.current = true;
                  setCalcInput(e.target.value.replace(/[^\d]/g, ''));
                }}
                className="h-12 w-32 rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-base font-extrabold text-[var(--text)] outline-none transition focus:border-[var(--accent)] focus:ring-3 focus:ring-[var(--accent-soft)]"
              />
              <div className="flex-1 pb-0.5 text-right">
                <div className="text-3xl font-black leading-none tracking-tight text-[var(--accent-text)]">{calcPriceLabel}</div>
                <div className="mt-1.5 text-[11px] text-[var(--muted)]">
                  {perCreditExact} / credit
                </div>
              </div>
            </div>
            {parsedCredits > 0 && !isValidTopUpCredits(parsedCredits, bounds) && (
              <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                Adjusted to valid range ({minFloorCredits.toLocaleString()}–{maxCredits.toLocaleString()} credits).
              </p>
            )}
            <Link
              href={token ? `/billing?topup=${safeCredits}` : '/register'}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-xs font-extrabold text-[var(--on-accent)] shadow-[var(--shadow-brand)] transition-all hover:bg-[var(--accent-hover)]"
            >
              <span>{token ? `Buy ${safeCredits} Credits` : `Sign Up & Top Up ${safeCredits} Credits`}</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
};
