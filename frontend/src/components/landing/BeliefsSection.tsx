'use client';

import React from 'react';

export const BeliefsSection: React.FC = () => {
  return (
    <section className="section">
      <div className="container">
        <div className="sec-head center reveal">
          <div className="eyebrow">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4-6.2-4.6-6.2 4.6 2.4-7.4L2 9.4h7.6z" />
            </svg>
            <span>What We Believe</span>
          </div>
          <h2 className="sec-title">
            Four principles we won&apos;t <em>trade away.</em>
          </h2>
          <p className="sec-sub">
            These are not marketing words. They&apos;re the rules we work by, every
            single day, for every single customer.
          </p>
        </div>

        <div className="values-grid">
          <div className="value-card reveal">
            <span className="value-num">01</span>
            <h3>Listen First</h3>
            <p>
              We believe the smallest voice in the room is often the truest.
              Before we speak, before we sell, before we build — we read. The
              audience is the only expert worth listening to.
            </p>
          </div>

          <div className="value-card reveal d1">
            <span className="value-num">02</span>
            <h3>Tell the Truth</h3>
            <p>
              We would rather show you an uncomfortable number than a flattering
              one. Trust is the only metric that compounds. Everything else is
              noise dressed up as insight.
            </p>
          </div>

          <div className="value-card reveal d2">
            <span className="value-num">03</span>
            <h3>Honour the Craft</h3>
            <p>
              Great marketing isn&apos;t luck. It&apos;s taste, patience, and a deep
              respect for the people watching. We build tools that help brands
              earn their audience — not steal their attention.
            </p>
          </div>

          <div className="value-card reveal d3">
            <span className="value-num">04</span>
            <h3>Remember the Human</h3>
            <p>
              Behind every comment is a person. Behind every follow, a decision.
              We never forget that the numbers we show you are made of real
              lives, real Tuesdays, real choices.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
