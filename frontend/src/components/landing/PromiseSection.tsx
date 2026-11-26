'use client';

import React from 'react';

export const PromiseSection: React.FC = () => {
  return (
    <section className="promise-section">
      <div className="promise-card reveal scale">
        <div className="promise-inner">
          <div className="eyebrow">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
            <span>Our Promise</span>
          </div>
          <h2>The Senti <em>Pact.</em></h2>
          <p>
            Every number we show you, we stand behind. Every insight, audited.
            Every claim, sourced. This is not a marketing line — it&apos;s the
            operating principle behind every line of code we ship.
          </p>

          <div className="promise-list">
            <div className="promise-item">
              <div className="ic">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              </div>
              <span>If we can&apos;t prove a number, we won&apos;t show it to you.</span>
            </div>
            <div className="promise-item">
              <div className="ic">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              </div>
              <span>If our model gets something wrong, we&apos;ll say so — and fix it.</span>
            </div>
            <div className="promise-item">
              <div className="ic">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              </div>
              <span>If you leave, your data leaves with you. Always.</span>
            </div>
            <div className="promise-item">
              <div className="ic">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              </div>
              <span>If we ever stop listening to audiences, we&apos;ve failed. Call us out.</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
