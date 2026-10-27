'use client';

import React from 'react';

export const WhyWeExistSection: React.FC = () => {
  return (
    <section className="section tight">
      <div className="container">
        <div className="why-exist">
          <div className="why-exist-copy reveal">
            <div className="eyebrow">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2v20M2 12h20" />
              </svg>
              <span>Why We Exist</span>
            </div>
            <h3>The story that made us build <em>this.</em></h3>
            <p>
              A few years ago, we watched a brand spend six figures on what
              everyone called the &ldquo;perfect&rdquo; creator — a million followers,
              beautiful content, glowing engagement metrics.
            </p>
            <p>
              Then we opened the comments. Below almost every post were rows
              of <span className="highlight">&ldquo;nice pic dm me for followers&rdquo;</span> and identical
              heart emojis from accounts that had never posted once. The
              influencer had bought their numbers. The brand had bought
              the story.
            </p>
            <p>
              <span className="highlight">Nobody asked what the audience actually felt.</span>
              Not because they didn&apos;t care — because no tool could tell them.
            </p>
            <p>
              Senti exists for one reason: to close that gap. To read what
              audiences are really saying, in every language and every dialect,
              and to give brands the honest picture they&apos;ve never had before.
            </p>
          </div>

          <div className="why-exist-stats">
            <div className="w-exist-card a reveal from-l">
              <div className="ic">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <path d="M21 21l-4.35-4.35" />
                </svg>
              </div>
              <div className="copy">
                <strong>We read every comment.</strong>
                <span>Not just the loudest ones. Not just the ones in English. Every single one.</span>
              </div>
            </div>

            <div className="w-exist-card b reveal from-l d1">
              <div className="ic">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <div className="copy">
                <strong>We tell the truth first.</strong>
                <span>Even when the truth is inconvenient. Even when it&apos;s ugly. Especially then.</span>
              </div>
            </div>

            <div className="w-exist-card c reveal from-l d2">
              <div className="ic">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </div>
              <div className="copy">
                <strong>We remember the human.</strong>
                <span>Behind every follower count is a person with a Tuesday afternoon and a decision to make.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
