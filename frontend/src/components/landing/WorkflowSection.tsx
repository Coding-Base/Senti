'use client';

import React from 'react';

const workflowSteps = [
  {
    step: '01',
    title: 'Propose',
    description:
      'Pick creators from your roster and generate a proposal: each Senti Score, average views, engagement and sentiment, plus projected results for your budget.',
  },
  {
    step: '02',
    title: 'Launch',
    description:
      'Once the client approves, add the live posts. Senti profiles each one and starts tracking.',
  },
  {
    step: '03',
    title: 'Monitor',
    description:
      'Metrics refresh every 2 hours. Compare planned against actual by creator and by platform, and adjust while the budget is still live.',
  },
  {
    step: '04',
    title: 'Report',
    description:
      'Generate a customisable deck or PDF covering performance, sentiment, platforms, creators and content.',
  },
];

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
            <span>How it works</span>
          </div>
          <h2 className="sec-title">
            Propose. Launch. Monitor. <em>Report.</em>
          </h2>
          <p className="sec-sub">
            From brief to client report, in one place.
          </p>
        </div>

        <div className="workflow-flow-row">
          {workflowSteps.map((item, idx) => (
            <React.Fragment key={item.step}>
              <div className={`workflow-flow-card reveal${idx > 0 ? ` d${Math.min(idx, 3)}` : ''}`}>
                <div className="workflow-flow-num">{item.step}</div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
              {idx < workflowSteps.length - 1 && (
                <div className="flow-connector is-workflow" aria-hidden="true">
                  <svg viewBox="0 0 40 24" fill="none" className="flow-arrow-svg">
                    <path
                      d="M2 12C12 12 18 12 36 12M29 5l7 7-7 7"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
    </section>
  );
};
