'use client';

import React from 'react';
import Image from 'next/image';

export const IntelligenceSection: React.FC = () => {
  return (
    <section className="section home-photo-feature" id="intelligence">
      <div className="container">
        <div className="feature">
          <div className="feature-copy reveal">
            <div className="eyebrow">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2v20M2 12h20" />
              </svg>
              <span>Made for real conversations</span>
            </div>
            <h2>Senti understands how your <em>audience really talks.</em></h2>
            <p>
              A comment can be playful, sarcastic, or full of buying intent. Senti
              reads the context behind local language and everyday social conversation,
              so your team sees what people mean, not just what they typed.
            </p>
            <div className="feature-list">
              <div className="feature-list-item">
                <div className="ic">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Understands local slang and mixed-language comments</span>
              </div>
              <div className="feature-list-item">
                <div className="ic">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Tells excitement from sarcasm, and curiosity from buying intent</span>
              </div>
              <div className="feature-list-item">
                <div className="ic">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </div>
                <span>Turns thousands of comments into one view you can act on</span>
              </div>
            </div>
          </div>

          <div className="feature-visual reveal from-l d1">
            <Image
              src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1400&q=85"
              alt="A team sharing ideas and reviewing a project together"
              fill
              unoptimized
              sizes="(max-width: 1024px) 90vw, 46vw"
            />
            <div className="visual-chip">
              <div className="ic">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <div className="info">
                <strong>&ldquo;Omo this gadget mad gan!&rdquo;</strong>
                <span>Read as: Excited · Purchase intent</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
