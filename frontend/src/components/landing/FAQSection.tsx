'use client';

import React, { useState } from 'react';

interface FAQItem {
  q: string;
  a: string;
}

const faqs: FAQItem[] = [
  {
    q: 'What makes Centi-Score™ different from engagement rate?',
    a: 'Traditional engagement treats a bot comment identically to a real purchase inquiry. Centi-Score™ reads the actual sentiment, emotion and intent inside every comment — giving you a true picture of whether an audience is genuinely excited, quietly curious, or beginning to lose interest.',
  },
  {
    q: 'How does Senti handle Pidgin, slang, and dialect?',
    a: 'Our Lexicon Engine is trained on Nigerian Pidgin, Ghanaian vernacular, Kenyan Sheng and youth social idioms. Generic tools miss these entirely and mislabel them as neutral. We read them exactly as they were meant — with all the humour, urgency and warmth intact.',
  },
  {
    q: 'Can agencies manage multiple client brands securely?',
    a: 'Yes. Every client gets a fully isolated vault with permission-scoped members, separate budgets and white-labelled executive reports. Nothing crosses over, ever. Your clients\' data stays theirs — and yours stays yours.',
  },
  {
    q: 'Which platforms are supported?',
    a: 'Instagram Reels, TikTok, YouTube Shorts and X. Real-time ingestion with no manual scraping. If it has comments, we can read them.',
  },
  {
    q: 'Stage One versus Stage Two — how do they work together?',
    a: 'Stage One simulates reach, engagement and expected sentiment before you sign — so you walk into negotiations with evidence instead of hope. Stage Two tracks the live campaign: comment telemetry, pacing, friction alerts, and the final report your board will actually read.',
  },
  {
    q: 'How fast can we onboard an existing roster?',
    a: 'Import by CSV, or add creators manually in minutes. We immediately audit their recent activity to establish a baseline score and verified audience fidelity. Most teams go from signup to their first insight in under ten minutes.',
  },
];

export const FAQSection: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggle = (index: number) => {
    setOpenIndex((prev) => (prev === index ? null : index));
  };

  return (
    <section className="section" id="faq">
      <div className="container">
        <div className="sec-head center reveal">
          <div className="eyebrow">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <span>Questions</span>
          </div>
          <h2 className="sec-title">
            Everything you need <em>to know.</em>
          </h2>
        </div>

        <div className="faq-wrap">
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div key={index} className={`faq reveal${isOpen ? ' open' : ''}`}>
                <button
                  type="button"
                  className="faq-q"
                  onClick={() => toggle(index)}
                  aria-expanded={isOpen}
                >
                  <strong>{faq.q}</strong>
                  <div className="faq-icon">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </div>
                </button>
                <div className="faq-a">
                  <div className="faq-a-inner">
                    <p>{faq.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
