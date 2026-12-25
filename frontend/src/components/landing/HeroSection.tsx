'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';

export const HeroSection: React.FC = () => {
  return (
    <section className="hero hero-mockup" aria-labelledby="home-heading">
      <div className="hero-mockup-grid">
        <div className="hero-mockup-content">
          <div className="hero-mockup-copy">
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
              <Link href="/register" className="btn btn-primary btn-lg">
                <span>Score a creator free</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 5l7 7-7 7" />
                </svg>
              </Link>
              <a href="#workflow" className="btn btn-ghost btn-lg">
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
        </div>

        <div className="hero-mockup-media">
          <div className="hero-mockup-media-frame">
            <Image
              src="/asset/hero-creators.jpg"
              alt="Creators across beauty, culinary, music, and film analyzed by Senti"
              fill
              priority
              sizes="(max-width: 1023px) 92vw, 380px"
              className="hero-mockup-img"
            />
            <div className="hero-mockup-overlay" aria-hidden="true" />
          </div>
        </div>
      </div>
    </section>
  );
};
