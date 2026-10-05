'use client';

import React from 'react';
import { Star, ShieldCheck, Quote, Building2 } from 'lucide-react';
import { MotionReveal } from '@/components/ui/MotionReveal';

export const TestimonialsSection: React.FC = () => {
  const testimonials = [
    {
      quote:
        'Sentimentri prevented our agency from signing a lifestyle creator with 1.2M followers whose audience was 78% bots. That single Centi-Score™ audit saved our client $45,000 in wasted media budget.',
      author: 'Babajide Adeleke',
      role: 'Managing Director',
      company: 'Pulse Media Group & Partners',
      metrics: 'Saved $45K & 94% Bot Avoidance',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80',
    },
    {
      quote:
        'The Pidgin English and youth slang sentiment classifier is unmatched. It correctly parsed our audience enthusiasm and buying intent when traditional US tools labeled 80% of our customer comments as neutral.',
      author: 'Chiamaka Nwosu',
      role: 'Head of Brand Marketing',
      company: 'AfriPay Global Fintech',
      metrics: '+4.2x Purchase Conversion Lift',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=120&auto=format&fit=crop&q=80',
    },
    {
      quote:
        'Managing 14 enterprise client brands in separate vaults with custom PDF export has transformed our client quarterly reviews. Our brand recall lift increased by 42% in our very first quarter on Sentimentri.',
      author: 'Tariq Al-Mansoor',
      role: 'VP of Media Strategy',
      company: 'OmniChannel Advertising UK',
      metrics: '+42% Measured Brand Recall',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&auto=format&fit=crop&q=80',
    },
  ];

  return (
    <section className="py-20 md:py-28 bg-[var(--bg)] text-[var(--text)] border-b border-[var(--line)] relative overflow-hidden transition-colors">
      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        
        {/* Header */}
        <MotionReveal direction="up">
          <div className="flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 text-orange-500 text-xs font-bold uppercase tracking-wider mb-4 border border-orange-500/30">
              <ShieldCheck size={14} />
              <span>Executive Social Proof</span>
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-[var(--text)] font-heading max-w-3xl leading-tight">
              Trusted by High-Growth Brands & Global Agencies
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[var(--muted)] max-w-2xl font-normal leading-relaxed">
              Read how marketing directors and agency executives use Sentimentri to eliminate vanity metrics and maximize campaign resonance.
            </p>
          </div>
        </MotionReveal>

        {/* Testimonials 3-Card Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {testimonials.map((t, idx) => (
            <MotionReveal key={idx} direction="up" delayMs={idx * 120}>
              <div className="p-6 sm:p-7 rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-xl flex flex-col justify-between h-full hover:border-orange-500/40 transition-all group">
                
                <div className="space-y-4">
                  {/* Rating Stars & Metric Pill */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 text-amber-400">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} size={14} fill="currentColor" />
                      ))}
                    </div>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                      {t.metrics}
                    </span>
                  </div>

                  {/* Quote Body */}
                  <p className="text-xs sm:text-sm text-[var(--text)] leading-relaxed italic opacity-95">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                </div>

                {/* Author Info */}
                <div className="pt-6 mt-6 border-t border-[var(--line)] flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-full overflow-hidden ring-1 ring-[var(--line)] shrink-0 bg-slate-800">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={t.avatar}
                      alt={t.author}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[var(--text)] font-heading truncate">
                      {t.author}
                    </div>
                    <div className="text-xs text-[var(--muted)] truncate font-medium">
                      {t.role} • {t.company}
                    </div>
                  </div>
                </div>

              </div>
            </MotionReveal>
          ))}
        </div>

      </div>
    </section>
  );
};
