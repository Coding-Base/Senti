'use client';

import React, { useState } from 'react';
import { HelpCircle, ChevronDown } from 'lucide-react';
import { MotionReveal } from '@/components/ui/MotionReveal';

export const FAQSection: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: 'What makes Centi-Score™ fundamentally different from conventional engagement rates?',
      a: 'Traditional engagement formulas simply divide likes and comments by followers, which treats a bot comment ("nice pic dm us") identically to a high-intent purchase inquiry. Centi-Score™ uses semantic NLP to evaluate audience sentiment, emotional valence, and purchase intent, giving you a true 0-100 metric of brand resonance.'
    },
    {
      q: 'How does Sentimentri handle regional language nuances, slang, and Pidgin English?',
      a: 'Generic foreign NLP models consistently fail on African social media by miscategorizing colloquial excitement as negative or neutral. The Sentimentri Lexicon Engine is explicitly trained on Nigerian Pidgin, Ghanaian vernacular, Kenyan Sheng, and youth social media slang, ensuring accurate polarity classification.'
    },
    {
      q: 'Can marketing agencies manage multiple client brands with restricted team permissions?',
      a: 'Yes. Sentimentri includes native Multi-Client Agency Vaults. You can create isolated workspaces for each client, set member roles (Owner, Admin, Viewer), segregate campaign budgets, and generate white-labeled PDF proposals and executive performance summaries.'
    },
    {
      q: 'Which social media platforms are currently supported for sentiment telemetry?',
      a: 'Sentimentri ingests real-time video impressions, replies, and audience comment streams across Instagram Reels, TikTok, YouTube Shorts, and X (formerly Twitter).'
    },
    {
      q: 'What is the distinction between Stage 1 Predictive Proposals and Stage 2 Live Execution?',
      a: 'Stage 1 allows brands and agencies to model campaign proposals before signing contracts. The algorithm simulates expected reach, engagement volume, and sentiment score based on past creator performance. Once approved, the campaign moves to Stage 2 for live tracking, real-time comment telemetry, and budget pacing alerts.'
    },
    {
      q: 'How quickly can our team onboard an existing creator roster into the platform?',
      a: 'You can import your roster via CSV or manually index creators in minutes. Once added, the Sentimentri crawler immediately audits the creator’s recent social activity to calculate their initial Centi-Score™ baseline and verified audience fidelity.'
    }
  ];

  return (
    <section className="py-20 md:py-28 bg-[var(--surface)] text-[var(--text)] border-b border-[var(--line)] relative overflow-hidden transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        
        {/* Header */}
        <MotionReveal direction="up">
          <div className="flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 text-orange-500 text-xs font-bold uppercase tracking-wider mb-4 border border-orange-500/30">
              <HelpCircle size={14} />
              <span>Got Questions?</span>
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-[var(--text)] font-heading max-w-2xl leading-tight">
              Frequently Asked Questions
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[var(--muted)] font-normal leading-relaxed">
              Everything you need to know about the Sentimentri platform, Centi-Score™, and agency workspaces.
            </p>
          </div>
        </MotionReveal>

        {/* Accordion List */}
        <MotionReveal direction="up" delayMs={150}>
          <div className="space-y-3.5">
            {faqs.map((faq, index) => {
              const isOpen = openIndex === index;
              return (
                <div
                  key={index}
                  className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                    isOpen 
                      ? 'border-orange-500/50 bg-[var(--bg)] shadow-md' 
                      : 'border-[var(--line)] bg-[var(--bg)]/60 hover:border-slate-400'
                  }`}
                >
                  <button
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                    className="w-full p-5 sm:p-6 text-left flex items-center justify-between gap-4 cursor-pointer focus:outline-none"
                    aria-expanded={isOpen}
                  >
                    <span className="text-sm sm:text-base font-bold text-[var(--text)] font-heading">
                      {faq.q}
                    </span>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-transform duration-300 ${
                      isOpen ? 'rotate-180 bg-orange-500 text-[#070B12]' : 'bg-[var(--surface)] text-[var(--muted)] border border-[var(--line)]'
                    }`}>
                      <ChevronDown size={16} />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 sm:px-6 sm:pb-6 text-xs sm:text-sm text-[var(--muted)] leading-relaxed border-t border-[var(--line)]/60 pt-4">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </MotionReveal>

      </div>
    </section>
  );
};
