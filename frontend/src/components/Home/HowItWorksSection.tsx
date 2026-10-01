'use client';

import React from 'react';
import { UserCheck, Rocket, BarChart3, FileSpreadsheet, ArrowRight } from 'lucide-react';
import { MotionReveal } from '@/components/ui/MotionReveal';

export const HowItWorksSection: React.FC = () => {
  const steps = [
    {
      number: '01',
      title: 'Discover & Vet Creators',
      description: 'Search vetted influencers across tiers, inspect resonance efficiency scores, and build targeted campaign rosters.',
      icon: UserCheck
    },
    {
      number: '02',
      title: 'Deploy Predictive Proposals',
      description: 'Stage 1 algorithmic modeling forecasts reach, view velocity, and estimated engagement before spending a dollar.',
      icon: Rocket
    },
    {
      number: '03',
      title: 'Audit Live Sentiment Streams',
      description: 'Our proprietary Centi-Score™ model classifies audience comments in real time, isolating positive sentiment from backlash.',
      icon: BarChart3
    },
    {
      number: '04',
      title: 'Export & Scale Campaign ROI',
      description: 'Generate polished client-facing PDF reports with sentiment breakdowns, performance benchmarks, and actionable insights.',
      icon: FileSpreadsheet
    }
  ];

  return (
    <section id="how-it-works" className="py-20 md:py-28 bg-[var(--surface)] text-[var(--text)] border-b border-[var(--line)] transition-colors">
      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        
        {/* Header */}
        <MotionReveal direction="up">
          <div className="flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 text-orange-500 text-xs font-bold uppercase tracking-wider mb-4 border border-orange-500/30">
              <span>Workflow Architecture</span>
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-[var(--text)] font-heading max-w-3xl leading-tight">
              How Sentimentri Works
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[var(--muted)] max-w-2xl font-normal leading-relaxed">
              From talent onboarding to executive board-ready analytics in 4 simple stages.
            </p>
          </div>
        </MotionReveal>

        {/* Steps Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <MotionReveal key={step.number} direction="up" delayMs={idx * 100}>
                <div
                  className="p-6 rounded-2xl border border-[var(--line)] bg-[var(--surface)] relative flex flex-col justify-between hover:border-orange-500/50 transition-all group shadow-lg h-full"
                >
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <span className="text-2xl font-black font-mono text-orange-500 group-hover:scale-110 transition-transform">
                        {step.number}
                      </span>
                      <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/25 flex items-center justify-center text-orange-500">
                        <Icon size={18} />
                      </div>
                    </div>

                    <h3 className="text-base font-bold text-[var(--text)] font-heading mb-2.5">
                      {step.title}
                    </h3>
                    <p className="text-xs text-[var(--muted)] leading-relaxed font-normal">
                      {step.description}
                    </p>
                  </div>

                  <div className="pt-6 mt-6 border-t border-[var(--line)] flex items-center text-xs font-bold text-[var(--muted)] group-hover:text-orange-500 transition-colors">
                    <span>Phase {step.number} Protocol</span>
                    <ArrowRight size={14} className="ml-2 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </MotionReveal>
            );
          })}
        </div>

      </div>
    </section>
  );
};
