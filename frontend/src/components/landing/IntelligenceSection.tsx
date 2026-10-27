'use client';

import React from 'react';

export const IntelligenceSection: React.FC = () => {
  return (
    <section className="section tighter" id="intelligence">
      <div className="container">
        <div className="feature">
          <div className="feature-copy reveal">
            <div className="eyebrow">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2v20M2 12h20" />
              </svg>
              <span>Dialect-Calibrated</span>
            </div>
            <h3>The only engine that speaks <em>your audience&apos;s language.</em></h3>
            <p>
              Global sentiment tools miss the warmth, the wit, the exact tone of
              West African and diaspora audiences. Ours doesn&apos;t. Every comment is
              read the way it was meant — with all its humour, urgency and heart.
            </p>
            <div className="feature-list">
              <div className="feature-list-item">
                <div className="ic">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Native Pidgin, Sheng, Yoruba-English and youth vernacular</span>
              </div>
              <div className="feature-list-item">
                <div className="ic">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Emotional nuance — sarcasm, delight, curiosity — all preserved</span>
              </div>
              <div className="feature-list-item">
                <div className="ic">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Reads across Instagram, TikTok, YouTube and X in real time</span>
              </div>
            </div>
          </div>

          <div className="feature-visual reveal from-l d1">
            <img src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=900&q=80" alt="Team reading audience insights" />
            <div className="visual-chip">
              <div className="ic">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <div className="info">
                <strong>&ldquo;Omo this is mad&rdquo;</strong>
                <span>Read as: delighted · high intent</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
