'use client';

import React from 'react';
import Image from 'next/image';

export const StoriesSection: React.FC = () => {
  return (
    <section className="section" id="stories">
      <div className="container">
        <div className="sec-head center reveal">
          <div className="eyebrow">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z" />
              <path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z" />
            </svg>
            <span>Stories</span>
          </div>
          <h2 className="sec-title">
            The people who live in it <em>every day.</em>
          </h2>
        </div>

        <div className="testi-grid">
          <div className="testi reveal">
            <p className="testi-quote">
              &ldquo;Senti stopped us signing a creator with 1.2M followers whose audience was 78% bots. That single look saved our client forty-five thousand dollars.&rdquo;
            </p>
            <div className="testi-author">
              <div className="testi-avatar">
                <Image
                  src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&q=80"
                  alt="Babajide Adeleke"
                  width={44}
                  height={44}
                />
              </div>
              <div className="testi-info">
                <strong>Babajide Adeleke</strong>
                <span>Managing Director, Pulse Media</span>
              </div>
            </div>
          </div>

          <div className="testi reveal d1">
            <p className="testi-quote">
              &ldquo;The way it reads Pidgin and youth slang is unmatched. Other tools called 80% of our customer comments neutral. Senti read them exactly right, on day one.&rdquo;
            </p>
            <div className="testi-author">
              <div className="testi-avatar">
                <Image
                  src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&q=80"
                  alt="Chiamaka Nwosu"
                  width={44}
                  height={44}
                />
              </div>
              <div className="testi-info">
                <strong>Chiamaka Nwosu</strong>
                <span>Head of Brand, AfriPay Global</span>
              </div>
            </div>
          </div>

          <div className="testi reveal d2">
            <p className="testi-quote">
              &ldquo;Managing fourteen client brands in isolated vaults with custom PDF exports transformed our quarterly reviews. Brand recall climbed 42% in our very first quarter.&rdquo;
            </p>
            <div className="testi-author">
              <div className="testi-avatar">
                <Image
                  src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&q=80"
                  alt="Tariq Al-Mansoor"
                  width={44}
                  height={44}
                />
              </div>
              <div className="testi-info">
                <strong>Tariq Al-Mansoor</strong>
                <span>VP Media Strategy, OmniChannel</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
