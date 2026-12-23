'use client';

import React from 'react';

const jobs = [
  {
    step: '01',
    title: 'Plan',
    subtitle: 'Pick creators with evidence.',
    description:
      'Compare creators on real audience data, then build a proposal with projected results for your budget.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    ),
  },
  {
    step: '02',
    title: 'Track',
    subtitle: 'Plan vs actual, every 2 hours.',
    description:
      'Add the live posts and Senti profiles each one. See views, engagement and sentiment against targets, by creator and by platform.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
      </svg>
    ),
  },
  {
    step: '03',
    title: 'Optimise',
    subtitle: 'Act while the budget is still live.',
    description:
      "Spot what's working and what isn't, then shift effort to the creators and content that deliver.",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 17l6-6 4 4 8-8" />
        <path d="M17 7h4v4" />
      </svg>
    ),
  },
  {
    step: '04',
    title: 'Prove',
    subtitle: 'A client report in one click.',
    description: 'Senti writes the first draft. You customise it and export.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M8 13h8M8 17h5" />
      </svg>
    ),
  },
];

export const PlatformPillarsSection: React.FC = () => {
  return (
    <section className="section" id="platform">
      <div className="container">
        {/* The Problem */}
        <div className="problem-block reveal">
          <div className="sec-head center">
            <div className="eyebrow">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 8v4M12 16h.01" />
              </svg>
              <span>The problem</span>
            </div>
            <h2 className="sec-title">
              Follower counts don&apos;t <em>tell you who will deliver.</em>
            </h2>
          </div>

          <div className="problem-grid">
            <div className="problem-card">
              <h3>Big numbers hide weak audiences</h3>
              <p>
                Inflated followings and engagement pods make a creator look healthy.
                You find out after the fee is paid.
              </p>
            </div>
            <div className="problem-card">
              <h3>Likes and views alone don&apos;t show intent</h3>
              <p>
                Engagement counts can&apos;t tell praise from sarcasm, or real interest
                from a scroll-past. Without sentiment and participation, you&apos;re guessing.
              </p>
            </div>
          </div>
        </div>

        {/* One Platform, Four Jobs with Flow Arrows */}
        <div className="sec-head center reveal" style={{ marginTop: '72px' }}>
          <div className="eyebrow">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
            <span>One platform, four jobs</span>
          </div>
          <h2 className="sec-title">
            Plan. Track. Optimise. <em>Prove.</em>
          </h2>
          <p className="sec-sub">
            Everything an agency or brand needs between the brief and the client report.
          </p>
        </div>

        <div className="flow-jobs-grid">
          {jobs.map((job, idx) => (
            <React.Fragment key={job.step}>
              <div className={`flow-job-card reveal${idx > 0 ? ` d${Math.min(idx, 3)}` : ''}`}>
                <div className="flow-job-top">
                  <div className="flow-job-icon">{job.icon}</div>
                  <span className="flow-job-step">{job.step}</span>
                </div>
                <h3>{job.title}</h3>
                <div className="flow-job-sub">{job.subtitle}</div>
                <p>{job.description}</p>
              </div>
              {idx < jobs.length - 1 && (
                <div className="flow-connector" aria-hidden="true">
                  <svg viewBox="0 0 36 24" fill="none" className="flow-arrow-svg">
                    <path
                      d="M2 12H32M25 5l7 7-7 7"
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
