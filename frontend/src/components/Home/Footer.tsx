'use client';

import React from 'react';
import Link from 'next/link';
import { Flame, Shield, ArrowRight } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[var(--surface)] border-t border-[var(--line)] py-16 text-[var(--muted)] text-sm transition-colors">
      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        
        {/* Top Grid */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-10">
          
          {/* Brand Info */}
          <div className="md:col-span-2 space-y-4">
            <Link href="/" className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-orange-500/10 border border-orange-500/30 flex items-center justify-center">
                <svg 
                  viewBox="0 0 24 24" 
                  className="w-4 h-4 text-orange-500 fill-orange-500/30"
                  stroke="currentColor" 
                  strokeWidth="2"
                >
                  <path d="M12 2c1.5 3 4 5.5 4 9a6 6 0 1 1-12 0c0-3.5 2.5-6 4-9 1 2 2 3.5 4 0z" />
                </svg>
              </div>
              <span className="text-xl font-black tracking-tight text-[var(--text)] font-heading">
                Sentimentri
              </span>
            </Link>
            <p className="text-xs sm:text-sm text-[var(--muted)] max-w-sm leading-relaxed font-normal">
              The proprietary influencer campaign sentiment analytics and creator roster management platform. Designed for modern marketing teams, high-growth brands, and agency operators.
            </p>
          </div>

          {/* Column 1: Platform */}
          <div className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--text)]">
              Platform
            </div>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li>
                <Link href="/dashboard" className="hover:text-orange-500 transition-colors">
                  Workspace Dashboard
                </Link>
              </li>
              <li>
                <Link href="/influencers" className="hover:text-orange-500 transition-colors">
                  Creator Roster CRM
                </Link>
              </li>
              <li>
                <Link href="/campaigns" className="hover:text-orange-500 transition-colors">
                  Campaign Management
                </Link>
              </li>
              <li>
                <Link href="/analytics" className="hover:text-orange-500 transition-colors">
                  Real-Time NLP Engine
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Solutions */}
          <div className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--text)]">
              Solutions
            </div>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li>
                <a href="#influencer-suite" className="hover:text-orange-500 transition-colors">
                  For Enterprise Brands
                </a>
              </li>
              <li>
                <a href="#brand-advertising" className="hover:text-orange-500 transition-colors">
                  For Media Agencies
                </a>
              </li>
              <li>
                <a href="#sentiment-analytics" className="hover:text-orange-500 transition-colors">
                  Centi-Score™ Scoring
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-orange-500 transition-colors">
                  Stage 1 & 2 Workflow
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Governance */}
          <div className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--text)]">
              Trust & Security
            </div>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li className="flex items-center gap-1.5 text-[var(--muted)]">
                <Shield size={14} className="text-emerald-500" />
                <span>Enterprise SOC2 Aligned</span>
              </li>
              <li>
                <span className="text-[var(--muted)]">GDPR & NDPR Compliant</span>
              </li>
              <li>
                <span className="text-[var(--muted)]">Anti-Scrape Protection</span>
              </li>
              <li>
                <span className="text-[var(--muted)]">Isolated Client Vaults</span>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-[var(--line)] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--muted)]">
          <div>
            &copy; {new Date().getFullYear()} Sentimentri Inc. All rights reserved.
          </div>
          <div className="flex items-center gap-6">
            <a href="#" className="hover:text-[var(--text)] transition-colors">Privacy Policy</a>
            <a href="#" className="hover:text-[var(--text)] transition-colors">Terms of Service</a>
            <a href="#" className="hover:text-[var(--text)] transition-colors">Security Disclosures</a>
          </div>
        </div>

      </div>
    </footer>
  );
};
