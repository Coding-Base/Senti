'use client';

import React, { useState } from 'react';

interface FAQItem {
  q: string;
  a: string;
}

const faqs: FAQItem[] = [
  {
    q: 'How is Senti different from engagement rate?',
    a: 'Engagement counts interactions. Senti looks at what comments mean — sentiment, emotion, and intent — to help you understand how an audience is responding.',
  },
  {
    q: 'Can Senti understand local language and slang?',
    a: 'Senti is built to read dialect and mixed-language comments in context, including Pidgin, Sheng, and youth slang.',
  },
  {
    q: 'Can agencies manage multiple client brands?',
    a: 'Yes. Senti supports separate client workspaces, member permissions, budgets, and reporting.',
  },
  {
    q: 'Which platforms are supported?',
    a: 'Senti supports Instagram, TikTok, YouTube, and X.',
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
            <span>Common questions</span>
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
