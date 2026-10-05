'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  Home as HomeIcon, 
  Menu, 
  X, 
  ArrowRight, 
  Bell
} from 'lucide-react';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { useAuthStore } from '@/stores/authStore';

export const Navbar: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isAuthenticated } = useAuthStore();

  return (
    <header className="sticky top-0 z-50 w-full backdrop-blur-md bg-[var(--surface)]/90 border-b border-[var(--line)] transition-colors">
      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
        
        {/* Brand Logo matching Image 2 */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500/20 via-orange-500/25 to-orange-600/35 border border-orange-500/40 flex items-center justify-center shadow-[0_0_16px_rgba(249,115,22,0.3)]">
            <svg 
              viewBox="0 0 24 24" 
              className="w-5 h-5 text-orange-500 fill-orange-500/30"
              stroke="currentColor" 
              strokeWidth="2" 
              strokeLinecap="round" 
              strokeLinejoin="round"
            >
              <path d="M12 2c1.5 3 4 5.5 4 9a6 6 0 1 1-12 0c0-3.5 2.5-6 4-9 1 2 2 3.5 4 0z" />
            </svg>
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-black tracking-tight text-[var(--text)] font-heading leading-tight">
              Sentimentri
            </span>
            <span className="text-xs tracking-wider uppercase font-bold text-[var(--muted)]">
              INFLUENCER & BRAND INTELLIGENCE
            </span>
          </div>
        </Link>

        {/* Center Navigation Links (Pill Style from Image 2) */}
        <nav className="hidden md:flex items-center gap-1.5 p-1 rounded-full bg-[var(--bg)] border border-[var(--line)]">
          <Link
            href="/"
            className="flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold bg-orange-500/15 text-orange-500 border border-orange-500/30 shadow-[0_0_10px_rgba(249,115,22,0.2)]"
          >
            <HomeIcon size={13} className="text-orange-500" />
            <span>Home</span>
          </Link>

          <a
            href="#influencer-suite"
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface)] transition-colors"
          >
            Influencer Suite
          </a>

          <a
            href="#brand-advertising"
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface)] transition-colors"
          >
            Brand Advertising
          </a>

          <a
            href="#sentiment-analytics"
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface)] transition-colors"
          >
            Sentiment Analytics
          </a>

          <a
            href="#how-it-works"
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface)] transition-colors"
          >
            How It Works
          </a>
        </nav>

        {/* Right Action Controls: Theme Toggle, Notifications, Sign In, Launch App */}
        <div className="hidden md:flex items-center gap-3">
          {/* Theme Toggle */}
          <ThemeToggle />

          {/* Notification Bell */}
          <button 
            className="relative p-2 rounded-full text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--bg)] transition-colors cursor-pointer"
            title="Notifications"
            aria-label="Notifications"
          >
            <Bell size={17} />
            <span className="absolute top-1 right-1 w-4 h-4 bg-orange-500 text-[#070B12] text-[9px] font-black rounded-full flex items-center justify-center shadow-[0_0_8px_rgba(249,115,22,0.6)]">
              3
            </span>
          </button>

          {/* Sign In link styled as clean secondary button */}
          <Link
            href="/login"
            className="text-xs font-bold text-[var(--text)] px-4 py-2 rounded-full border border-[var(--line)] hover:border-orange-500/40 hover:bg-[var(--bg)] transition-all"
          >
            Sign In
          </Link>

          {/* Launch App Primary CTA */}
          <Link
            href="/dashboard"
            className="px-4 py-2 rounded-full text-xs font-extrabold bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-[#070B12] flex items-center gap-1.5 shadow-[0_0_18px_rgba(249,115,22,0.35)] transition-all transform hover:-translate-y-0.5 cursor-pointer"
          >
            <span>Launch App</span>
            <ArrowRight size={14} className="stroke-[2.5]" />
          </Link>
        </div>

        {/* Mobile Hamburger Button */}
        <div className="flex md:hidden items-center gap-2">
          <ThemeToggle />
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-[var(--text)] rounded-lg border border-[var(--line)] bg-[var(--surface)]"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-[var(--line)] bg-[var(--surface)] px-6 py-5 space-y-4">
          <nav className="flex flex-col space-y-2">
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-bold bg-orange-500/15 text-orange-500"
            >
              <HomeIcon size={16} />
              <span>Home</span>
            </Link>
            <a
              href="#influencer-suite"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-lg text-sm font-semibold text-[var(--muted)] hover:text-[var(--text)]"
            >
              Influencer Suite
            </a>
            <a
              href="#brand-advertising"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-lg text-sm font-semibold text-[var(--muted)] hover:text-[var(--text)]"
            >
              Brand Advertising
            </a>
            <a
              href="#sentiment-analytics"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-lg text-sm font-semibold text-[var(--muted)] hover:text-[var(--text)]"
            >
              Sentiment Analytics
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-lg text-sm font-semibold text-[var(--muted)] hover:text-[var(--text)]"
            >
              How It Works
            </a>
          </nav>

          <div className="pt-4 border-t border-[var(--line)] flex flex-col gap-3">
            <Link
              href="/login"
              className="w-full text-center py-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--text)]"
            >
              Sign In
            </Link>
            <Link
              href="/dashboard"
              className="w-full text-center py-2.5 rounded-full text-sm font-bold bg-orange-500 text-[#070B12] shadow-md flex items-center justify-center gap-2"
            >
              <span>Launch App</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};
