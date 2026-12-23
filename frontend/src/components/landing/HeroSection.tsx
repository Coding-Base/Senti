'use client';

import React from 'react';
import Image from 'next/image';

export const HeroSection: React.FC = () => {
  return (
    <section className="hero hero-mockup" aria-labelledby="home-heading">
      <div className="hero-mockup-grid">
        <div className="hero-mockup-media">
          <div className="hero-mockup-media-frame">
            <Image
              src="/asset/hero-creators.webp"
              alt="Creators across beauty, culinary, music, dance, and film analyzed by Senti"
              fill
              priority
              sizes="(max-width: 1023px) 92vw, 440px"
              className="hero-mockup-img"
            />
            <div className="hero-mockup-overlay" aria-hidden="true" />
          </div>
        </div>

        <div className="hero-mockup-content">
          <div className="hero-mockup-copy">
            <h1 className="hero-mockup-title" id="home-heading">
              <span>Pick who deliver.</span>
              <span className="hero-mockup-title-accent">Prove it to your client.</span>
            </h1>

            <p className="hero-mockup-sub">
              Senti scores influencers on what their audience really says in Pidgin,
              Sheng or plain English. Then it tracks your campaign plan and builds
              the client report.
            </p>

            <div className="hero-mockup-pillars" aria-label="Key capabilities">
              <div className="hero-mockup-pillar">
                <span className="hero-mockup-pillar-icon is-dialect" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="9" stroke="url(#sentiRingA)" strokeWidth="2.6" />
                    <circle cx="12" cy="12" r="4" fill="url(#sentiRingA)" fillOpacity="0.22" />
                    <defs>
                      <linearGradient id="sentiRingA" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#EC4899" />
                        <stop offset="0.5" stopColor="#F59E0B" />
                        <stop offset="1" stopColor="#2563EB" />
                      </linearGradient>
                    </defs>
                  </svg>
                </span>
                <strong>Read the Room</strong>
                <span>Pidgin, Sheng &amp; English sentiment</span>
              </div>

              <div className="hero-mockup-divider" aria-hidden="true" />

              <div className="hero-mockup-pillar">
                <span className="hero-mockup-pillar-icon is-signal" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="9" stroke="url(#sentiRingB)" strokeWidth="2.6" />
                    <circle cx="12" cy="12" r="3.5" stroke="url(#sentiRingB)" strokeWidth="1.8" />
                    <defs>
                      <linearGradient id="sentiRingB" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#06B6D4" />
                        <stop offset="0.5" stopColor="#6366F1" />
                        <stop offset="1" stopColor="#EC4899" />
                      </linearGradient>
                    </defs>
                  </svg>
                </span>
                <strong>Prove the Impact</strong>
                <span>Campaign tracking &amp; client reports</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
