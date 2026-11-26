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
            <span>Made for your team</span>
          </div>
          <h2 className="sec-title">
            Better decisions for everyone <em>behind the campaign.</em>
          </h2>
          <p className="sec-sub">
            Bring the people planning, running, and creating campaigns closer to
            the same audience insight.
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
              <div className="serve-label">For Brands</div>
            </div>
            <div className="serve-body">
              <h3>For brand teams</h3>
              <p>
                Understand how people respond to creator partnerships and bring
                clearer evidence into your next campaign decision.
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
              <div className="serve-label">For Agencies</div>
            </div>
            <div className="serve-body">
              <h3>For agencies</h3>
              <p>
                Keep client campaign insights organized and turn complex
                conversations into reporting people can understand.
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
              <div className="serve-label">For Creators</div>
            </div>
            <div className="serve-body">
              <h3>For creators</h3>
              <p>
                Show brands the conversations and genuine audience connection
                behind your content.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
