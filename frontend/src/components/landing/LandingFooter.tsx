'use client';

import React from 'react';
import Link from 'next/link';
import { Shield } from 'lucide-react';
import { SentiMark } from '@/components/brand/SentiLogo';

export const LandingFooter: React.FC = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-[var(--line)] bg-[var(--surface)] text-[var(--text)]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12 md:gap-8">
          <div className="space-y-4 md:col-span-5">
            <div className="flex items-center gap-3">
              <SentiMark size={36} />
              <span className="text-xl font-semibold tracking-tight text-[var(--text)]">
                Senti
              </span>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-[var(--muted)]">
              We help brands and agencies replace vanity metrics with real audience sentiment — read in every dialect, verified in every comment.
            </p>
          </div>

          <div className="space-y-3 md:col-span-2">
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text)]">Platform</div>
            <ul className="space-y-2.5 text-sm text-[var(--muted)]">
              <li><Link href="/dashboard" className="transition-colors hover:text-[var(--text)]">Dashboard</Link></li>
              <li><Link href="/influencers" className="transition-colors hover:text-[var(--text)]">Creator CRM</Link></li>
              <li><Link href="/campaigns" className="transition-colors hover:text-[var(--text)]">Campaigns</Link></li>
              <li><Link href="/analytics" className="transition-colors hover:text-[var(--text)]">NLP Engine</Link></li>
              <li><Link href="/docs" className="transition-colors hover:text-[var(--text)]">Documentation</Link></li>
            </ul>
          </div>

          <div className="space-y-3 md:col-span-2">
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text)]">Solutions</div>
            <ul className="space-y-2.5 text-sm text-[var(--muted)]">
              <li><Link href="/#platform" className="transition-colors hover:text-[var(--text)]">For Brands</Link></li>
              <li><Link href="/#workflow" className="transition-colors hover:text-[var(--text)]">For Agencies</Link></li>
              <li><Link href="/docs" className="transition-colors hover:text-[var(--text)]">Senti Score™</Link></li>
              <li><Link href="/#audience" className="transition-colors hover:text-[var(--text)]">For Creators</Link></li>
            </ul>
          </div>

          <div className="space-y-3 md:col-span-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text)]">Trust &amp; Security</div>
            <ul className="space-y-2.5 text-sm text-[var(--muted)]">
              <li className="flex items-center gap-2">
                <Shield size={14} className="shrink-0 text-[var(--pos)]" aria-hidden="true" />
                <span>SOC2 Aligned</span>
              </li>
              <li>GDPR &amp; NDPR Compliant</li>
              <li>Isolated Client Vaults</li>
              <li><Link href="/privacy" className="transition-colors hover:text-[var(--text)]">Privacy Policy</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[var(--line)] pt-6 text-xs text-[var(--muted)] sm:flex-row sm:items-center">
          <div>&copy; {currentYear} Senti Inc. All rights reserved.</div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/docs" className="transition-colors hover:text-[var(--text)]">Docs</Link>
            <Link href="/privacy" className="transition-colors hover:text-[var(--text)]">Privacy</Link>
            <Link href="/privacy" className="transition-colors hover:text-[var(--text)]">Terms</Link>
            <Link href="/privacy" className="transition-colors hover:text-[var(--text)]">Security</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
