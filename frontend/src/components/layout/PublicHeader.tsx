'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SentiMark } from '@/components/brand/SentiLogo';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { ArrowRight, ChevronDown, FileText, Menu, Shield, X } from 'lucide-react';

export const PublicHeader: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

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

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 15);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
      scrolled 
        ? 'py-2.5 bg-white/95 dark:bg-[#0c0e14]/95 backdrop-blur-xl border-b border-slate-200/80 dark:border-white/[0.08] shadow-xs' 
        : 'py-3.5 bg-white/85 dark:bg-[#0c0e14]/85 backdrop-blur-md border-b border-slate-200/60 dark:border-white/[0.06]'
    }`}>
      <div className="w-full px-4 sm:px-8 lg:px-12 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link href="/" className="inline-flex items-center gap-3 group select-none">
          <SentiMark size={36} />
          <div className="flex flex-col leading-none">
            <strong className="text-lg font-bold text-slate-900 dark:text-white tracking-tight font-sans">
              Senti
            </strong>
            <small className="text-[9px] font-bold tracking-[0.22em] uppercase text-slate-500 dark:text-slate-400 mt-1 font-sans">
              Influencer Intelligence
            </small>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <nav className="hidden lg:flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-100/90 dark:bg-white/[0.06] border border-slate-200/70 dark:border-white/[0.08]">
          <Link href="/#platform" className="px-3.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors">
            Platform
          </Link>
          <Link href="/#intelligence" className="px-3.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors">
            Intelligence
          </Link>
          <Link href="/#workflow" className="px-3.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors">
            Workflow
          </Link>
          <Link href="/#audience" className="px-3.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors">
            Audience
          </Link>
          <Link href="/pricing" className="px-3.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors">
            Pricing
          </Link>
          <Link href="/#faq" className="px-3.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors">
            FAQ
          </Link>
          <div ref={moreRef} className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-1 px-3.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              <span>More</span>
              <ChevronDown size={13} className={`transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
            </button>
            {moreOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-2 w-48 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-1.5 shadow-[var(--shadow-lg)] z-50"
              >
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

        {/* Actions */}
        <div className="hidden sm:flex items-center gap-3">
          <ThemeToggle />
          {pathname !== '/login' && (
            <Link
              href="/login"
              className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white transition-colors rounded-full"
            >
              Sign In
            </Link>
          )}
          {pathname !== '/register' && (
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#315e91] hover:bg-[#284c75] rounded-full shadow-xs transition-all"
            >
              <span>Start Free</span>
              <ArrowRight size={13} />
            </Link>
          )}
        </div>

        {/* Mobile menu toggle */}
        <div className="flex sm:hidden items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="sm:hidden px-4 pt-3 pb-5 bg-white dark:bg-[#0c0e14] border-b border-slate-200 dark:border-white/[0.08] space-y-3">
          <div className="flex flex-col space-y-2">
            <Link href="/#platform" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 text-sm text-slate-700 dark:text-slate-200 font-medium">Platform</Link>
            <Link href="/#intelligence" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 text-sm text-slate-700 dark:text-slate-200 font-medium">Intelligence</Link>
            <Link href="/#workflow" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 text-sm text-slate-700 dark:text-slate-200 font-medium">Workflow</Link>
            <Link href="/#audience" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 text-sm text-slate-700 dark:text-slate-200 font-medium">Audience</Link>
            <Link href="/pricing" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 text-sm text-slate-700 dark:text-slate-200 font-medium">Pricing</Link>
            <Link href="/#faq" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 text-sm text-slate-700 dark:text-slate-200 font-medium">FAQ</Link>
            <Link href="/docs" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 text-sm text-slate-700 dark:text-slate-200 font-medium">Documentation</Link>
            <Link href="/privacy" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 text-sm text-slate-700 dark:text-slate-200 font-medium">Privacy Policy</Link>
          </div>
          <div className="pt-2 border-t border-slate-200 dark:border-white/[0.08] flex flex-col gap-2">
            {pathname !== '/login' && (
              <Link href="/login" onClick={() => setMobileMenuOpen(false)} className="w-full text-center py-2.5 text-xs font-bold text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-white/[0.1] rounded-xl">
                Sign In
              </Link>
            )}
            {pathname !== '/register' && (
              <Link href="/register" onClick={() => setMobileMenuOpen(false)} className="w-full text-center py-2.5 text-xs font-bold text-white bg-[#315e91] rounded-xl">
                Start Free
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
