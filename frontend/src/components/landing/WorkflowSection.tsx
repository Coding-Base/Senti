'use client';

import React from 'react';

export const WorkflowSection: React.FC = () => {
  return (
    <section className="section" id="workflow">
      <div className="container">
        <div className="sec-head center reveal">
          <div className="eyebrow">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
              <path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
            </svg>
            <span>A clearer way to work</span>
          </div>
          <h2 className="sec-title">
            From better choices to <em>clearer outcomes.</em>
          </h2>
          <p className="sec-sub">
            Bring insight into creator selection, then understand how the audience
            responds once a campaign is live.
          </p>
        </div>

        <div className="stages">
          <div className="stage s1 reveal from-r">
            <div className="stage-head">
              <div className="stage-step-pill">
                <span>Plan</span>
              </div>
              <div className="stage-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
                  <path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
                </svg>
              </div>
            </div>
            <h3>Choose with confidence</h3>
            <p>Understand a creator&apos;s audience before you commit to a campaign.</p>
            <div className="stage-list">
              <div className="stage-list-item">
                <div className="ic">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Audience quality and fit</span>
              </div>
              <div className="stage-list-item">
                <div className="ic">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Sentiment and conversation context</span>
              </div>
              <div className="stage-list-item">
                <div className="ic">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Clear insight to guide your shortlist</span>
              </div>
            </div>
          </div>

          <div className="stage s2 reveal from-l d1">
            <div className="stage-head">
              <div className="stage-step-pill">
                <span>Learn</span>
              </div>
              <div className="stage-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                </svg>
              </div>
            </div>
            <h3>See what resonates</h3>
            <p>Follow the conversation as it unfolds and understand what your campaign is really landing.</p>
            <div className="stage-list">
              <div className="stage-list-item">
                <div className="ic">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Comments and sentiment in one view</span>
              </div>
              <div className="stage-list-item">
                <div className="ic">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Emerging questions and concerns</span>
              </div>
              <div className="stage-list-item">
                <div className="ic">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Insight your team can share and act on</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
