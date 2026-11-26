'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';

const heroSlides = [
  {
    label: 'Creator overview',
    handle: '@chidi_tech',
    comment: 'Omo this gadget mad gan! Where person fit buy am? Drop the link sharp sharp.',
    signal: 'Excited, with a clear question about where to buy.',
    dialect: 'Pidgin',
    sentiment: 'Excited',
    intent: 'Purchase intent',
  },
  {
    label: 'Audience intelligence',
    handle: '@zara_style',
    comment: 'Love the look. How does it feel after a full day?',
    signal: 'Curious, comparing how it feels during a full day.',
    dialect: 'English',
    sentiment: 'Curious',
    intent: 'Product consideration',
  },
  {
    label: 'Campaign insight',
    handle: '@kemi_creates',
    comment: 'This is the kind of recommendation I trust.',
    signal: 'Positive, with clear interest in the recommendation.',
    dialect: 'English',
    sentiment: 'Positive',
    intent: 'Brand interest',
  },
];

export const HeroSection: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % heroSlides.length);
    }, 4500);

    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <section className="hero" aria-labelledby="home-heading">
      <div className="hero-inner">
        <div className="hero-left">
          <div className="tag reveal">
            <span className="tag-dot" aria-hidden="true"></span>
            <span>Influencer intelligence, made clear</span>
          </div>

          <h1 className="reveal d1" id="home-heading">
            See what your creator&apos;s audience <em>really thinks.</em>
          </h1>

          <p className="hero-sub reveal d2">
            Senti reads the meaning behind every comment — sentiment, intent, and
            authenticity — so you can choose creators with confidence.
          </p>

          <div className="hero-ctas reveal d3">
            <Link href="/register" className="btn btn-primary btn-lg">
              <span>Start Free Trial</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 5l7 7-7 7" />
              </svg>
            </Link>
            <a href="#workflow" className="btn btn-ghost btn-lg">See How It Works</a>
          </div>

          <div className="hero-trust reveal d4" aria-label="Senti insights">
            <span>Dialect-aware</span>
            <span>Audience-first</span>
            <span>Built for better decisions</span>
          </div>
        </div>

        <div
          className="hero-visual reveal from-l d2"
          role="region"
          aria-roledescription="carousel"
          aria-label="Senti product preview"
          tabIndex={0}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocusCapture={() => setFocused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
          }}
        >
          <div className="hero-card-stage" aria-live="off">
            {heroSlides.map((slide, index) => {
              const offset = (index - activeIndex + heroSlides.length) % heroSlides.length;
              const position = offset === heroSlides.length - 1 ? -1 : offset;
              const isActive = position === 0;

              return (
                <div
                  key={slide.label}
                  className={`campaign-card hero-card-slide${isActive ? ' is-active' : ''}${position === -1 ? ' is-previous' : ''}${position === 1 ? ' is-next' : ''}`}
                  style={{
                    transform: `translateX(calc(-50% + ${position * 76}%)) translateY(-50%) translateZ(${isActive ? 0 : -150}px) rotateY(${position * -20}deg) scale(${isActive ? 1 : 0.9})`,
                    zIndex: isActive ? 3 : 2,
                  }}
                  aria-hidden={!isActive}
                >
                  <div className="hero-insight-profile">
                    <div className="hero-insight-avatar">
                      <Image src="/asset/influencer2.jpg" alt="" width={100} height={100} />
                    </div>
                    <div className="hero-insight-creator">
                      <strong>Amara Okafor</strong>
                      <span>Lifestyle creator · TikTok</span>
                    </div>
                    <span className="hero-insight-profile-label">
                      <span className="hero-insight-status" aria-hidden="true" />
                      Audience signal
                    </span>
                  </div>

                  <div className="hero-insight-story">
                    <span className="hero-insight-eyebrow">{slide.label}</span>

                    <div className="hero-insight-comment">
                      <span className="hero-insight-caption">Audience comment</span>
                      <span className="hero-insight-handle">{slide.handle}</span>
                      <p>&ldquo;{slide.comment}&rdquo;</p>
                    </div>

                    <div className="hero-insight-reading">
                      <span className="hero-insight-mark" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M4 14.5c2.4-3 4.1-3 6.1 0s3.7 3 6.1 0 3.5-3 5.8 0" />
                          <path d="M4 9.5c2.4-3 4.1-3 6.1 0s3.7 3 6.1 0 3.5-3 5.8 0" />
                        </svg>
                      </span>
                      <span className="hero-insight-reading-copy">
                        <span className="hero-insight-caption">What this audience is saying</span>
                        <strong>{slide.signal}</strong>
                      </span>
                    </div>

                    <div className="hero-insight-tags" aria-label="Conversation context">
                      <span>{slide.dialect}</span>
                      <span>{slide.sentiment}</span>
                      <span>{slide.intent}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="float-pill f1" aria-hidden="true">
            <span className="float-dot"></span>
            <span>Audience authenticity</span>
          </div>
          <div className="float-pill f2" aria-hidden="true">
            <span className="float-dot"></span>
            <span>Meaning, not just mentions</span>
          </div>
        </div>
      </div>
    </section>
  );
};
