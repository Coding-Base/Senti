'use client';

import React from 'react';

export const VerifiedAudienceSection: React.FC = () => {
  return (
    <section className="section tight">
      <div className="container">
        <div className="feature reverse">
          <div className="feature-copy reveal">
            <div className="eyebrow">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
              <span>Verified Audiences</span>
            </div>
            <h3>Know your spend is landing on <em>real people.</em></h3>
            <p>
              The quiet threat in every campaign is the audience you can&apos;t see.
              Senti quietly audits authenticity in the background, so you
              walk into every partnership with clear eyes.
            </p>
            <div className="feature-list">
              <div className="feature-list-item">
                <div className="ic">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Every creator scored for audience integrity</span>
              </div>
              <div className="feature-list-item">
                <div className="ic">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Bot and comment-pod activity surfaced before contracts</span>
              </div>
              <div className="feature-list-item">
                <div className="ic">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Full report for every creator in your roster</span>
              </div>
            </div>
          </div>

          <div className="feature-visual reveal from-r d1">
            <img src="https://images.unsplash.com/photo-1551434678-e076c223a692?w=900&q=80" alt="Team collaborating on audience verification" />
            <div className="visual-chip">
              <div className="ic">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <path d="M9 12l2 2 4-4" />
                </svg>
              </div>
              <div className="info">
                <strong>98.4% verified</strong>
                <span>Human audience fidelity</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
