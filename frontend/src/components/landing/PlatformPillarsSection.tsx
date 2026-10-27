'use client';

import React from 'react';

export const PlatformPillarsSection: React.FC = () => {
  return (
    <section className="section" id="platform">
      <div className="container">
        <div className="sec-head center reveal">
          <div className="eyebrow">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
            <span>What Changes</span>
          </div>
          <h2 className="sec-title">
            Feel the difference<br />
            <em>the moment it goes live.</em>
          </h2>
          <p className="sec-sub">
            Three quiet shifts that turn influencer campaigns from guesswork into
            the most trusted part of your media plan.
          </p>
        </div>

        <div className="pillars">
          <div className="pillar p1 reveal">
            <div className="icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="M2 12h20M12 2a15 15 0 0 1 4 10 15 15 0 0 1-4 10 15 15 0 0 1-4-10 15 15 0 0 1 4-10z" />
              </svg>
            </div>
            <h3>Read the Room</h3>
            <p>
              Every comment, in every dialect — Pidgin, Sheng, Yoruba-English,
              youth slang — understood the way a human would. Genuine excitement
              never gets lost as &ldquo;neutral.&rdquo;
            </p>
          </div>

          <div className="pillar p2 reveal d1">
            <div className="icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="M9 12l2 2 4-4" />
              </svg>
            </div>
            <h3>Trust What You See</h3>
            <p>
              Bots, comment pods, and phantom followers quietly filtered out
              before a single dollar is committed. What remains is a real,
              breathing audience — verified.
            </p>
          </div>

          <div className="pillar p3 reveal d2">
            <div className="icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <h3>See the Signal</h3>
            <p>
              Purchase intent, delivery questions, promo-code requests — surfaced
              from the noise so your team knows exactly which creators are
              quietly driving revenue.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
