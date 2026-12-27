'use client';

import React from 'react';

const scoreLegend = [
  { label: 'Audience sentiment', weight: '30%', color: '#3b82f6' },
  { label: 'Audience participation', weight: '30%', color: '#06b6d4' },
  { label: 'Conversation quality', weight: '20%', color: '#14b8a6' },
  { label: 'Posting consistency', weight: '20%', color: '#6366f1' },
];

export const VerifiedAudienceSection: React.FC = () => {
  return (
    <section className="section home-photo-feature" id="authenticity">
      <div className="container">
        <div className="feature reverse">
          <div className="feature-copy reveal">
            <div className="eyebrow">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
              <span>The Senti Score</span>
            </div>
            <h2>One score that tells the <em>creator&apos;s story.</em></h2>
            <p>
              Every creator on your roster gets a single Senti Score from 0 to 100.
              It shows what their audience feels, how they respond, and how reliably
              the creator shows up, so you see the story behind the numbers.
            </p>
            <div className="feature-list">
              <div className="feature-list-item">
                <div className="ic">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>
                  <strong>Audience sentiment:</strong> Do people love or reject this
                  creator? How the audience feels, post after post.
                </span>
              </div>
              <div className="feature-list-item">
                <div className="ic">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>
                  <strong>Audience participation:</strong> How much of the audience
                  watches, and how many of those react.
                </span>
              </div>
              <div className="feature-list-item">
                <div className="ic">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>
                  <strong>Conversation quality:</strong> Real conversation versus
                  emoji spam and copy-paste pods.
                </span>
              </div>
              <div className="feature-list-item">
                <div className="ic">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>
                  <strong>Posting consistency:</strong> Do they show up regularly?
                  Measured over the last 30 days.
                </span>
              </div>
            </div>
          </div>

          <div className="feature-visual senti-score-visual reveal from-r d1">
            <div className="senti-score-glass-card" aria-label="Senti Score breakdown card">
              <div className="senti-score-glass-glow" aria-hidden="true" />

              <div className="senti-score-glass-header">
                <div className="senti-score-glass-title">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 17l6-6 4 4 8-8" />
                    <path d="M17 7h4v4" />
                  </svg>
                  <span>Senti Score</span>
                </div>
                <span className="senti-score-glass-badge">High · 70–100</span>
              </div>

              <div className="senti-score-doughnut-wrap">
                <div className="senti-score-doughnut">
                  <svg viewBox="0 0 180 180" className="senti-score-doughnut-svg" aria-hidden="true">
                    <defs>
                      <linearGradient id="sentiScoreSectionGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#3b82f6" />
                        <stop offset="55%" stopColor="#06b6d4" />
                        <stop offset="100%" stopColor="#14b8a6" />
                      </linearGradient>
                    </defs>
                    <circle cx="90" cy="90" r="74" className="senti-score-doughnut-track" />
                    <circle
                      cx="90"
                      cy="90"
                      r="74"
                      stroke="url(#sentiScoreSectionGrad)"
                      strokeDasharray="465"
                      strokeDashoffset="116.25"
                      className="senti-score-doughnut-fill"
                    />
                  </svg>
                  <div className="senti-score-doughnut-center">
                    <strong>75</strong>
                    <span>out of 100</span>
                  </div>
                </div>
                <p className="senti-score-doughnut-caption">
                  Built from last 10 organic posts · 30-day window
                </p>
              </div>

              <div className="senti-score-legend" role="list" aria-label="Senti Score components">
                {scoreLegend.map((item) => (
                  <div key={item.label} className="senti-score-legend-item" role="listitem">
                    <span className="senti-score-legend-left">
                      <span
                        className="senti-score-legend-dot"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span className="senti-score-legend-name">{item.label}</span>
                    </span>
                    <span className="senti-score-legend-weight">{item.weight}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
