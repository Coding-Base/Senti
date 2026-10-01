'use client';

import React from 'react';
import Link from 'next/link';
import { 
  Sparkles, 
  Check, 
  ArrowRight
} from 'lucide-react';
import { MotionReveal } from '@/components/ui/MotionReveal';

export const SentimentAnalyticsSection: React.FC = () => {
  return (
    <section id="sentiment-analytics" className="py-20 md:py-28 bg-[var(--surface)] text-[var(--text)] border-b border-[var(--line)] transition-colors">
      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        
        {/* Section Header */}
        <MotionReveal direction="up">
          <div className="flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-500/10 text-orange-500 text-xs font-bold uppercase tracking-wider mb-4 border border-orange-500/30">
              <Sparkles size={14} />
              <span>Proprietary Centi-Score™ Analytics</span>
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-[var(--text)] font-heading max-w-3xl leading-tight">
              Next-Gen Audience Sentiment Classification
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[var(--muted)] max-w-2xl font-normal leading-relaxed">
              Go beneath surface-level likes. Sentimentri ingests thousands of audience comments in seconds to identify authentic customer sentiment, purchase intent, and brand affinity.
            </p>
          </div>
        </MotionReveal>

        {/* Deep Dive Grid (Top-aligned columns to prevent floating right column) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          
          {/* Tangible Real-Time NLP Stream Showcase */}
          <div className="lg:col-span-6">
            <MotionReveal direction="right" delayMs={100}>
              <div className="relative rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-xl overflow-hidden">
                
                {/* Showcase Header Bar */}
                <div className="p-4 sm:p-5 border-b border-[var(--line)] bg-[var(--bg)] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                    </span>
                    <div>
                      <h4 className="text-xs font-bold text-[var(--text)] uppercase tracking-wider">
                        Live Social Stream · Audio & Comments
                      </h4>
                      <p className="text-xs text-[var(--muted)]">
                        TikTok, Instagram & X Ingestion (1,240 comments/min)
                      </p>
                    </div>
                  </div>
                  <span className="badge-on-media text-xs font-bold text-orange-400 border border-orange-500/30">
                    Vernacular Calibrated
                  </span>
                </div>

                {/* Comment Stream Items */}
                <div className="p-4 sm:p-5 space-y-3 bg-[var(--surface)]">
                  
                  {/* Comment 1: Purchase Intent in Pidgin */}
                  <div className="p-3.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] hover:border-orange-500/30 transition-colors space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-orange-500/15 text-orange-500 font-bold text-xs flex items-center justify-center">
                          TT
                        </div>
                        <span className="text-xs font-bold text-[var(--text)]">@tunde_tech</span>
                        <span className="text-xs text-[var(--muted)]">· 2m ago</span>
                      </div>
                      <span className="pill pill-positive text-xs">
                        +96% Purchase Intent
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[var(--text)] font-medium leading-snug">
                      &ldquo;Omo this gadget mad gan! Where person fit buy am? Drop discount link sharp sharp make I order.&rdquo;
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                      <span className="px-2 py-0.5 rounded bg-[var(--surface)] text-[var(--muted)] border border-[var(--line)] font-mono text-xs">
                        Dialect: West African Pidgin
                      </span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold text-xs">
                        Entity: [Order Intent] · High Confidence
                      </span>
                    </div>
                  </div>

                  {/* Comment 2: Logistics / Neutral Inquiry */}
                  <div className="p-3.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] hover:border-orange-500/30 transition-colors space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-orange-500/15 text-orange-500 font-bold text-xs flex items-center justify-center">
                          IG
                        </div>
                        <span className="text-xs font-bold text-[var(--text)]">@chichi_style</span>
                        <span className="text-xs text-[var(--muted)]">· 4m ago</span>
                      </div>
                      <span className="pill pill-info text-xs">
                        Neutral · Logistics
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[var(--text)] font-medium leading-snug">
                      &ldquo;E make sense well well, but shey delivery dey reach Port Harcourt within 48 hours?&rdquo;
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                      <span className="px-2 py-0.5 rounded bg-[var(--surface)] text-[var(--muted)] border border-[var(--line)] font-mono text-xs">
                        Dialect: Nigerian English Colloquial
                      </span>
                      <span className="text-[var(--muted)] font-medium text-xs">
                        Entity: [Port Harcourt] · [Delivery SLA]
                      </span>
                    </div>
                  </div>

                  {/* Comment 3: Friction Early Warning */}
                  <div className="p-3.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] hover:border-orange-500/30 transition-colors space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-rose-500/15 text-rose-500 font-bold text-xs flex items-center justify-center">
                          X
                        </div>
                        <span className="text-xs font-bold text-[var(--text)]">@segun_v</span>
                        <span className="text-xs text-[var(--muted)]">· 8m ago</span>
                      </div>
                      <span className="pill pill-negative text-xs">
                        -84% Friction Alert
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[var(--text)] font-medium leading-snug">
                      &ldquo;The checkout page dey bounce my card since morning o, fix am quick make I pay!&rdquo;
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                      <span className="px-2 py-0.5 rounded bg-[var(--surface)] text-[var(--muted)] border border-[var(--line)] font-mono text-xs">
                        Dialect: Youth Social Slang
                      </span>
                      <span className="text-rose-600 dark:text-rose-400 font-bold text-xs">
                        Entity: [Gateway Error] · Alert Dispatched
                      </span>
                    </div>
                  </div>

                </div>

                {/* Real-time Aggregate Breakdown Footer */}
                <div className="p-4 sm:p-5 border-t border-[var(--line)] bg-[var(--bg)] grid grid-cols-3 gap-3 text-center">
                  <div className="p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--line)]">
                    <div className="type-metric text-lg text-emerald-600 dark:text-emerald-400">68%</div>
                    <div className="text-xs text-[var(--muted)] font-semibold uppercase mt-0.5">Positive Resonance</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--line)]">
                    <div className="type-metric text-lg text-sky-600 dark:text-sky-400">22%</div>
                    <div className="text-xs text-[var(--muted)] font-semibold uppercase mt-0.5">Inquiry / Neutral</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--line)]">
                    <div className="type-metric text-lg text-rose-600 dark:text-rose-400">10%</div>
                    <div className="text-xs text-[var(--muted)] font-semibold uppercase mt-0.5">Friction Signal</div>
                  </div>
                </div>

              </div>
            </MotionReveal>
          </div>

          {/* Value Proposition Content (Right Column - Top-Aligned with Prominent Heading) */}
          <div className="lg:col-span-6 space-y-6 pt-2">
            <MotionReveal direction="left" delayMs={150}>
              <div className="space-y-4">
                <h3 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[var(--text)] font-heading leading-tight">
                  Contextual NLP Trained for West African & Global Vernacular
                </h3>
                <p className="text-sm sm:text-base text-[var(--muted)] leading-relaxed font-normal">
                  Standard sentiment tools miss slang, dialect nuances, sarcasm, and regional idioms. The Sentimentri Lexicon Engine is specifically calibrated to comprehend Pidgin, local colloquialisms, and youth social media expressions.
                </p>
              </div>

              <div className="space-y-5 pt-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-7 h-7 rounded-full bg-orange-500/10 text-orange-500 flex items-center justify-center shrink-0 mt-0.5 border border-orange-500/30">
                    <Check size={15} className="stroke-[3]" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-[var(--text)]">Purchase Intent Extraction</h4>
                    <p className="text-xs sm:text-sm text-[var(--muted)] mt-0.5">
                      Isolate comments where prospective buyers ask for prices, order links, discounts, or delivery timeframes.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-7 h-7 rounded-full bg-orange-500/10 text-orange-500 flex items-center justify-center shrink-0 mt-0.5 border border-orange-500/30">
                    <Check size={15} className="stroke-[3]" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-[var(--text)]">Sentiment Friction Early Warning</h4>
                    <p className="text-xs sm:text-sm text-[var(--muted)] mt-0.5">
                      Receive instant alerts if negative feedback or PR controversy begins surfacing on sponsored creator content.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-7 h-7 rounded-full bg-orange-500/10 text-orange-500 flex items-center justify-center shrink-0 mt-0.5 border border-orange-500/30">
                    <Check size={15} className="stroke-[3]" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-[var(--text)]">Competitive Brand Resonance Benchmarks</h4>
                    <p className="text-xs sm:text-sm text-[var(--muted)] mt-0.5">
                      Compare your brand sentiment score directly against your leading market competitors on identical influencer activations.
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-6">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-orange-500 hover:text-orange-600 group"
                >
                  <span>View Live Sentiment Dashboard</span>
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </Link>
              </div>
            </MotionReveal>
          </div>

        </div>

      </div>
    </section>
  );
};
