'use client';

import React from 'react';
import Link from 'next/link';
import { 
  TrendingUp, 
  Target, 
  BarChart3, 
  CheckCircle 
} from 'lucide-react';
import { MotionReveal } from '@/components/ui/MotionReveal';

export const BrandAdvertisingSection: React.FC = () => {
  return (
    <section id="brand-advertising" className="py-20 md:py-28 bg-[var(--bg)] text-[var(--text)] border-b border-[var(--line)] transition-colors">
      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        
        {/* Section Header */}
        <MotionReveal direction="up">
          <div className="flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 text-orange-500 text-xs font-bold uppercase tracking-wider mb-4 border border-orange-500/30">
              <Target size={14} />
              <span>Brand Advertising & Operations</span>
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-[var(--text)] font-heading max-w-3xl leading-tight">
              Turn Campaign Spend into Measurable Brand Equity
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[var(--muted)] max-w-2xl font-normal leading-relaxed">
              Design, deploy, and monitor cross-platform advertising initiatives. Whether you are an in-house brand team or managing client rosters as an agency, Sentimentri streamlines operations from brief to ROI.
            </p>
          </div>
        </MotionReveal>

        {/* 2-Column Content Showcase */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          
          {/* Card 1 with brand-advertising.jpg */}
          <MotionReveal direction="up" delayMs={100}>
            <div className="p-6 md:p-8 rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-sm hover:border-orange-500/40 transition-all flex flex-col justify-between">
              <div className="relative w-full aspect-[16/10] rounded-xl overflow-hidden mb-6 border border-[var(--line)] bg-[var(--bg)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/asset/brand-advertising.jpg"
                  alt="Brand Advertising & Strategy Planning"
                  className="w-full h-full object-cover object-center filter saturate-[1.05] dark:brightness-[0.88] dark:contrast-[1.08]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-black/15 pointer-events-none" />
                <div className="absolute inset-0 bg-orange-500/[0.04] mix-blend-color pointer-events-none" />
                
                {/* Overlay Stat Pill */}
                <div className="absolute bottom-4 left-4 badge-on-media flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-orange-500/25 flex items-center justify-center text-orange-400">
                    <TrendingUp size={16} />
                  </div>
                  <div>
                    <div className="text-xs text-zinc-300 uppercase font-bold">Campaign Performance</div>
                    <div className="text-xs font-black text-white">+42% Brand Recall Lift</div>
                  </div>
                </div>
              </div>

              <h3 className="text-xl font-bold text-[var(--text)] font-heading mb-3">
                Multi-Client Brand Portfolio Hub
              </h3>
              <p className="text-xs sm:text-sm text-[var(--muted)] leading-relaxed mb-6 font-normal">
                Agency operators can segregate client budgets, campaign deliverables, and creator contracts into isolated, highly secure workspaces with custom member role governance.
              </p>

              <ul className="space-y-2.5 text-xs sm:text-sm text-[var(--text)]">
                <li className="flex items-center gap-2">
                  <CheckCircle size={15} className="text-orange-500 shrink-0" />
                  <span>One-click client workspace switching with tailored reporting tokens.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={15} className="text-orange-500 shrink-0" />
                  <span>Unified campaign timeline from Stage 1 Proposal to Stage 2 Live Monitoring.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={15} className="text-orange-500 shrink-0" />
                  <span>Automated media spend attribution and cross-platform CPM tracking.</span>
                </li>
              </ul>
            </div>
          </MotionReveal>

          {/* Card 2 with brand-awareness-analysis.jpg */}
          <MotionReveal direction="up" delayMs={200}>
            <div className="p-6 md:p-8 rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-sm hover:border-orange-500/40 transition-all flex flex-col justify-between">
              <div className="relative w-full aspect-[16/10] rounded-xl overflow-hidden mb-6 border border-[var(--line)] bg-[var(--bg)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/asset/brand-awareness-analysis.jpg"
                  alt="Brand Awareness & Data Analysis"
                  className="w-full h-full object-cover object-center filter saturate-[1.05] dark:brightness-[0.88] dark:contrast-[1.08]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-black/15 pointer-events-none" />
                <div className="absolute inset-0 bg-orange-500/[0.04] mix-blend-color pointer-events-none" />
                
                {/* Overlay Stat Pill */}
                <div className="absolute bottom-4 left-4 badge-on-media flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-orange-500/25 flex items-center justify-center text-orange-400">
                    <BarChart3 size={16} />
                  </div>
                  <div>
                    <div className="text-xs text-zinc-300 uppercase font-bold">Data Intelligence</div>
                    <div className="text-xs font-black text-white">Real-Time Polarity Stream</div>
                  </div>
                </div>
              </div>

              <h3 className="text-xl font-bold text-[var(--text)] font-heading mb-3">
                Brand Awareness & Sentiment Lift Tracking
              </h3>
              <p className="text-xs sm:text-sm text-[var(--muted)] leading-relaxed mb-6 font-normal">
                Compare pre-campaign vs. post-campaign consumer perception. Quantify exact shifts in brand loyalty, intent to purchase, and customer excitement in real time.
              </p>

              <ul className="space-y-2.5 text-xs text-[var(--text)]">
                <li className="flex items-center gap-2">
                  <CheckCircle size={15} className="text-orange-500 shrink-0" />
                  <span>Instant NLP sentiment scoring across video comments and user replies.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={15} className="text-orange-500 shrink-0" />
                  <span>Dynamic budget pacing alerts to prevent ad burnout and maximize conversions.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle size={15} className="text-orange-500 shrink-0" />
                  <span>Executive-ready PDF & CSV export with verifiable data methodology.</span>
                </li>
              </ul>
            </div>
          </MotionReveal>

        </div>

      </div>
    </section>
  );
};
