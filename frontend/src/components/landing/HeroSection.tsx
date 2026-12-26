'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';

const scoreMetrics = [
  { label: 'Net Sentiment', value: 84 },
  { label: 'Resonance Efficiency', value: 80 },
  { label: 'Comment Quality', value: 79 },
];

export const HeroSection: React.FC = () => {
  return (
    <section className="hero hero-bento" aria-labelledby="home-heading">
      <div className="hero-bento-grid-bg" aria-hidden="true" />
      <div className="hero-bento-glow" aria-hidden="true" />

      <div className="hero-bento-container">
        <div className="hero-bento-copy">
          <div className="hero-mockup-eyebrow">
            <span>Where influence meets intelligence</span>
          </div>

          <h1 className="hero-mockup-title" id="home-heading">
            <span>Know which</span>
            <span>creators will deliver.</span>
            <span className="hero-mockup-title-accent">Before you spend</span>
            <span className="hero-mockup-title-accent">any money.</span>
          </h1>

          <p className="hero-mockup-sub">
            Senti scores every creator on who their audience is, how they feel,
            what they say and how they participate. Then it helps you plan your
            campaign, track results against targets, optimise with clear insights,
            and build the client report in one click.
          </p>

          <div className="hero-mockup-ctas">
            <Link href="/register" className="btn btn-bento-primary btn-lg">
              <span>Score a creator free</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 5l7 7-7 7" />
              </svg>
            </Link>
            <a href="#workflow" className="btn btn-bento-secondary btn-lg">
              See a sample report
            </a>
          </div>

          <div className="hero-mockup-trust" aria-label="Included with free access">
            <span className="hero-mockup-trust-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 6L9 17l-5-5" />
              </svg>
              <span>50 free credits</span>
            </span>
            <span className="hero-mockup-trust-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 6L9 17l-5-5" />
              </svg>
              <span>No credit card</span>
            </span>
            <span className="hero-mockup-trust-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 6L9 17l-5-5" />
              </svg>
              <span>Instagram, TikTok, X, YouTube and Facebook</span>
            </span>
          </div>
        </div>

        <div className="hero-bento-visual" aria-label="Senti Creator Profile and Senti Score preview">
          {/* Creator Profile Collage Card */}
          <div className="bento-profile-card">
            <div className="bento-card-header">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              <span>Creator Profile</span>
            </div>

            <div className="bento-collage-grid">
              <div className="bento-collage-col">
                <div className="bento-photo-tile h-145">
                  <Image src="/asset/infl1.jpg" alt="Amara Okafor lifestyle creator" fill sizes="180px" className="bento-photo-img" />
                  <span className="bento-handle-pill">@amara_creates</span>
                </div>

                <div className="bento-photo-tile h-145">
                  <Image src="/asset/influencer3.jpg" alt="Zara Style creator" fill sizes="180px" className="bento-photo-img" />
                  <span className="bento-handle-pill">Lifestyle · 420K</span>
                </div>

                <div className="bento-photo-tile h-84">
                  <Image src="/asset/creator-lifestyle.jpg" alt="Lifestyle duo creators" fill sizes="180px" className="bento-photo-img" />
                </div>
              </div>

              <div className="bento-collage-col">
                <div className="bento-photo-tile h-110">
                  <Image src="/asset/creator-podcaster.jpg" alt="Chidi Tech podcast creator" fill sizes="180px" className="bento-photo-img" />
                  <span className="bento-handle-pill">@chidi_tech</span>
                </div>

                <div className="bento-photo-tile h-165">
                  <Image src="/asset/influencer2.jpg" alt="Fashion and lifestyle creator" fill sizes="180px" className="bento-photo-img" />
                </div>

                <div className="bento-photo-tile h-99">
                  <Image src="/asset/hero-creators.jpg" alt="Creator roster showcase" fill sizes="180px" className="bento-photo-img" />
                </div>
              </div>
            </div>
          </div>

          {/* Floating Top-Right Pill */}
          <div className="bento-float-pill is-roi" aria-hidden="true">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 7l-8.5 8.5-5-5L2 17" />
              <path d="M16 7h6v6" />
            </svg>
            <span>Campaign views: +28%</span>
          </div>

          {/* Floating Bottom-Left Pill */}
          <div className="bento-float-pill is-verified" aria-hidden="true">
            <span className="bento-verified-check">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </span>
            <span>Verified Audience</span>
          </div>

          {/* Overlapping Glassmorphic Senti Score Card */}
          <div className="bento-score-card">
            <div className="bento-score-header">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 17l6-6 4 4 8-8" />
                <path d="M17 7h4v4" />
              </svg>
              <span>Senti Score</span>
            </div>

            <div className="bento-score-ring-row">
              <div className="bento-score-ring">
                <svg viewBox="0 0 80 80" className="bento-ring-svg" aria-hidden="true">
                  <defs>
                    <linearGradient id="bentoScoreGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#3b82f6" />
                      <stop offset="100%" stopColor="#06b6d4" />
                    </linearGradient>
                  </defs>
                  <circle cx="40" cy="40" r="33" className="bento-ring-track" />
                  <circle
                    cx="40"
                    cy="40"
                    r="33"
                    stroke="url(#bentoScoreGrad)"
                    strokeDasharray="207.3"
                    strokeDashoffset="41.5"
                    className="bento-ring-fill"
                  />
                </svg>
                <div className="bento-ring-center">
                  <strong>80</strong>
                  <span>/100</span>
                </div>
              </div>

              <div className="bento-confidence-badge">
                High Delivery<br />Confidence
              </div>
            </div>

            <div className="bento-score-bars">
              {scoreMetrics.map((metric) => (
                <div key={metric.label} className="bento-bar-item">
                  <div className="bento-bar-label">
                    <span>{metric.label}</span>
                    <strong>{metric.value}%</strong>
                  </div>
                  <div className="bento-bar-track">
                    <div
                      className="bento-bar-fill"
                      style={{ width: `${metric.value}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
