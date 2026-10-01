'use client';

import React from 'react';
import { Check, X, ShieldAlert, Zap, ArrowRight } from 'lucide-react';
import { MotionReveal } from '@/components/ui/MotionReveal';
import Link from 'next/link';

export const ComparisonSection: React.FC = () => {
  const comparisonItems = [
    {
      feature: 'Creator Evaluation Metric',
      legacy: 'Vanity follower counts easily inflated with bought bots',
      sentimentri: 'Audience Integrity Index with 99.4% automated fraud filtration',
    },
    {
      feature: 'Campaign Engagement Analysis',
      legacy: 'Raw like counts with zero context on actual consumer sentiment',
      sentimentri: 'Centi-Score™ classification of Positive, Neutral, and Friction polarity',
    },
    {
      feature: 'Regional Vernacular & Slang',
      legacy: 'Generic English models that misclassify Pidgin and youth culture idioms',
      sentimentri: 'Trained NLP contextual lexicon for West African and diaspora nuances',
    },
    {
      feature: 'Budget Allocation & Risk',
      legacy: 'Blind media spend based on guesswork with post-mortem reports',
      sentimentri: 'Stage 1 Predictive Proposals forecasting reach velocity before signing',
    },
    {
      feature: 'Agency & Multi-Client Ops',
      legacy: 'Scattered spreadsheets, leaked rates, and messy Google Drive folders',
      sentimentri: 'Isolated, role-permissioned client brand vaults with branded reporting',
    },
    {
      feature: 'Conversion Signals',
      legacy: 'Guessing customer interest based on generic comment volume',
      sentimentri: 'Automated Purchase Intent Extraction (Price, delivery, promo codes)',
    },
  ];

  return (
    <section className="py-20 md:py-28 bg-[var(--bg)] text-[var(--text)] border-b border-[var(--line)] relative overflow-hidden transition-colors">
      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        
        {/* Header */}
        <MotionReveal direction="up">
          <div className="flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 text-orange-500 text-xs font-bold uppercase tracking-wider mb-4 border border-orange-500/30">
              <Zap size={14} />
              <span>Strategic Advantage</span>
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-[var(--text)] font-heading max-w-3xl leading-tight">
              Why Leading Brands Abandon Vanity Metrics
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[var(--muted)] max-w-2xl font-normal leading-relaxed">
              Discover how shifting from surface-level engagement to sentiment resonance protects marketing spend and drives verifiable revenue.
            </p>
          </div>
        </MotionReveal>

        {/* Comparison Matrix Table */}
        <MotionReveal direction="up" delayMs={150}>
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] shadow-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="border-b border-[var(--line)] bg-[var(--surface)]">
                    <th className="p-4 sm:p-5 text-xs font-extrabold text-[var(--muted)] uppercase tracking-wider w-1/3">
                      Strategic Capability
                    </th>
                    <th className="p-4 sm:p-5 text-xs font-extrabold text-rose-500/80 uppercase tracking-wider w-1/3">
                      Legacy Influencer Marketing
                    </th>
                    <th className="p-4 sm:p-5 text-xs font-extrabold text-orange-500 uppercase tracking-wider w-1/3 bg-orange-500/5 border-l border-[var(--line)]">
                      The Sentimentri Standard
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)] text-xs sm:text-sm">
                  {comparisonItems.map((item, idx) => (
                    <tr key={idx} className="hover:bg-[var(--surface)]/50 transition-colors">
                      <td className="p-4 sm:p-5 font-bold text-[var(--text)]">
                        {item.feature}
                      </td>
                      <td className="p-4 sm:p-5 text-[var(--muted)]">
                        <div className="flex items-start gap-2.5">
                          <X size={16} className="text-rose-500 shrink-0 mt-0.5" />
                          <span>{item.legacy}</span>
                        </div>
                      </td>
                      <td className="p-4 sm:p-5 font-semibold text-[var(--text)] bg-orange-500/5 border-l border-[var(--line)]">
                        <div className="flex items-start gap-2.5">
                          <Check size={16} className="text-orange-500 shrink-0 mt-0.5 stroke-[2.5]" />
                          <span>{item.sentimentri}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </MotionReveal>

      </div>
    </section>
  );
};
