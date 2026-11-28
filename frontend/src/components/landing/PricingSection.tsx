'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Coins, Sparkles, ArrowRight } from 'lucide-react';
import { usePublicPlans, usePublicTopUpConfig } from '@/hooks/queries/useBilling';
import { useAuthStore } from '@/stores/authStore';
import {
  formatPlanPrice,
  formatSubunits,
  getTopUpBounds,
  isPackEligible,
  isValidTopUpCredits,
} from '@/lib/billing';

export const PricingSection: React.FC = () => {
  const token = useAuthStore((s) => s.token);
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
  const usdEquivLabel = topupConfig?.rate_per_credit_usd_cents
    ? `$${(topupConfig.rate_per_credit_usd_cents / 100).toFixed(2)}`
    : '$0.01';
  const eligiblePacks = (topupConfig?.packs || []).filter((p) => isPackEligible(p, bounds));
  const ctaBaseHref = token ? '/billing' : '/register';

  return (
    <section
      id="pricing"
      className="relative py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto"
    >
      <div className="text-center max-w-3xl mx-auto space-y-4 mb-12">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border border-indigo-500/30 bg-indigo-500/10 text-indigo-400">
          <Sparkles size={13} />
          <span>Transparent Pay-As-You-Grow Pricing</span>
        </div>
        <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
          Start free with 50 credits. Scale or top up in small quantities anytime.
        </h2>
        <p className="text-sm sm:text-base opacity-75">
          1 Credit = {perCreditExact} {currency} ({usdEquivLabel} base). Unused monthly credits roll over while active, and cached creator lookups cost 0 credits.
        </p>
      </div>

      {plansLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-72 rounded-2xl border border-white/10 bg-white/5 animate-pulse p-6"
            />
          ))}
        </div>
      ) : plansError ? (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center text-sm text-rose-400">
          Unable to load live pricing plans right now. Please refresh shortly.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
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
                className={`rounded-2xl border p-6 flex flex-col justify-between transition-all ${
                  isPopular
                    ? 'border-indigo-500/60 bg-indigo-500/[0.06] shadow-lg shadow-indigo-500/10'
                    : 'border-slate-300/30 dark:border-white/10 bg-white/5'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-extrabold">{plan.name}</h3>
                    {plan.is_free_trial ? (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                        Free Trial
                      </span>
                    ) : isPopular ? (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                        Popular
                      </span>
                    ) : null}
                  </div>

                  <div>
                    <div className="text-3xl font-black tracking-tight">
                      {formatPlanPrice(plan)}
                    </div>
                    <div className="text-xs opacity-65 mt-0.5">
                      {plan.is_free_trial
                        ? 'One-time on email verification'
                        : `Per ${plan.cycle_days} days • $${Number(plan.price_usd).toLocaleString()} equiv.`}
                    </div>
                  </div>

                  <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-400 flex items-center gap-1.5">
                    <Coins size={14} />
                    <span>{plan.credits_per_cycle.toLocaleString()} Credits</span>
                  </div>

                  <p className="text-xs opacity-75 leading-relaxed">
                    {plan.description ||
                      `${plan.credits_per_cycle.toLocaleString()} SociaVault profile pulls & AI-analyzed campaign post polls.`}
                  </p>

                  <ul className="space-y-2 text-xs opacity-85">
                    <li className="flex items-center gap-2">
                      <Check size={13} className="text-emerald-400 shrink-0" />
                      <span>0 credits for cached global creator hits</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check size={13} className="text-emerald-400 shrink-0" />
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
                  className={`mt-6 w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors ${
                    isPopular
                      ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                      : 'border border-slate-400/30 hover:border-indigo-400'
                  }`}
                >
                  <span>{plan.is_free_trial ? 'Start 50-Credit Free Trial' : `Choose ${plan.name}`}</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            );
          })}
        </div>
      )}

      {/* Small-Quantity Credit Top-Up Calculator */}
      {topupConfig && isActive && (
        <div className="mt-10 rounded-2xl border border-slate-300/30 dark:border-white/10 bg-white/[0.04] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
              <Coins size={14} />
              <span>Flexible Small-Quantity Credit Top-Ups</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-extrabold">
              Need just a few extra credits to finish a campaign?
            </h3>
            <p className="text-xs sm:text-sm opacity-75">
              Buy small micro-packs starting from {minFloorCredits} credits ({formatSubunits(minFloorCredits * rateKobo, currency, true)}) or enter any exact quantity—never pay for a full monthly tier when you only need a boost.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {eligiblePacks.map((pack) => (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => {
                    hasEditedRef.current = true;
                    setCalcInput(String(pack.credits));
                  }}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                    parsedCredits === pack.credits
                      ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                      : 'border-slate-400/30 hover:border-amber-400'
                  }`}
                >
                  {pack.credits} cr — {formatPlanPrice({ currency, price_ngn: pack.price_ngn, price_usd: pack.price_ngn })}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-black/20 p-5 space-y-3">
            <label
              htmlFor="pricing-calc-credits"
              className="block text-[11px] font-bold uppercase tracking-wider opacity-70"
            >
              Custom Credit Quantity (min {minFloorCredits})
            </label>
            <div className="flex items-center gap-3">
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
                className="w-32 rounded-xl border border-white/15 bg-transparent px-3 py-2 font-mono text-base font-bold"
              />
              <div className="flex-1 text-right">
                <div className="text-2xl font-black text-amber-400">{calcPriceLabel}</div>
                <div className="text-[11px] opacity-65">
                  {perCreditExact} / credit
                </div>
              </div>
            </div>
            <Link
              href={token ? `/billing?topup=${safeCredits}` : '/register'}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold px-4 py-2.5 text-xs transition-colors"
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
