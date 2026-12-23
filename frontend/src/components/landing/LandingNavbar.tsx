'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, FileText, Shield } from 'lucide-react';
import { SentiMark } from '@/components/brand/SentiLogo';

interface LandingNavbarProps {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

export const LandingNavbar: React.FC<LandingNavbarProps> = ({
  theme,
  toggleTheme,
  mobileMenuOpen,
  setMobileMenuOpen,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const onDown = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [moreOpen]);

  // Nav scroll style and active section spy
  useEffect(() => {
    const nav = document.getElementById('nav');
    const links = document.querySelectorAll('#navLinks a');
    const sections = ['platform', 'journey', 'intelligence', 'authenticity', 'workflow', 'audience', 'pricing', 'faq']
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    const onScroll = () => {
      if (nav) nav.classList.toggle('scrolled', window.scrollY > 20);
      const scrollPos = window.scrollY + 140;
      let current = '';
      sections.forEach((sec) => {
        if (sec && (sec as HTMLElement).offsetTop <= scrollPos) {
          current = sec.id;
        }
      });
      links.forEach((l) => {
        l.classList.toggle('active', (l as HTMLElement).dataset.section === current);
      });
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className="nav" id="nav">
      <div className="nav-inner">
        <Link href="/" className="brand" onClick={() => setMobileMenuOpen(false)}>
          <SentiMark size={36} />
          <div className="brand-text">
            <strong>Senti</strong>
            <small>Influencer Intelligence</small>
          </div>
        </Link>

        <nav className="nav-links nav-links-minimal" id="navLinks" aria-label="Main navigation">
          <a href="#workflow" data-section="workflow">How It Works</a>
          <a href="#platform" data-section="platform">Features</a>
          <a href="#pricing" data-section="pricing">Pricing</a>
          <div ref={moreRef} className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-medium text-[var(--body)] transition-colors hover:text-[var(--ink)] cursor-pointer"
            >
              <span>More</span>
              <ChevronDown size={13} className={`transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
            </button>
            {moreOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-2 w-52 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-1.5 shadow-[var(--shadow-lg)] z-50"
              >
                <a
                  href="#journey"
                  role="menuitem"
                  onClick={() => setMoreOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)]"
                >
                  <span>Product Tour</span>
                </a>
                <a
                  href="#faq"
                  role="menuitem"
                  onClick={() => setMoreOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)]"
                >
                  <span>FAQ</span>
                </a>
                <Link
                  href="/docs"
                  role="menuitem"
                  onClick={() => setMoreOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)]"
                >
                  <FileText size={14} className="text-[var(--accent-text)]" />
                  <span>Documentation</span>
                </Link>
                <Link
                  href="/privacy"
                  role="menuitem"
                  onClick={() => setMoreOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)]"
                >
                  <Shield size={14} className="text-[var(--accent-text)]" />
                  <span>Privacy Policy</span>
                </Link>
              </div>
            )}
          </div>
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            onClick={toggleTheme}
            className="theme-switch-btn"
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle dark/light theme"
          >
            {theme === 'dark' ? (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5" />
                <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
              </svg>
            ) : (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )}
          </button>
          <Link href="/login" className="btn btn-ghost">Sign In</Link>
          <Link href="/register" className="btn btn-mockup-cta">
            <span>Start Free Trial</span>
          </Link>
        </div>

        {/* Mobile menu hamburger toggle with fixed React handler */}
        <button
          type="button"
          className="mobile-toggle"
          id="mobileToggle"
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobileMenu"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          {mobileMenuOpen ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          ) : (
            <svg id="mobileIcon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M3 6h18M3 12h18M3 18h18" />
            </svg>
          )}
        </button>
      </div>

      {/* Mobile Drawer Menu */}
      <nav className={`mobile-menu ${mobileMenuOpen ? 'open' : ''}`} id="mobileMenu" aria-label="Mobile navigation">
        <a href="#platform" onClick={() => setMobileMenuOpen(false)}>Platform</a>
        <a href="#journey" onClick={() => setMobileMenuOpen(false)}>Product tour</a>
        <a href="#workflow" onClick={() => setMobileMenuOpen(false)}>How it works</a>
        <a href="#audience" onClick={() => setMobileMenuOpen(false)}>For your team</a>
        <a href="#pricing" onClick={() => setMobileMenuOpen(false)}>Pricing</a>
        <a href="#faq" onClick={() => setMobileMenuOpen(false)}>FAQ</a>
        <Link href="/docs" onClick={() => setMobileMenuOpen(false)}>Documentation</Link>
        <Link href="/privacy" onClick={() => setMobileMenuOpen(false)}>Privacy Policy</Link>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 16px', marginTop: '4px' }}>
          <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--body)' }}>Theme</span>
          <button
            type="button"
            onClick={toggleTheme}
            className="theme-switch-btn"
            style={{ width: '34px', height: '34px' }}
            aria-label="Toggle dark/light theme"
          >
            {theme === 'dark' ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5" />
                <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
              </svg>
            ) : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )}
          </button>
        </div>
        <Link href="/login" onClick={() => setMobileMenuOpen(false)} className="btn btn-ghost" style={{ marginTop: '10px' }}>
          Sign In
        </Link>
        <Link href="/register" onClick={() => setMobileMenuOpen(false)} className="btn btn-primary" style={{ marginTop: '8px' }}>
          Start Free
        </Link>
      </nav>
    </header>
  );
};
