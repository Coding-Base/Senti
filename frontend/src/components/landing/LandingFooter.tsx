'use client';

import React from 'react';
import Link from 'next/link';
import { SentiMark } from '@/components/brand/SentiLogo';

export const LandingFooter: React.FC = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer>
      <div className="container">
        <div className="foot-grid">
          <div className="foot-brand">
            <div className="row flex items-center gap-3">
              <SentiMark size={36} />
              <span style={{ fontFamily: "'Fraunces', serif", fontSize: '20px', fontWeight: 600, letterSpacing: '-0.03em', color: 'var(--ink)' }}>
                Senti
              </span>
            </div>
            <p>
              We help brands and agencies replace vanity metrics with real audience sentiment — read in every dialect, verified in every comment.
            </p>
          </div>

          <div className="foot-col">
            <div className="foot-col-title">Platform</div>
            <ul>
              <li><Link href="/dashboard">Dashboard</Link></li>
              <li><Link href="/influencers">Creator CRM</Link></li>
              <li><Link href="/campaigns">Campaigns</Link></li>
              <li><Link href="/analytics">NLP Engine</Link></li>
            </ul>
          </div>

          <div className="foot-col">
            <div className="foot-col-title">Solutions</div>
            <ul>
              <li><a href="#platform">For Brands</a></li>
              <li><a href="#workflow">For Agencies</a></li>
              <li><a href="#platform">Centi-Score™</a></li>
              <li><a href="#audience">For Creators</a></li>
            </ul>
          </div>

          <div className="foot-col">
            <div className="foot-col-title">Trust &amp; Security</div>
            <ul>
              <li className="flex">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                SOC2 Aligned
              </li>
              <li>GDPR &amp; NDPR Compliant</li>
              <li>Anti-Scrape Protection</li>
              <li>Isolated Client Vaults</li>
            </ul>
          </div>
        </div>

        <div className="foot-bottom">
          <div>&copy; <span>{currentYear}</span> Senti Inc. All rights reserved.</div>
          <div className="links">
            <Link href="/settings">Privacy</Link>
            <Link href="/settings">Terms</Link>
            <Link href="/settings">Security</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
