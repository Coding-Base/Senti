'use client';

import React from 'react';
import Link from 'next/link';

interface MidPageCTAProps {
  headline?: string;
  sub?: string;
}

export const MidPageCTA: React.FC<MidPageCTAProps> = ({
  headline = 'Ready to see what your audience really thinks?',
  sub = 'Set up your first sentiment audit in under ten minutes. No complex configuration required.',
}) => {
  return (
    <section className="section tight" style={{ paddingBottom: '70px', paddingTop: '20px' }}>
      <div className="container">
        <div
          className="reveal"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '18px',
            textAlign: 'center',
            padding: '44px 32px',
            borderRadius: '24px',
            border: '1px solid var(--line)',
            background: 'var(--surface)',
            boxShadow: 'var(--shadow-sm)',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div className="eyebrow" style={{ marginBottom: 0 }}>
            <span>Quick Start</span>
          </div>

          <h3
            style={{
              fontFamily: "'Fraunces', serif",
              fontSize: 'clamp(1.5rem, 3.2vw, 2.2rem)',
              fontWeight: 400,
              letterSpacing: '-0.03em',
              color: 'var(--ink)',
              margin: 0,
            }}
          >
            {headline}
          </h3>

          <p
            style={{
              fontSize: '15px',
              lineHeight: 1.6,
              color: 'var(--body)',
              maxWidth: '520px',
              margin: 0,
            }}
          >
            {sub}
          </p>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '6px' }}>
            <Link href="/register" className="btn btn-primary">
              <span>Start Free Trial</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M13 5l7 7-7 7" />
              </svg>
            </Link>
            <Link href="/login" className="btn btn-ghost">
              Explore Live Demo
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
