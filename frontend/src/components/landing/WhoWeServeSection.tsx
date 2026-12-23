'use client';

import React from 'react';
import Image from 'next/image';

export const WhoWeServeSection: React.FC = () => {
  return (
    <section className="section tight" id="audience">
      <div className="container">
        <div className="sec-head center reveal">
          <div className="eyebrow">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <span>Built for your team</span>
          </div>
          <h2 className="sec-title">
            Built for everyone who <em>works with creators.</em>
          </h2>
          <p className="sec-sub">
            Shortlist with Senti Scores, track every post against targets, and send
            client-ready reports from one workspace.
          </p>
        </div>

        <div className="serve-grid">
          <div className="serve-card reveal">
            <div className="serve-image">
              <Image
                src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1000&q=85"
                alt="Brand team working through campaign ideas"
                width={1000}
                height={700}
                unoptimized
              />
              <div className="serve-label">For Agencies</div>
            </div>
            <div className="serve-body">
              <h3>Win the pitch with data. Send the report the same day.</h3>
              <p>
                Shortlist with Senti Scores, show projected results in your proposal,
                then report on every client campaign from one workspace.
              </p>
            </div>
          </div>

          <div className="serve-card reveal d1">
            <div className="serve-image">
              <Image
                src="https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=1000&q=85"
                alt="Bright collaborative agency workspace"
                width={1000}
                height={700}
                unoptimized
              />
              <div className="serve-label">For Brands</div>
            </div>
            <div className="serve-body">
              <h3>See what every spend delivered.</h3>
              <p>
                Hold creators to the plan. See what each one delivered for their
                fee, creator by creator, and who to book again.
              </p>
            </div>
          </div>

          <div className="serve-card reveal d2">
            <div className="serve-image">
              <Image
                src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1000&q=85"
                alt="Content creator in a natural light portrait"
                width={1000}
                height={700}
                unoptimized
              />
              <div className="serve-label">For Social Media Managers</div>
            </div>
            <div className="serve-body">
              <h3>Run creator campaigns without the spreadsheets.</h3>
              <p>
                Plan collaborations, track every post against targets, and send clear
                reports your team can trust.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
