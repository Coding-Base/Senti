'use client';

import React from 'react';
import Image from 'next/image';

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
              <span>Look beyond the surface</span>
            </div>
            <h3>See an audience more <em>clearly.</em></h3>
            <p>
              A large audience doesn&apos;t tell you who&apos;s really listening. Review
              audience patterns and comment activity to get more context before
              choosing a creator.
            </p>
            <div className="feature-list">
              <div className="feature-list-item">
                <div className="ic">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Understand audience quality alongside engagement</span>
              </div>
              <div className="feature-list-item">
                <div className="ic">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Spot unusual follower and comment patterns</span>
              </div>
              <div className="feature-list-item">
                <div className="ic">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Bring more context into creator shortlists</span>
              </div>
            </div>
          </div>

          <div className="feature-visual reveal from-r d1">
            <Image
              src="https://images.unsplash.com/photo-1551434678-e076c223a692?auto=format&fit=crop&w=1400&q=85"
              alt="A team working together at a laptop"
              fill
              unoptimized
              sizes="(max-width: 1024px) 90vw, 46vw"
            />
            <div className="visual-chip">
              <div className="ic">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <path d="M9 12l2 2 4-4" />
                </svg>
              </div>
              <div className="info">
                <strong>Audience context</strong>
                <span>More than follower counts</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
