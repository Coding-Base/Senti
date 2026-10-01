'use client';

import React from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/Home/Navbar';
import { HeroSection } from '@/components/Home/HeroSection';
import { StatsSection } from '@/components/Home/StatsSection';
import { CantiScoreSimulatorSection } from '@/components/Home/CantiScoreSimulatorSection';
import { InfluencerManagementSection } from '@/components/Home/InfluencerManagementSection';
import { BrandAdvertisingSection } from '@/components/Home/BrandAdvertisingSection';
import { SentimentAnalyticsSection } from '@/components/Home/SentimentAnalyticsSection';
import { ComparisonSection } from '@/components/Home/ComparisonSection';
import { HowItWorksSection } from '@/components/Home/HowItWorksSection';
import { TestimonialsSection } from '@/components/Home/TestimonialsSection';
import { FAQSection } from '@/components/Home/FAQSection';
import { Footer } from '@/components/Home/Footer';
import { MotionReveal } from '@/components/ui/MotionReveal';
import { ArrowRight, Sparkles } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col font-body selection:bg-orange-500/25 selection:text-orange-500 transition-colors">
      {/* Top Navigation */}
      <Navbar />

      <main className="flex-1">
        {/* 1. Hero Section with 3D Perspective Screen Animation & Social Tiles */}
        <HeroSection />

        {/* 2. 5-Item Feature Bar & Benchmarks / Promo Card */}
        <StatsSection />

        {/* 3. Interactive Live Centi-Score™ Simulator Widget */}
        <CantiScoreSimulatorSection />

        {/* 4. Feature Deep Dive 1: Influencer Suite */}
        <InfluencerManagementSection />

        {/* 5. Feature Deep Dive 2: Brand Advertising & Campaign Operations */}
        <BrandAdvertisingSection />

        {/* 6. Feature Deep Dive 3: Proprietary Sentiment & Centi-Score NLP */}
        <SentimentAnalyticsSection />

        {/* 7. Strategic Advantage: Legacy Vanity Metrics vs Sentimentri */}
        <ComparisonSection />

        {/* 8. Workflow Architecture: How It Works */}
        <HowItWorksSection />

        {/* 9. Executive Social Proof & Verified Case Studies */}
        <TestimonialsSection />

        {/* 10. Frequently Asked Questions */}
        <FAQSection />

        {/* 11. High-Impact Call to Action Banner */}
        <section className="py-20 md:py-28 bg-[var(--surface)] border-b border-[var(--line)] relative overflow-hidden transition-colors">
          {/* Subtle Ambient Radial Highlight */}
          <div 
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-gradient-to-r from-orange-500/15 via-amber-500/10 to-blue-600/15 rounded-full blur-[140px] pointer-events-none" 
            aria-hidden="true" 
          />

          <MotionReveal direction="up">
            <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 text-orange-500 text-xs font-bold uppercase tracking-wider border border-orange-500/30">
                <Sparkles size={14} className="text-orange-500" />
                <span>Ready for Measurable Campaign Growth?</span>
              </div>

              <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-[var(--text)] font-heading leading-tight tracking-tight">
                Start Making Data-Backed Influencer & Advertising Decisions Today
              </h2>

              <p className="max-w-2xl mx-auto text-sm sm:text-base text-[var(--muted)] font-normal leading-relaxed">
                Join leading agency operators and brand marketers using Sentimentri to eliminate vanity metrics, predict campaign reach, and maximize audience sentiment resonance.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
                <Link
                  href="/dashboard"
                  className="px-8 py-3.5 rounded-full font-black text-sm bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-[#070B12] flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(249,115,22,0.35)] transition-all transform hover:-translate-y-0.5 w-full sm:w-auto cursor-pointer"
                >
                  <span>Launch Workspace Dashboard</span>
                  <ArrowRight size={16} className="stroke-[2.5]" />
                </Link>
                <Link
                  href="/register"
                  className="px-8 py-3.5 rounded-full font-bold text-sm bg-[var(--bg)] hover:bg-[var(--surface-hover)] text-[var(--text)] border border-[var(--line)] flex items-center justify-center gap-2 backdrop-blur-md transition-all hover:border-orange-500/50 w-full sm:w-auto cursor-pointer shadow-sm"
                >
                  Create Agency Account
                </Link>
              </div>
            </div>
          </MotionReveal>
        </section>
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}
