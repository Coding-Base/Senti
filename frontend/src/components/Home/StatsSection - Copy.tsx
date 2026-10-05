'use client';

import React from 'react';
import Link from 'next/link';
import { 
  Target, 
  Users, 
  TrendingUp, 
  ShieldCheck, 
  Zap, 
  Heart, 
  Megaphone, 
  Star, 
  ArrowRight 
} from 'lucide-react';
import { MotionReveal } from '@/components/ui/MotionReveal';

export const StatsSection: React.FC = () => {
  return (
    <section className="py-12 bg-[var(--bg)] text-[var(--text)] border-b border-[var(--line)] transition-colors">
      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        
        {/* 1. HORIZONTAL 5-FEATURE PILLS BAR MATCHING IMAGE 2 */}
        <MotionReveal direction="up" delayMs={50}>
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] backdrop-blur-md shadow-xl overflow-hidden">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 lg:divide-x divide-[var(--line)]">
              
              {/* 1. Real-time Sentiment */}
              <div className="p-4 sm:p-5 flex items-center gap-3.5 hover:bg-[var(--surface-hover)] transition-colors group">
                <div className="w-10 h-10 rounded-full bg-orange-500/10 border border-orange-500/30 flex items-center justify-center text-orange-500 shrink-0 group-hover:scale-105 transition-transform shadow-[0_0_10px_rgba(249,115,22,0.2)]">
                  <Target size={18} />
                </div>
                <div className="min-w-0">
                  <span className="text-sm font-black text-[var(--text)] block truncate font-heading">
                    Real-time Sentiment
                  </span>
                  <span className="text-xs text-[var(--muted)] block truncate font-medium">
                    Track brand perception instantly
                  </span>
                </div>
              </div>

              {/* 2. Vetted Creator Roster */}
              <div className="p-4 sm:p-5 flex items-center gap-3.5 hover:bg-[var(--surface-hover)] transition-colors group">
                <div className="w-10 h-10 rounded-full bg-orange-500/10 border border-orange-500/30 flex items-center justify-center text-orange-500 shrink-0 group-hover:scale-105 transition-transform shadow-[0_0_10px_rgba(249,115,22,0.2)]">
                  <Users size={18} />
                </div>
                <div className="min-w-0">
                  <span className="text-sm font-black text-[var(--text)] block truncate font-heading">
                    Vetted Creator Roster
                  </span>
                  <span className="text-xs text-[var(--muted)] block truncate font-medium">
                    Work with trusted influencers
                  </span>
                </div>
              </div>

              {/* 3. Data-Driven Insights */}
              <div className="p-4 sm:p-5 flex items-center gap-3.5 hover:bg-[var(--surface-hover)] transition-colors group">
                <div className="w-10 h-10 rounded-full bg-orange-500/10 border border-orange-500/30 flex items-center justify-center text-orange-500 shrink-0 group-hover:scale-105 transition-transform shadow-[0_0_10px_rgba(249,115,22,0.2)]">
                  <TrendingUp size={18} />
                </div>
                <div className="min-w-0">
                  <span className="text-sm font-black text-[var(--text)] block truncate font-heading">
                    Data-Driven Insights
                  </span>
                  <span className="text-xs text-[var(--muted)] block truncate font-medium">
                    Make smarter decisions
                  </span>
                </div>
              </div>

              {/* 4. Higher ROI */}
              <div className="p-4 sm:p-5 flex items-center gap-3.5 hover:bg-[var(--surface-hover)] transition-colors group">
                <div className="w-10 h-10 rounded-full bg-orange-500/10 border border-orange-500/30 flex items-center justify-center text-orange-500 shrink-0 group-hover:scale-105 transition-transform shadow-[0_0_10px_rgba(249,115,22,0.2)]">
                  <ShieldCheck size={18} />
                </div>
                <div className="min-w-0">
                  <span className="text-sm font-black text-[var(--text)] block truncate font-heading">
                    Higher ROI
                  </span>
                  <span className="text-xs text-[var(--muted)] block truncate font-medium">
                    Maximize campaign impact
                  </span>
                </div>
              </div>

              {/* 5. Built for Scale */}
              <div className="p-4 sm:p-5 flex items-center gap-3.5 hover:bg-[var(--surface-hover)] transition-colors group">
                <div className="w-10 h-10 rounded-full bg-orange-500/10 border border-orange-500/30 flex items-center justify-center text-orange-500 shrink-0 group-hover:scale-105 transition-transform shadow-[0_0_10px_rgba(249,115,22,0.2)]">
                  <Zap size={18} />
                </div>
                <div className="min-w-0">
                  <span className="text-sm font-black text-[var(--text)] block truncate font-heading">
                    Built for Scale
                  </span>
                  <span className="text-xs text-[var(--muted)] block truncate font-medium">
                    From startups to enterprises
                  </span>
                </div>
              </div>
            </div>
          </div>
        </MotionReveal>

        {/* 2. STATS STRIP & PROMO CARD */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          
          {/* Left Stats Grid (col-span-7) */}
          <div className="lg:col-span-7 space-y-4">
            <MotionReveal direction="up" delayMs={100}>
              <div className="text-xs uppercase tracking-widest font-black text-orange-500 flex items-center gap-2">
                <span className="w-4 h-0.5 bg-orange-500" />
                <span>PLATFORM SNAPSHOT · VERIFIED PILOT METRICS</span>
              </div>
            </MotionReveal>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-1">
              
              {/* Stat 1: 48.2M Audience Reach */}
              <MotionReveal direction="up" delayMs={150}>
                <div className="flex items-center gap-3 bg-[var(--surface)] border border-[var(--line)] p-3.5 rounded-xl shadow-sm">
                  <div className="w-9 h-9 rounded-lg bg-orange-500/10 text-orange-500 flex items-center justify-center shrink-0 border border-orange-500/20">
                    <Users size={16} />
                  </div>
                  <div>
                    <span className="text-xl sm:text-2xl font-black text-[var(--text)] font-mono block leading-none">
                      48.2M
                    </span>
                    <span className="text-xs text-[var(--muted)] font-semibold block mt-1.5">
                      Audience Reach
                    </span>
                  </div>
                </div>
              </MotionReveal>

              {/* Stat 2: 1.6M+ Verified Engagements */}
              <MotionReveal direction="up" delayMs={200}>
                <div className="flex items-center gap-3 bg-[var(--surface)] border border-[var(--line)] p-3.5 rounded-xl shadow-sm">
                  <div className="w-9 h-9 rounded-lg bg-orange-500/10 text-orange-500 flex items-center justify-center shrink-0 border border-orange-500/20">
                    <Heart size={16} />
                  </div>
                  <div>
                    <span className="text-xl sm:text-2xl font-black text-[var(--text)] font-mono block leading-none">
                      1.6M+
                    </span>
                    <span className="text-xs text-[var(--muted)] font-semibold block mt-1.5">
                      Audited Reactions
                    </span>
                  </div>
                </div>
              </MotionReveal>

              {/* Stat 3: 98.4% Authentic Human Fidelity */}
              <MotionReveal direction="up" delayMs={250}>
                <div className="flex items-center gap-3 bg-[var(--surface)] border border-[var(--line)] p-3.5 rounded-xl shadow-sm">
                  <div className="w-9 h-9 rounded-lg bg-orange-500/10 text-orange-500 flex items-center justify-center shrink-0 border border-orange-500/20">
                    <ShieldCheck size={16} />
                  </div>
                  <div>
                    <span className="text-xl sm:text-2xl font-black text-[var(--text)] font-mono block leading-none">
                      98.4%
                    </span>
                    <span className="text-xs text-[var(--muted)] font-semibold block mt-1.5">
                      Human Fidelity
                    </span>
                  </div>
                </div>
              </MotionReveal>

              {/* Stat 4: +42.4% Avg. Conversion Lift */}
              <MotionReveal direction="up" delayMs={300}>
                <div className="flex items-center gap-3 bg-[var(--surface)] border border-[var(--line)] p-3.5 rounded-xl shadow-sm">
                  <div className="w-9 h-9 rounded-lg bg-orange-500/10 text-orange-500 flex items-center justify-center shrink-0 border border-orange-500/20">
                    <TrendingUp size={16} />
                  </div>
                  <div>
                    <span className="text-xl sm:text-2xl font-black text-[var(--text)] font-mono block leading-none">
                      +42.4%
                    </span>
                    <span className="text-xs text-[var(--muted)] font-semibold block mt-1.5">
                      Conversion Lift
                    </span>
                  </div>
                </div>
              </MotionReveal>
            </div>
          </div>

          {/* Right Algorithmic Promo Card (col-span-5) */}
          <div className="lg:col-span-5">
            <MotionReveal direction="left" delayMs={200}>
              <div className="relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-2xl flex items-center justify-between group">
                {/* Subtle back ambient glow */}
                <div className="absolute right-0 top-0 w-48 h-48 bg-gradient-to-br from-orange-500/15 via-amber-500/10 to-transparent rounded-full blur-2xl pointer-events-none" />

                <div className="space-y-2 max-w-[280px] sm:max-w-[320px] relative z-10">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-[#F59E0B] text-xs font-black uppercase tracking-wider">
                    NEW
                  </div>
                  <h3 className="text-base sm:text-lg font-extrabold text-[var(--text)] font-heading leading-tight">
                    Smarter Campaigns Powered by Machine Learning
                  </h3>
                  <p className="text-xs text-[var(--muted)] font-medium leading-relaxed">
                    Our proprietary Centi-Score™ model analyzes content, audience, and engagement to predict real impact.
                  </p>
                </div>

                {/* Right Glowing Geometric Graphic & Circular Arrow Button */}
                <div className="relative z-10 flex items-center gap-3 shrink-0">
                  <div className="w-14 h-14 rounded-2xl bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center shadow-lg relative group-hover:scale-105 transition-transform">
                    {/* Geometric crystal shape */}
                    <svg viewBox="0 0 40 40" className="w-8 h-8 text-orange-500">
                      <polygon points="20,4 36,14 36,26 20,36 4,26 4,14" fill="rgba(249,115,22,0.15)" stroke="currentColor" strokeWidth="1.5" />
                      <line x1="20" y1="4" x2="20" y2="36" stroke="#F59E0B" strokeWidth="1.5" />
                      <line x1="4" y1="14" x2="36" y2="26" stroke="rgba(249,115,22,0.5)" strokeWidth="1" />
                      <line x1="4" y1="26" x2="36" y2="14" stroke="rgba(249,115,22,0.5)" strokeWidth="1" />
                    </svg>
                  </div>

                  <Link
                    href="/dashboard"
                    className="w-9 h-9 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-[#070B12] flex items-center justify-center shadow-[0_0_15px_rgba(249,115,22,0.4)] group-hover:translate-x-1 transition-all"
                    aria-label="Explore Intelligence Platform"
                  >
                    <ArrowRight size={16} className="stroke-[3]" />
                  </Link>
                </div>
              </div>
            </MotionReveal>
          </div>
        </div>

      </div>
    </section>
  );
};
