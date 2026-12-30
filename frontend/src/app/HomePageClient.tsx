'use client';

import React, { useState, useEffect } from 'react';
import './home.css';
import './home-redesign.css';

import {
  LandingNavbar,
  HeroSection,
  PlatformPillarsSection,
  ProductCarouselSection,
  IntelligenceSection,
  VerifiedAudienceSection,
  WorkflowSection,
  WhoWeServeSection,
  PricingSection,
  FAQSection,
  CTASection,
  LandingFooter,
} from '@/components/landing';

export default function HomePage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  // Synchronize theme with localStorage and document attributes
  useEffect(() => {
    const stored = localStorage.getItem('senti-theme') || localStorage.getItem('theme');
    const isDark =
      stored === 'dark' ||
      (!stored && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    const mode = isDark ? 'dark' : 'light';
    setTheme(mode);
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.classList.toggle('light', !isDark);
    document.documentElement.setAttribute('data-mode', mode);
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('senti-theme', next);
    localStorage.setItem('theme', next);
    const isDark = next === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.classList.toggle('light', !isDark);
    document.documentElement.setAttribute('data-mode', next);
  };

  // Scroll reveal animation observer
  useEffect(() => {
    const els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      els.forEach((e) => e.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -60px 0px' }
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);

  return (
    <div className="sentimentri-home">
      {/* Dynamic volumetric ambient accent glow */}
      <div className="accent-layer" aria-hidden="true">
        <div className="orb orb-1"></div>
        <div className="orb orb-2"></div>
        <div className="orb orb-3"></div>
        <div className="orb orb-4"></div>
      </div>

      {/* Navigation */}
      <LandingNavbar
        theme={theme}
        toggleTheme={toggleTheme}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
      />

      <main>
        <HeroSection />
        <PlatformPillarsSection />
        <ProductCarouselSection />
        <IntelligenceSection />
        <VerifiedAudienceSection />
        <WorkflowSection />
        <WhoWeServeSection />
        <PricingSection showTopUp={false} />
        <FAQSection />
        <CTASection />
      </main>

      <LandingFooter />
    </div>
  );
}
