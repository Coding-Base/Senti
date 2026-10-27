'use client';

import React from 'react';

export const WhoWeServeSection: React.FC = () => {
  return (
    <section className="section tight">
      <div className="container">
        <div className="sec-head center reveal">
          <div className="eyebrow">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <span>Who We Serve</span>
          </div>
          <h2 className="sec-title">
            Built for the people who <em>carry the work.</em>
          </h2>
          <p className="sec-sub">
            Whether you sit inside a brand, run an agency, or stand in front of
            the camera yourself — Senti was made for your Tuesday.
          </p>
        </div>

        <div className="serve-grid">
          <div className="serve-card reveal">
            <div className="serve-image">
              <img src="https://images.unsplash.com/photo-1600880292203-757bb62b4baf?w=600&q=80" alt="Brand marketer" />
              <div className="serve-label">For Brands</div>
            </div>
            <div className="serve-body">
              <h3>Marketing leaders who need proof.</h3>
              <p>
                You&apos;re tired of defending influencer spend to a CFO who doesn&apos;t
                believe in it. Senti gives you the language to prove what
                worked, what didn&apos;t, and why — in a report your board will
                actually read.
              </p>
            </div>
          </div>

          <div className="serve-card reveal d1">
            <div className="serve-image">
              <img src="https://images.unsplash.com/photo-1552664730-d307ca884978?w=600&q=80" alt="Agency team" />
              <div className="serve-label">For Agencies</div>
            </div>
            <div className="serve-body">
              <h3>Agency operators who carry ten brands at once.</h3>
              <p>
                Every client wants to feel like your only client. Senti
                gives you isolated workspaces, white-labelled reporting, and
                clarity across every account — so you can pitch with confidence
                and deliver without chaos.
              </p>
            </div>
          </div>

          <div className="serve-card reveal d2">
            <div className="serve-image">
              <img src="https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=600&q=80" alt="Creator" />
              <div className="serve-label">For Creators</div>
            </div>
            <div className="serve-body">
              <h3>Creators who want to be taken seriously.</h3>
              <p>
                You&apos;re not a follower count. Senti gives the brands you
                work with a real window into the depth of your audience — so
                your rates stop being a negotiation and start being a
                reflection of the value you actually create.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
