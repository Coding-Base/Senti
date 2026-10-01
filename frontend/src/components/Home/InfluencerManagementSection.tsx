'use client';

import React from 'react';
import Link from 'next/link';
import { 
  Users, 
  CheckCircle2, 
  TrendingUp, 
  Search, 
  Award, 
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { MotionReveal } from '@/components/ui/MotionReveal';

export const InfluencerManagementSection: React.FC = () => {
  return (
    <section id="influencer-suite" className="py-20 md:py-28 bg-[var(--surface)] text-[var(--text)] border-b border-[var(--line)] transition-colors">
      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        
        {/* Banner from Image 2: Powering the Next Generation of Brand Intelligence */}
        <MotionReveal direction="up">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--line)] pb-8">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 text-orange-500 text-xs font-bold uppercase tracking-wider mb-3 border border-orange-500/30">
                <Sparkles size={13} />
                <span>Core Platform Capabilities</span>
              </div>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[var(--text)] font-heading tracking-tight">
                Powering the Next Generation of Brand Intelligence
              </h2>
            </div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 text-xs font-bold text-orange-500 hover:text-orange-600 transition-colors shrink-0 group pb-1"
            >
              <span>Explore All Features</span>
              <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </MotionReveal>

        {/* Feature Grid / Showcase: Balanced 6-6 columns, aligned at tops with consistent rhythm */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Column: Key Features (col-span-6) */}
          <div className="lg:col-span-6 space-y-6 flex flex-col justify-between h-full">
            <MotionReveal direction="up" delayMs={50}>
              <div className="bg-[var(--bg)] p-6 sm:p-7 rounded-2xl border border-[var(--line)] hover:border-orange-500/40 transition-all shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/30 flex items-center justify-center text-orange-500 mb-4">
                  <Award size={20} />
                </div>
                <h3 className="text-lg font-bold text-[var(--text)] font-heading mb-2">
                  Resonance Efficiency (RE) Scoring
                </h3>
                <p className="text-sm text-[var(--muted)] leading-relaxed font-normal">
                  Benchmark creator performance beyond raw followers. Our algorithm measures how passionately an audience reacts and converts to promotional content.
                </p>
              </div>
            </MotionReveal>

            <MotionReveal direction="up" delayMs={120}>
              <div className="bg-[var(--bg)] p-6 sm:p-7 rounded-2xl border border-[var(--line)] hover:border-orange-500/40 transition-all shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/30 flex items-center justify-center text-orange-500 mb-4">
                  <Search size={20} />
                </div>
                <h3 className="text-lg font-bold text-[var(--text)] font-heading mb-2">
                  Automated Fraud & Engagement Vetting
                </h3>
                <p className="text-sm text-[var(--muted)] leading-relaxed font-normal">
                  Filter out suspicious bot engagement and fake followings before committing marketing budget. Protect your brand reputation across all social channels.
                </p>
              </div>
            </MotionReveal>

            <MotionReveal direction="up" delayMs={190}>
              <div className="bg-[var(--bg)] p-6 sm:p-7 rounded-2xl border border-[var(--line)] hover:border-orange-500/40 transition-all shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/30 flex items-center justify-center text-orange-500 mb-4">
                  <Users size={20} />
                </div>
                <h3 className="text-lg font-bold text-[var(--text)] font-heading mb-2">
                  Unified Creator CRM & Tier Tagging
                </h3>
                <p className="text-sm text-[var(--muted)] leading-relaxed font-normal">
                  Organize thousands of influencers by niche, geographic reach, rates, and historical campaign sentiment scores in a centralized workspace.
                </p>
              </div>
            </MotionReveal>
          </div>

          {/* Right Column: Visual Influencer Roster Cards (col-span-6) */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-6 items-stretch">
            
            {/* Creator Card 1 */}
            <MotionReveal direction="left" delayMs={100} className="h-full">
              <div className="bg-[var(--bg)] p-5 rounded-2xl border border-[var(--line)] shadow-sm flex flex-col justify-between group hover:border-orange-500/50 transition-all h-full">
                <div className="relative overflow-hidden rounded-xl bg-[var(--surface)] aspect-video mb-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/asset/infl1.jpg"
                    alt="Curated Creator Profile"
                    className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)]/90 via-transparent to-black/20 pointer-events-none" />
                  
                  {/* High Contrast Badge over media */}
                  <div className="absolute top-2.5 right-2.5 badge-on-media flex items-center gap-1.5">
                    <CheckCircle2 size={13} className="text-emerald-400" />
                    <span>Verified 98% Genuine</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="text-base font-extrabold text-[var(--text)] font-heading">
                      Lifestyle & Tech Roster
                    </h4>
                    <span className="text-xs font-mono font-bold text-orange-500">
                      4.2M Reach
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[var(--muted)] mb-4 font-normal">
                    Multi-channel creator network with 94.2% verified human audience fidelity across Nigeria, Ghana & UK diaspora.
                  </p>
                </div>

                {/* Clear Metric Definition */}
                <div className="pt-3 border-t border-[var(--line)] space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text)] font-bold">Centi-Score™</span>
                    <span className="font-mono font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                      88 / 100
                    </span>
                  </div>
                  <p className="text-xs text-[var(--muted)] leading-tight font-normal">
                    Composite metric of comment quality, audience credibility & sentiment.
                  </p>
                </div>
              </div>
            </MotionReveal>

            {/* Creator Card 2 */}
            <MotionReveal direction="left" delayMs={200} className="h-full">
              <div className="bg-[var(--bg)] p-5 rounded-2xl border border-[var(--line)] shadow-sm flex flex-col justify-between group hover:border-orange-500/50 transition-all h-full">
                <div className="relative overflow-hidden rounded-xl bg-[var(--surface)] aspect-video mb-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/asset/influencer2.jpg"
                    alt="Verified Campaign Talent"
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)]/90 via-transparent to-black/20 pointer-events-none" />
                  
                  {/* High Contrast Badge over media */}
                  <div className="absolute top-2.5 right-2.5 badge-on-media flex items-center gap-1.5">
                    <TrendingUp size={13} className="text-amber-400" />
                    <span>Resonance Elite (Top 5%)</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="text-base font-extrabold text-[var(--text)] font-heading">
                      Beauty & Consumer Goods
                    </h4>
                    <span className="text-xs font-mono font-bold text-orange-500">
                      2.8M Reach
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[var(--muted)] mb-4 font-normal">
                    High-converting video ambassadors with proven retention across TikTok Reels and YouTube Shorts sponsorship integrations.
                  </p>
                </div>

                {/* Clear Metric Definition */}
                <div className="pt-3 border-t border-[var(--line)] space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text)] font-bold">Resonance Efficiency</span>
                    <span className="font-mono font-black text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                      14.6% RE
                    </span>
                  </div>
                  <p className="text-xs text-[var(--muted)] leading-tight font-normal">
                    Measures conversion intent & active reaction rate per 1,000 video views.
                  </p>
                </div>
              </div>
            </MotionReveal>

          </div>
        </div>

      </div>
    </section>
  );
};
