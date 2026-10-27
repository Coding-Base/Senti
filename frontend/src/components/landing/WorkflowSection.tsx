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
            <span>Two Stages</span>
          </div>
          <h2 className="sec-title">
            Predict. Then <em>prove.</em>
          </h2>
          <p className="sec-sub">
            Model the outcome before you sign. Verify it in real time once you
            deploy. No spreadsheets, ever.
          </p>
        </div>

        <div className="stages">
          <div className="stage s1 reveal from-r">
            <div className="stage-num-bg">01</div>
            <div className="stage-head">
              <div className="stage-step-pill">
                <span className="n">1</span>
                <span>Before You Sign</span>
              </div>
              <div className="stage-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
                  <path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
                </svg>
              </div>
            </div>
            <h3>Predictive Proposals</h3>
            <p>See expected reach, engagement rhythm and sentiment polarity — before a creator ever signs a contract.</p>
            <div className="stage-list">
              <div className="stage-list-item">
                <div className="ic">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Forecasted resonance per creator</span>
              </div>
              <div className="stage-list-item">
                <div className="ic">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Budget and pacing projections</span>
              </div>
              <div className="stage-list-item">
                <div className="ic">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Client-ready proposal, ready in one click</span>
              </div>
            </div>
          </div>

          <div className="stage s2 reveal from-l d1">
            <div className="stage-num-bg">02</div>
            <div className="stage-head">
              <div className="stage-step-pill">
                <span className="n">2</span>
                <span>While It Runs</span>
              </div>
              <div className="stage-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                </svg>
              </div>
            </div>
            <h3>Live Execution</h3>
            <p>Watch sentiment shift in real time, track pacing against plan, and export board-ready reports when it matters.</p>
            <div className="stage-list">
              <div className="stage-list-item">
                <div className="ic">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Live comment telemetry, all platforms in one view</span>
              </div>
              <div className="stage-list-item">
                <div className="ic">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Friction alerts before they become headlines</span>
              </div>
              <div className="stage-list-item">
                <div className="ic">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Executive summaries with verifiable attribution</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
