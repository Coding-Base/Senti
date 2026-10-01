'use client';

import React, { useState } from 'react';
import { 
  Sparkles, 
  Cpu, 
  MessageSquare, 
  CheckCircle2, 
  AlertTriangle, 
  TrendingUp, 
  ShieldCheck, 
  ArrowRight,
  Filter,
  DollarSign
} from 'lucide-react';
import { MotionReveal } from '@/components/ui/MotionReveal';

interface CampaignSimulation {
  id: string;
  category: string;
  title: string;
  sentiScore: number;
  intentScore: number;
  posRatio: number;
  fraudBlocked: number;
  comments: {
    user: string;
    text: string;
    sentiment: 'positive' | 'intent' | 'neutral' | 'spam';
    tag: string;
  }[];
}

export const CantiScoreSimulatorSection: React.FC = () => {
  const simulations: CampaignSimulation[] = [
    {
      id: 'tech',
      category: 'Consumer Tech',
      title: 'Flagship Smartphone Unboxing & Camera Test',
      sentiScore: 89,
      intentScore: 41.2,
      posRatio: 78,
      fraudBlocked: 99.4,
      comments: [
        {
          user: '@chidi_tech',
          text: 'The low-light stabilization is crazy! Where can I order in Lagos? Delivery takes how many days?',
          sentiment: 'intent',
          tag: 'High Purchase Intent (94%)'
        },
        {
          user: '@amara_vibe',
          text: 'Finally a phone battery that actually lasts 2 days straight. Adding this to cart now.',
          sentiment: 'positive',
          tag: 'Positive Sentiment (88%)'
        },
        {
          user: '@bot_promo99',
          text: 'DM FOR CHEAP CRYPTO SIGNALS AND INSTAGRAM FOLLOWERS FAST GUARANTEED!!',
          sentiment: 'spam',
          tag: 'Spam Deflected (99.8%)'
        },
        {
          user: '@kalu_gadgets',
          text: 'Abeg how much be the retail price for 256GB version? E dey available for Abuja showroom?',
          sentiment: 'intent',
          tag: 'Regional NLP: Price Inquiry'
        }
      ]
    },
    {
      id: 'beauty',
      category: 'Beauty & Skincare',
      title: 'Hydrating Glow Serum 14-Day Challenge',
      sentiScore: 92,
      intentScore: 46.5,
      posRatio: 84,
      fraudBlocked: 98.8,
      comments: [
        {
          user: '@zainab_glow',
          text: 'My skin cleared up completely in 10 days! Does your discount code work for the bundle pack?',
          sentiment: 'intent',
          tag: 'Promo Code & Cart Intent'
        },
        {
          user: '@folake_style',
          text: 'This texture feels super lightweight, no oily residue at all. 10/10 recommendation.',
          sentiment: 'positive',
          tag: 'Positive Resonance'
        },
        {
          user: '@user_90382910',
          text: '🔥🔥 check my profile bio for free cash giveaway link no verification 🔥🔥',
          sentiment: 'spam',
          tag: 'Bot Spam Deflected'
        },
        {
          user: '@ada_wellness',
          text: 'Is this formula safe for hyperpigmentation and sensitive skin types?',
          sentiment: 'neutral',
          tag: 'Ingredient Inquiry'
        }
      ]
    },
    {
      id: 'fintech',
      category: 'Fintech & Wealth',
      title: 'Automated High-Yield Savings & Virtual Card',
      sentiScore: 85,
      intentScore: 37.8,
      posRatio: 72,
      fraudBlocked: 99.7,
      comments: [
        {
          user: '@tunde_capital',
          text: 'Does the virtual USD card fund directly from Naira balance without international card fees?',
          sentiment: 'intent',
          tag: 'Feature Intent (High Value)'
        },
        {
          user: '@simi_codes',
          text: 'Onboarding took less than 2 minutes with BVN. Best mobile banking UX in years.',
          sentiment: 'positive',
          tag: 'Positive Retention Signal'
        },
        {
          user: '@free_airtime_bot',
          text: 'FREE 5000 NAIRA AIRTIME CLICK HERE NOW CLICK LINK IN BIO',
          sentiment: 'spam',
          tag: 'Phishing Deflected'
        },
        {
          user: '@obinna_trader',
          text: 'Just funded my savings lock. 16% per annum return is very competitive right now.',
          sentiment: 'positive',
          tag: 'High Intent Polarity'
        }
      ]
    }
  ];

  const [activeTab, setActiveTab] = useState<string>('tech');
  const activeSim = simulations.find(s => s.id === activeTab) || simulations[0];

  return (
    <section className="py-20 md:py-28 bg-[var(--bg)] text-[var(--text)] border-b border-[var(--line)] relative overflow-hidden transition-colors">
      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        
        {/* Header */}
        <MotionReveal direction="up">
          <div className="flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-500/10 text-orange-500 text-xs font-bold uppercase tracking-wider mb-4 border border-orange-500/30">
              <Cpu size={14} />
              <span>Interactive Live Demo</span>
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-[var(--text)] font-heading max-w-3xl leading-tight">
              Test-Drive the Centi-Score™ NLP Simulator
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[var(--muted)] max-w-2xl font-normal leading-relaxed">
              Select a sample campaign to watch our contextual NLP model filter bot noise, parse regional vernacular, and isolate high-converting purchase intent in real-time.
            </p>
          </div>
        </MotionReveal>

        {/* Tab Selectors */}
        <MotionReveal direction="up" delayMs={100}>
          <div className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
            {simulations.map(sim => (
              <button
                key={sim.id}
                onClick={() => setActiveTab(sim.id)}
                className={`px-5 py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-2 border ${
                  activeTab === sim.id
                    ? 'bg-orange-500 text-[#070B12] border-orange-500 shadow-[0_0_18px_rgba(249,115,22,0.35)] scale-105'
                    : 'bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)] border-[var(--line)] hover:border-orange-500/40'
                }`}
              >
                <span>{sim.category}</span>
              </button>
            ))}
          </div>
        </MotionReveal>

        {/* Interactive Simulation Dashboard View */}
        <MotionReveal direction="up" delayMs={200}>
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl p-6 sm:p-8 backdrop-blur-md">
            
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              
              {/* Left Column: Live Comment Stream Analysis */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
                  <div className="flex items-center gap-2">
                    <MessageSquare size={16} className="text-orange-500" />
                    <span className="text-xs font-bold text-[var(--text)] uppercase tracking-wider">
                      Live Audience Stream Telemetry
                    </span>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                    Live Stream Audited
                  </span>
                </div>

                <div className="space-y-3 pt-1">
                  {activeSim.comments.map((comment, index) => (
                    <div 
                      key={index}
                      className={`p-3.5 rounded-xl border transition-all text-xs ${
                        comment.sentiment === 'spam'
                          ? 'bg-[var(--status-negative-bg)] border-rose-500/30'
                          : comment.sentiment === 'intent'
                          ? 'bg-[var(--bg)] border-[var(--line)] hover:border-orange-500/30'
                          : 'bg-[var(--bg)] border-[var(--line)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="font-bold text-xs text-[var(--text)]">
                          {comment.user}
                        </span>
                        <span className={`pill text-xs font-bold ${
                          comment.sentiment === 'spam'
                            ? 'pill-negative line-through'
                            : comment.sentiment === 'intent'
                            ? 'pill-positive'
                            : 'pill-info'
                        }`}>
                          {comment.tag}
                        </span>
                      </div>
                      <p className={`text-xs sm:text-sm leading-relaxed font-medium ${
                        comment.sentiment === 'spam' 
                          ? 'text-[var(--status-negative-fg)]' 
                          : 'text-[var(--text)]'
                      }`}>
                        &ldquo;{comment.text}&rdquo;
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Column: Calculated Algorithm Metrics */}
              <div className="lg:col-span-5 space-y-5">
                <div className="border-b border-[var(--line)] pb-3">
                  <span className="text-xs font-bold text-[var(--text)] uppercase tracking-wider block">
                    Algorithmic Output Diagnostics
                  </span>
                  <span className="text-xs text-[var(--muted)] font-medium">
                    {activeSim.title}
                  </span>
                </div>

                {/* Score Meters with color discipline */}
                <div className="grid grid-cols-2 gap-3.5">
                  
                  {/* Centi-Score Gauge */}
                  <div className="p-4 rounded-xl border border-[var(--line)] bg-[var(--bg)] flex flex-col justify-between">
                    <span className="text-xs font-bold text-[var(--muted)] uppercase">
                      Centi-Score™
                    </span>
                    <div className="my-2">
                      <span className="type-metric text-3xl text-orange-500">
                        {activeSim.sentiScore}
                      </span>
                      <span className="text-xs font-bold text-[var(--muted)] font-mono">/100</span>
                    </div>
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 size={13} /> Elite Resonance
                    </span>
                  </div>

                  {/* Purchase Intent */}
                  <div className="p-4 rounded-xl border border-[var(--line)] bg-[var(--bg)] flex flex-col justify-between">
                    <span className="text-xs font-bold text-[var(--muted)] uppercase">
                      Purchase Intent
                    </span>
                    <div className="my-2">
                      <span className="type-metric text-3xl text-[var(--text)]">
                        {activeSim.intentScore}%
                      </span>
                    </div>
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      Conversion Signals
                    </span>
                  </div>

                  {/* Net Positive Emotion */}
                  <div className="p-4 rounded-xl border border-[var(--line)] bg-[var(--bg)] flex flex-col justify-between">
                    <span className="text-xs font-bold text-[var(--muted)] uppercase">
                      Positive Polarity
                    </span>
                    <div className="my-2">
                      <span className="type-metric text-3xl text-[var(--text)]">
                        {activeSim.posRatio}%
                      </span>
                    </div>
                    <span className="text-xs text-[var(--muted)] font-semibold">
                      Organic Sentiment
                    </span>
                  </div>

                  {/* Bot Fraud Filtered */}
                  <div className="p-4 rounded-xl border border-[var(--line)] bg-[var(--bg)] flex flex-col justify-between">
                    <span className="text-xs font-bold text-[var(--muted)] uppercase">
                      Fraud Deflection
                    </span>
                    <div className="my-2">
                      <span className="type-metric text-3xl text-[var(--text)]">
                        {activeSim.fraudBlocked}%
                      </span>
                    </div>
                    <span className="text-xs text-orange-500 font-bold">
                      Zero Budget Waste
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-orange-500/20 bg-orange-500/5 space-y-2">
                  <div className="text-xs font-bold text-[var(--text)] flex items-center gap-2">
                    <Sparkles size={14} className="text-orange-500" />
                    <span>Algorithmic Recommendation</span>
                  </div>
                  <p className="text-xs text-[var(--muted)] leading-relaxed font-normal">
                    This creator demonstrates strong audience alignment and verified conversion velocity. Recommended for immediate inclusion in Stage 2 Paid Campaign Deployment.
                  </p>
                </div>
              </div>

            </div>

          </div>
        </MotionReveal>

      </div>
    </section>
  );
};
