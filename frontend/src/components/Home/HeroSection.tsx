'use client';

import React from 'react';
import Link from 'next/link';
import { 
  ArrowRight, 
  Sparkles, 
  Plus, 
  Users, 
  BarChart2, 
  Layers, 
  FileText, 
  Activity, 
  Settings, 
  ChevronDown, 
  Calendar 
} from 'lucide-react';
import { MotionReveal } from '@/components/ui/MotionReveal';

export const HeroSection: React.FC = () => {
  return (
    <section className="relative overflow-hidden pt-16 pb-20 md:pt-24 md:pb-28 bg-[var(--bg)] text-[var(--text)] border-b border-[var(--line)] transition-colors">
      
      {/* Dynamic Volumetric Ambient Glow (Vibrant & Rich in both light and dark mode) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        {/* Prominent Orange Core Bloom */}
        <div 
          className="absolute -top-24 right-1/4 w-[750px] h-[550px] bg-gradient-to-br from-orange-500/25 via-amber-500/20 to-transparent rounded-full blur-[110px] beam-glow" 
        />
        {/* Subtle secondary ambient fill */}
        <div 
          className="absolute top-20 left-10 w-[600px] h-[600px] bg-gradient-to-tr from-blue-500/10 via-cyan-500/10 to-transparent rounded-full blur-[140px]" 
        />
        {/* Subtle grid pattern */}
        <div 
          className="absolute inset-0 bg-[linear-gradient(to_right,var(--line)_1px,transparent_1px),linear-gradient(to_bottom,var(--line)_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_65%_50%_at_50%_35%,#000_70%,transparent_100%)] opacity-40" 
        />
      </div>

      <div className="relative max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Main Hero 2-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          
          {/* LEFT COLUMN: Headline & CTAs (col-span-5) */}
          <div className="lg:col-span-5 space-y-6 text-left z-10">

            {/* Main Title */}
            <MotionReveal direction="up" delayMs={50}>
              <h1 className="text-4xl sm:text-5xl xl:text-6xl font-extrabold tracking-tight text-[var(--text)] font-heading leading-[1.12]">
                Quantify Influencer Value &{' '}
                <span className="block bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 bg-clip-text text-transparent pb-1">
                  Amplify Brand Resonance
                </span>
              </h1>
            </MotionReveal>

            {/* Subtitle with WCAG AA compliant contrast */}
            <MotionReveal direction="up" delayMs={100}>
              <p className="max-w-xl text-base sm:text-lg text-[var(--muted)] font-medium leading-relaxed">
                The unified intelligence platform for enterprise brands and agency leaders. Track real audience sentiment, audit vetted creator rosters, and prove bottom-line conversion lift beyond vanity metrics.
              </p>
            </MotionReveal>

            {/* Clear Primary & Secondary CTAs */}
            <MotionReveal direction="up" delayMs={150}>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-2">
                <Link
                  href="/dashboard"
                  className="px-8 py-4 rounded-full font-black text-sm bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-[#070B12] flex items-center justify-center gap-2 shadow-[0_4px_24px_rgba(249,115,22,0.35)] transition-all transform hover:-translate-y-0.5 cursor-pointer"
                >
                  <span>Explore Live Dashboard</span>
                  <ArrowRight size={16} className="stroke-[2.5]" />
                </Link>

                <Link
                  href="/register"
                  className="px-7 py-4 rounded-full font-bold text-sm bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--text)] border border-[var(--line)] flex items-center justify-center gap-2 transition-all hover:border-orange-500/50 cursor-pointer shadow-sm"
                >
                  <Plus size={16} className="text-orange-500" />
                  <span>Create Workspace</span>
                </Link>
              </div>
            </MotionReveal>

            {/* Social Proof Micro-metrics */}
            <MotionReveal direction="up" delayMs={200}>
              <div className="flex items-center gap-6 pt-4 border-t border-[var(--line)] text-xs font-semibold text-[var(--muted)]">
                <div>
                  <span className="text-lg font-extrabold text-[var(--text)] block font-mono">1.2M+</span>
                  <span className="text-xs">Comments Audited</span>
                </div>
                <div className="h-6 w-[1px] bg-[var(--line)]" />
                <div>
                  <span className="text-lg font-extrabold text-[var(--text)] block font-mono">98.4%</span>
                  <span className="text-xs">Authenticity Accuracy</span>
                </div>
                <div className="h-6 w-[1px] bg-[var(--line)]" />
                <div>
                  <span className="text-lg font-extrabold text-orange-500 block font-mono">3.8x</span>
                  <span className="text-xs">Average ROI Lift</span>
                </div>
              </div>
            </MotionReveal>
          </div>

          {/* RIGHT COLUMN: Full Width Unclipped Mockup (col-span-7) */}
          <div className="lg:col-span-7 relative flex items-center justify-center lg:justify-end">
            
            <MotionReveal direction="left" delayMs={150} className="w-full max-w-[680px]">
              <div className="relative w-full select-none">
                
                {/* Outer Glass Terminal Chassis */}
                <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)]/95 shadow-[0_24px_64px_-12px_rgba(17,23,34,0.18),0_0_32px_rgba(249,115,22,0.15)] p-5 sm:p-6 backdrop-blur-xl space-y-5">
                  
                  {/* Terminal Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--line)]">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center shadow-md shrink-0">
                        <span className="text-xs font-black text-[#070B12]">S</span>
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-[var(--text)] font-heading leading-tight">
                          Campaign Intelligence Suite
                        </div>
                        <span className="text-xs font-medium text-[var(--muted)]">
                          Live Active Portfolio · Demo Environment
                        </span>
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs font-bold shrink-0">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Auditing 24 Deliverables</span>
                    </div>
                  </div>

                  {/* The TWO Core Memorable Numbers (Big & Bold) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    
                    {/* KEY NUMBER 1: Verified Net Sentiment */}
                    <div className="bg-[var(--bg)] border border-[var(--line)] rounded-2xl p-5 relative overflow-hidden flex flex-col justify-between space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[var(--muted)] uppercase tracking-wider">
                          Net Audience Sentiment
                        </span>
                        <span className="pill pill-positive text-xs">
                          +14% vs benchmark
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="type-metric text-3xl sm:text-4xl text-[var(--text)]">
                          78% <span className="text-xs font-normal text-[var(--muted)]">Positive Score</span>
                        </div>
                        <p className="text-xs text-[var(--muted)] font-medium">
                          NLP parsed across Instagram, TikTok & YouTube comments
                        </p>
                      </div>

                      {/* Mini Sentiment Bar */}
                      <div className="space-y-1.5 pt-2 border-t border-[var(--line)]">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-emerald-500">68% Pos</span>
                          <span className="text-blue-500">22% Neu</span>
                          <span className="text-rose-500">10% Neg</span>
                        </div>
                        <div className="w-full h-2 rounded-full overflow-hidden flex bg-[var(--line)]">
                          <div className="bg-emerald-500 h-full" style={{ width: '68%' }} />
                          <div className="bg-blue-500 h-full" style={{ width: '22%' }} />
                          <div className="bg-rose-500 h-full" style={{ width: '10%' }} />
                        </div>
                      </div>
                    </div>

                    {/* KEY NUMBER 2: Conversion Lift */}
                    <div className="bg-[var(--bg)] border border-[var(--line)] rounded-2xl p-5 relative overflow-hidden flex flex-col justify-between space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[var(--muted)] uppercase tracking-wider">
                          Verified Conversion Lift
                        </span>
                        <span className="pill pill-positive text-xs">
                          High Performance
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="type-metric text-3xl sm:text-4xl text-orange-500">
                          +42.4% <span className="text-xs font-normal text-[var(--muted)]">ROI Lift</span>
                        </div>
                        <p className="text-xs text-[var(--muted)] font-medium">
                          $148,200 attributed sales revenue generated
                        </p>
                      </div>

                      {/* Sparkline wave */}
                      <div className="h-8 w-full pt-1">
                        <svg viewBox="0 0 200 35" preserveAspectRatio="none" className="w-full h-full">
                          <path d="M0,30 Q45,22 90,26 T140,12 L200,6 L200,35 L0,35 Z" fill="rgba(249,115,22,0.15)" />
                          <path d="M0,30 Q45,22 90,26 T140,12 L200,6" fill="none" stroke="#F97316" strokeWidth="2.5" />
                        </svg>
                      </div>
                    </div>

                  </div>

                  {/* Tangible Live Stream: West African & Global Vernacular NLP Stream */}
                  <div className="bg-[var(--bg)] border border-[var(--line)] rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        Live Multi-Dialect NLP Stream
                      </span>
                      <span className="text-xs text-[var(--muted)] font-mono">English · Pidgin · Slang</span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--line)] flex items-center justify-between gap-3 shadow-xs">
                        <span className="font-medium text-[var(--text)] text-xs truncate max-w-[62%] sm:max-w-[70%]">
                          &ldquo;Omo this gadget mad gan! Where person fit buy am?&rdquo;
                        </span>
                        <span className="pill pill-positive shrink-0 text-xs whitespace-nowrap">
                          +96% Purchase Intent
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--line)] flex items-center justify-between gap-3 shadow-xs">
                        <span className="font-medium text-[var(--text)] text-xs truncate max-w-[62%] sm:max-w-[70%]">
                          &ldquo;Delivery reach Abuja in 24 hours sharp! Good customer service&rdquo;
                        </span>
                        <span className="pill pill-positive shrink-0 text-xs whitespace-nowrap">
                          +94% Brand Affinity
                        </span>
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            </MotionReveal>

          </div>
        </div>
      </div>
    </section>
  );
};
