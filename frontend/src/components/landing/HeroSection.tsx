'use client';

import React from 'react';
import Link from 'next/link';

export const HeroSection: React.FC = () => {
  return (
    <section className="hero">
      <div className="hero-inner">
        <div className="hero-left">
          <div className="tag reveal">
            <span className="tag-dot"></span>
            <span>The New Standard</span>
          </div>

          <h1 className="reveal d1">
            Where influence<br />
            becomes <em>intelligence.</em>
          </h1>

          <p className="hero-sub reveal d2">
            Senti replaces follower counts and empty likes with real
            audience sentiment — read in every dialect, verified in every comment.
          </p>

          <div className="hero-ctas reveal d3">
            <Link href="/register" className="btn btn-primary btn-lg">
              <span>Start Free Trial</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M13 5l7 7-7 7" />
              </svg>
            </Link>
            <a href="#intelligence" className="btn btn-ghost btn-lg">See How It Works</a>
          </div>

          <div className="hero-trust reveal d4">
            <div className="hero-avatars">
              <img src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&q=80" alt="Audience Member" />
              <img src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&q=80" alt="Brand Marketer" />
              <img src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=100&q=80" alt="Agency Director" />
              <img src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&q=80" alt="Media Lead" />
            </div>
            <div className="t">
              Trusted by <strong>200+ brand teams</strong><br />
              across Africa &amp; Europe
            </div>
          </div>
        </div>

        <div className="hero-visual reveal from-l d2">
          <div className="campaign-card">
            <div className="cc-head">
              <div className="left">
                <div className="cc-avatar">
                  <img src="https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=150&q=80" alt="Amara Okafor" />
                </div>
                <div className="cc-name">
                  <strong>Amara Okafor</strong>
                  <span>Lifestyle · TikTok</span>
                </div>
              </div>
              <div className="cc-badge">Verified</div>
            </div>

            <div className="cc-ring-wrap">
              <div className="cc-ring">
                <svg width="78" height="78" viewBox="0 0 78 78">
                  <circle cx="39" cy="39" r="33" fill="none" stroke="rgba(10,14,26,0.06)" strokeWidth="6" />
                  <circle
                    cx="39"
                    cy="39"
                    r="33"
                    fill="none"
                    stroke="url(#ringGrad)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray="207"
                    strokeDashoffset="31"
                  />
                  <defs>
                    <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#315e91" />
                      <stop offset="55%" stopColor="#537ca8" />
                      <stop offset="100%" stopColor="#8aaccd" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="pct">85</div>
              </div>
              <div className="cc-ring-text">
                <strong>Exceptional resonance</strong>
                <span>Audience deeply aligned with this creator&apos;s voice</span>
              </div>
            </div>

            <div className="cc-comment">
              <div className="cc-comment-head">
                <span>@chidi_tech</span>
                <span className="cc-comment-tag">High Intent</span>
              </div>
              <p>&ldquo;Omo this gadget mad gan! Where person fit buy am? Drop the link sharp sharp.&rdquo;</p>
            </div>

            <div className="cc-foot">
              <div className="item">
                <span className="l">Dialect</span>
                <span className="v">Pidgin</span>
              </div>
              <div className="item">
                <span className="l">Intent</span>
                <span className="v">Purchase</span>
              </div>
              <div className="item">
                <span className="l">Confidence</span>
                <span className="v">Very high</span>
              </div>
            </div>
          </div>

          <div className="float-pill f1">
            <div className="ic">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </div>
            <div className="info">
              <strong>Genuine audience</strong>
              <span>98.4% human</span>
            </div>
          </div>

          <div className="float-pill f2">
            <div className="ic">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 6l-9.5 9.5-5-5L1 18" />
                <path d="M17 6h6v6" />
              </svg>
            </div>
            <div className="info">
              <strong>+42% lift</strong>
              <span>Measured ROI</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
