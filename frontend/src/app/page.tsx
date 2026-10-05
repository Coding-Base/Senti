'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { SentiMark } from '@/components/brand/SentiLogo';
import './home.css';

export default function HomePage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [currentYear, setCurrentYear] = useState(2026);

  // Synchronize theme with localStorage and document
  useEffect(() => {
    setCurrentYear(new Date().getFullYear());
    const stored = localStorage.getItem('senti-theme') || localStorage.getItem('theme');
    if (stored === 'dark' || (!stored && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      setTheme('dark');
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
      document.documentElement.setAttribute('data-mode', 'dark');
    } else {
      setTheme('light');
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      document.documentElement.setAttribute('data-mode', 'light');
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('senti-theme', next);
    localStorage.setItem('theme', next);
    if (next === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
      document.documentElement.setAttribute('data-mode', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      document.documentElement.setAttribute('data-mode', 'light');
    }
  };

  // Nav Scroll and Active Section
  useEffect(() => {
    const nav = document.getElementById('nav');
    const links = document.querySelectorAll('#navLinks a');
    const sections = ['platform', 'intelligence', 'workflow', 'stories', 'faq']
      .map(id => document.getElementById(id))
      .filter(Boolean);

    const onScroll = () => {
      if (nav) nav.classList.toggle('scrolled', window.scrollY > 20);
      const scrollPos = window.scrollY + 140;
      let current = '';
      sections.forEach(sec => {
        if (sec && (sec as HTMLElement).offsetTop <= scrollPos) current = sec.id;
      });
      links.forEach(l => {
        l.classList.toggle('active', (l as HTMLElement).dataset.section === current);
      });
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Reveal On Scroll with IntersectionObserver
  useEffect(() => {
    const els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      els.forEach(e => e.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver(
      entries => {
        entries.forEach(e => {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -60px 0px' }
    );
    els.forEach(e => io.observe(e));
    return () => io.disconnect();
  }, []);

  // Counters Animation
  useEffect(() => {
    function animate(el: HTMLElement) {
      const to = parseFloat(el.dataset.count || '0');
      const dec = parseInt(el.dataset.decimals || '0', 10);
      const suf = el.dataset.suffix || '';
      const dur = 2000;
      const start = performance.now();
      function tick(now: number) {
        const p = Math.min((now - start) / dur, 1);
        const eased = 1 - Math.pow(1 - p, 4);
        el.textContent = (to * eased).toFixed(dec) + suf;
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }

    const els = document.querySelectorAll<HTMLElement>('[data-count]');
    if (!('IntersectionObserver' in window)) {
      els.forEach(animate);
      return;
    }
    const io = new IntersectionObserver(
      entries => {
        entries.forEach(e => {
          if (e.isIntersecting) {
            animate(e.target as HTMLElement);
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.5 }
    );
    els.forEach(e => io.observe(e));
    return () => io.disconnect();
  }, []);

  // FAQ Accordion
  useEffect(() => {
    const faqItems = document.querySelectorAll('.faq');
    const handlers: { item: Element; clickHandler: () => void }[] = [];

    faqItems.forEach(item => {
      const q = item.querySelector('.faq-q');
      if (q) {
        const clickHandler = () => {
          const isOpen = item.classList.contains('open');
          faqItems.forEach(i => i.classList.remove('open'));
          if (!isOpen) item.classList.add('open');
        };
        q.addEventListener('click', clickHandler);
        handlers.push({ item: q, clickHandler });
      }
    });

    return () => {
      handlers.forEach(({ item, clickHandler }) => {
        item.removeEventListener('click', clickHandler);
      });
    };
  }, []);

  return (
    <div className="sentimentri-home">

<div className="accent-layer" aria-hidden="true">
  <div className="orb orb-1"></div>
  <div className="orb orb-2"></div>
  <div className="orb orb-3"></div>
  <div className="orb orb-4"></div>
</div>

{/* ============== NAVBAR ============== */}
<header className="nav" id="nav">
  <div className="nav-inner">
    <Link href="/" className="brand">
      <SentiMark size={36} />
      <div className="brand-text">
        <strong>Senti</strong>
        <small>Influencer Intelligence</small>
      </div>
    </Link>
    <nav className="nav-links" id="navLinks">
      <a href="#platform" data-section="platform">Platform</a>
      <a href="#intelligence" data-section="intelligence">Intelligence</a>
      <a href="#workflow" data-section="workflow">Workflow</a>
      <a href="#stories" data-section="stories">Stories</a>
      <a href="#faq" data-section="faq">FAQ</a>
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
      <Link href="/register" className="btn btn-primary">
        <span>Start Free</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
      </Link>
    </div>

    <button className="mobile-toggle" id="mobileToggle" aria-label="Toggle menu">
      <svg id="mobileIcon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
    </button>
  </div>

  <div className={`mobile-menu ${mobileMenuOpen ? 'open' : ''}`} id="mobileMenu">
    <a href="#platform" onClick={() => setMobileMenuOpen(false)}>Platform</a>
    <a href="#intelligence" onClick={() => setMobileMenuOpen(false)}>Intelligence</a>
    <a href="#workflow" onClick={() => setMobileMenuOpen(false)}>Workflow</a>
    <a href="#stories" onClick={() => setMobileMenuOpen(false)}>Stories</a>
    <a href="#faq" onClick={() => setMobileMenuOpen(false)}>FAQ</a>
    <Link href="/login" onClick={() => setMobileMenuOpen(false)} className="btn btn-ghost" style={{ marginTop: "10px" }}>Sign In</Link>
    <Link href="/register" onClick={() => setMobileMenuOpen(false)} className="btn btn-primary" style={{ marginTop: "8px" }}>Start Free</Link>
  </div>
</header>

<main>

{/* ============== HERO ============== */}
<section className="hero">
  <div className="hero-inner">
    <div className="hero-left">
      <div className="tag reveal">
        <span className="tag-dot"></span>
        <span>The New Standard</span>
      </div>

      <h1 className="reveal d1">
        Where influence<br />
        becomes <em>intelligence.</em>
      </h1>

      <p className="hero-sub reveal d2">
        Senti replaces follower counts and empty likes with real
        audience sentiment — read in every dialect, verified in every comment.
      </p>

      <div className="hero-ctas reveal d3">
        <Link href="/register" className="btn btn-primary btn-lg">
          <span>Start Free Trial</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
        </Link>
        <a href="#intelligence" className="btn btn-ghost btn-lg">See How It Works</a>
      </div>

      <div className="hero-trust reveal d4">
        <div className="hero-avatars">
          <img src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&q=80" alt="" />
          <img src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&q=80" alt="" />
          <img src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=100&q=80" alt="" />
          <img src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&q=80" alt="" />
        </div>
        <div className="t">
          Trusted by <strong>200+ brand teams</strong><br />
          across Africa &amp; Europe
        </div>
      </div>
    </div>

    <div className="hero-visual reveal from-l d2">
      <div className="campaign-card">
        <div className="cc-head">
          <div className="left">
            <div className="cc-avatar">
              <img src="https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=150&q=80" alt="" />
            </div>
            <div className="cc-name">
              <strong>Amara Okafor</strong>
              <span>Lifestyle · TikTok</span>
            </div>
          </div>
          <div className="cc-badge">Verified</div>
        </div>

        <div className="cc-ring-wrap">
          <div className="cc-ring">
            <svg width="78" height="78" viewBox="0 0 78 78">
              <circle cx="39" cy="39" r="33" fill="none" stroke="rgba(10,14,26,0.06)" strokeWidth="6" />
              <circle cx="39" cy="39" r="33" fill="none" stroke="url(#ringGrad)" strokeWidth="6" strokeLinecap="round"
                strokeDasharray="207" strokeDashoffset="31" />
              <defs>
                <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" />
                  <stop offset="55%" stopColor="#ec4899" />
                  <stop offset="100%" stopColor="#6366f1" />
                </linearGradient>
              </defs>
            </svg>
            <div className="pct">85</div>
          </div>
          <div className="cc-ring-text">
            <strong>Exceptional resonance</strong>
            <span>Audience deeply aligned with this creator's voice</span>
          </div>
        </div>

        <div className="cc-comment">
          <div className="cc-comment-head">
            <span>@chidi_tech</span>
            <span className="cc-comment-tag">High Intent</span>
          </div>
          <p>"Omo this gadget mad gan! Where person fit buy am? Drop the link sharp sharp."</p>
        </div>

        <div className="cc-foot">
          <div className="item">
            <span className="l">Dialect</span>
            <span className="v">Pidgin</span>
          </div>
          <div className="item">
            <span className="l">Intent</span>
            <span className="v">Purchase</span>
          </div>
          <div className="item">
            <span className="l">Confidence</span>
            <span className="v">Very high</span>
          </div>
        </div>
      </div>

      <div className="float-pill f1">
        <div className="ic">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
        </div>
        <div className="info">
          <strong>Genuine audience</strong>
          <span>98.4% human</span>
        </div>
      </div>

      <div className="float-pill f2">
        <div className="ic">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M23 6l-9.5 9.5-5-5L1 18"/><path d="M17 6h6v6"/></svg>
        </div>
        <div className="info">
          <strong>+42% lift</strong>
          <span>Measured ROI</span>
        </div>
      </div>
    </div>
  </div>
</section>

{/* ============== MARQUEE ============== */}
<section className="marquee-sect">
  <div className="container">
    <p className="marquee-title">Trusted by category leaders across Africa &amp; Europe</p>
  </div>
  <div className="marquee-mask">
    <div className="marquee-track">
      <span>Pulse Media</span><span>AfriPay</span><span>OmniChannel</span>
      <span>Lagos Labs</span><span>Zuri Beauty</span><span>Northwind</span>
      <span>Accra Ventures</span><span>Nairobi Tech</span><span>Helios</span>
      <span>Meridian</span>
      <span>Pulse Media</span><span>AfriPay</span><span>OmniChannel</span>
      <span>Lagos Labs</span><span>Zuri Beauty</span><span>Northwind</span>
      <span>Accra Ventures</span><span>Nairobi Tech</span><span>Helios</span>
      <span>Meridian</span>
    </div>
  </div>
</section>

{/* ============== MANIFESTO ============== */}
<section className="manifesto">
  <div className="manifesto-inner">
    <p className="manifesto-quote reveal">
      The internet doesn't need more dashboards.<br />
      It needs <span className="accent">more listening.</span>
      <br /><br />
      <span className="muted">
        Every day, millions of people tell brands the truth in the comment
        section. Most of it goes unread. We built Senti to change that.
      </span>
    </p>
    <div className="manifesto-mark reveal d1"></div>
  </div>
</section>

{/* ============== PLATFORM — THREE PILLARS ============== */}
<section className="section" id="platform">
  <div className="container">
    <div className="sec-head center reveal">
      <div className="eyebrow">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
        <span>What Changes</span>
      </div>
      <h2 className="sec-title">
        Feel the difference<br />
        <em>the moment it goes live.</em>
      </h2>
      <p className="sec-sub">
        Three quiet shifts that turn influencer campaigns from guesswork into
        the most trusted part of your media plan.
      </p>
    </div>

    <div className="pillars">
      <div className="pillar p1 reveal">
        <div className="icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 4 10 15 15 0 0 1-4 10 15 15 0 0 1-4-10 15 15 0 0 1 4-10z"/></svg>
        </div>
        <h3>Read the Room</h3>
        <p>
          Every comment, in every dialect — Pidgin, Sheng, Yoruba-English,
          youth slang — understood the way a human would. Genuine excitement
          never gets lost as "neutral."
        </p>
      </div>

      <div className="pillar p2 reveal d1">
        <div className="icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>
        </div>
        <h3>Trust What You See</h3>
        <p>
          Bots, comment pods, and phantom followers quietly filtered out
          before a single dollar is committed. What remains is a real,
          breathing audience — verified.
        </p>
      </div>

      <div className="pillar p3 reveal d2">
        <div className="icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        </div>
        <h3>See the Signal</h3>
        <p>
          Purchase intent, delivery questions, promo-code requests — surfaced
          from the noise so your team knows exactly which creators are
          quietly driving revenue.
        </p>
      </div>
    </div>
  </div>
</section>

{/* ============== WHY WE EXIST ============== */}
<section className="section tight">
  <div className="container">
    <div className="why-exist">
      <div className="why-exist-copy reveal">
        <div className="eyebrow">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M2 12h20"/></svg>
          <span>Why We Exist</span>
        </div>
        <h3>The story that made us build <em>this.</em></h3>
        <p>
          A few years ago, we watched a brand spend six figures on what
          everyone called the "perfect" creator — a million followers,
          beautiful content, glowing engagement metrics.
        </p>
        <p>
          Then we opened the comments. Below almost every post were rows
          of <span className="highlight">"nice pic dm me for followers"</span> and identical
          heart emojis from accounts that had never posted once. The
          influencer had bought their numbers. The brand had bought
          the story.
        </p>
        <p>
          <span className="highlight">Nobody asked what the audience actually felt.</span>
          Not because they didn't care — because no tool could tell them.
        </p>
        <p>
          Senti exists for one reason: to close that gap. To read what
          audiences are really saying, in every language and every dialect,
          and to give brands the honest picture they've never had before.
        </p>
      </div>

      <div className="why-exist-stats">
        <div className="w-exist-card a reveal from-l">
          <div className="ic">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
          </div>
          <div className="copy">
            <strong>We read every comment.</strong>
            <span>Not just the loudest ones. Not just the ones in English. Every single one.</span>
          </div>
        </div>

        <div className="w-exist-card b reveal from-l d1">
          <div className="ic">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          </div>
          <div className="copy">
            <strong>We tell the truth first.</strong>
            <span>Even when the truth is inconvenient. Even when it's ugly. Especially then.</span>
          </div>
        </div>

        <div className="w-exist-card c reveal from-l d2">
          <div className="ic">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          </div>
          <div className="copy">
            <strong>We remember the human.</strong>
            <span>Behind every follower count is a person with a Tuesday afternoon and a decision to make.</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

{/* ============== INTELLIGENCE — FEATURE 1 ============== */}
<section className="section tighter" id="intelligence">
  <div className="container">
    <div className="feature">
      <div className="feature-copy reveal">
        <div className="eyebrow">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M2 12h20"/></svg>
          <span>Dialect-Calibrated</span>
        </div>
        <h3>The only engine that speaks <em>your audience's language.</em></h3>
        <p>
          Global sentiment tools miss the warmth, the wit, the exact tone of
          West African and diaspora audiences. Ours doesn't. Every comment is
          read the way it was meant — with all its humour, urgency and heart.
        </p>
        <div className="feature-list">
          <div className="feature-list-item">
            <div className="ic"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
            <span>Native Pidgin, Sheng, Yoruba-English and youth vernacular</span>
          </div>
          <div className="feature-list-item">
            <div className="ic"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
            <span>Emotional nuance — sarcasm, delight, curiosity — all preserved</span>
          </div>
          <div className="feature-list-item">
            <div className="ic"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
            <span>Reads across Instagram, TikTok, YouTube and X in real time</span>
          </div>
        </div>
      </div>

      <div className="feature-visual reveal from-l d1">
        <img src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=900&q=80" alt="Team reading audience insights" />
        <div className="visual-chip">
          <div className="ic">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
          </div>
          <div className="info">
            <strong>"Omo this is mad"</strong>
            <span>Read as: delighted · high intent</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

{/* ============== FEATURE 2 — VERIFIED AUDIENCES ============== */}
<section className="section tight">
  <div className="container">
    <div className="feature reverse">
      <div className="feature-copy reveal">
        <div className="eyebrow">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          <span>Verified Audiences</span>
        </div>
        <h3>Know your spend is landing on <em>real people.</em></h3>
        <p>
          The quiet threat in every campaign is the audience you can't see.
          Senti quietly audits authenticity in the background, so you
          walk into every partnership with clear eyes.
        </p>
        <div className="feature-list">
          <div className="feature-list-item">
            <div className="ic"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
            <span>Every creator scored for audience integrity</span>
          </div>
          <div className="feature-list-item">
            <div className="ic"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
            <span>Bot and comment-pod activity surfaced before contracts</span>
          </div>
          <div className="feature-list-item">
            <div className="ic"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
            <span>Full report for every creator in your roster</span>
          </div>
        </div>
      </div>

      <div className="feature-visual reveal from-r d1">
        <img src="https://images.unsplash.com/photo-1551434678-e076c223a692?w=900&q=80" alt="Team collaborating" />
        <div className="visual-chip">
          <div className="ic">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>
          </div>
          <div className="info">
            <strong>98.4% verified</strong>
            <span>Human audience fidelity</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

{/* ============== BELIEFS / VALUES ============== */}
<section className="section">
  <div className="container">
    <div className="sec-head center reveal">
      <div className="eyebrow">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4-6.2-4.6-6.2 4.6 2.4-7.4L2 9.4h7.6z"/></svg>
        <span>What We Believe</span>
      </div>
      <h2 className="sec-title">
        Four principles we won't <em>trade away.</em>
      </h2>
      <p className="sec-sub">
        These are not marketing words. They're the rules we work by, every
        single day, for every single customer.
      </p>
    </div>

    <div className="values-grid">
      <div className="value-card reveal">
        <span className="value-num">01</span>
        <h3>Listen First</h3>
        <p>
          We believe the smallest voice in the room is often the truest.
          Before we speak, before we sell, before we build — we read. The
          audience is the only expert worth listening to.
        </p>
      </div>

      <div className="value-card reveal d1">
        <span className="value-num">02</span>
        <h3>Tell the Truth</h3>
        <p>
          We would rather show you an uncomfortable number than a flattering
          one. Trust is the only metric that compounds. Everything else is
          noise dressed up as insight.
        </p>
      </div>

      <div className="value-card reveal d2">
        <span className="value-num">03</span>
        <h3>Honour the Craft</h3>
        <p>
          Great marketing isn't luck. It's taste, patience, and a deep
          respect for the people watching. We build tools that help brands
          earn their audience — not steal their attention.
        </p>
      </div>

      <div className="value-card reveal d3">
        <span className="value-num">04</span>
        <h3>Remember the Human</h3>
        <p>
          Behind every comment is a person. Behind every follow, a decision.
          We never forget that the numbers we show you are made of real
          lives, real Tuesdays, real choices.
        </p>
      </div>
    </div>
  </div>
</section>

{/* ============== WORKFLOW — TWO STAGES ============== */}
<section className="section" id="workflow">
  <div className="container">
    <div className="sec-head center reveal">
      <div className="eyebrow">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/></svg>
        <span>Two Stages</span>
      </div>
      <h2 className="sec-title">
        Predict. Then <em>prove.</em>
      </h2>
      <p className="sec-sub">
        Model the outcome before you sign. Verify it in real time once you
        deploy. No spreadsheets, ever.
      </p>
    </div>

    <div className="stages">
      <div className="stage s1 reveal from-r">
        <div className="stage-num-bg">01</div>
        <div className="stage-head">
          <div className="stage-step-pill">
            <span className="n">1</span>
            <span>Before You Sign</span>
          </div>
          <div className="stage-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/></svg>
          </div>
        </div>
        <h3>Predictive Proposals</h3>
        <p>See expected reach, engagement rhythm and sentiment polarity — before a creator ever signs a contract.</p>
        <div className="stage-list">
          <div className="stage-list-item">
            <div className="ic"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
            <span>Forecasted resonance per creator</span>
          </div>
          <div className="stage-list-item">
            <div className="ic"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
            <span>Budget and pacing projections</span>
          </div>
          <div className="stage-list-item">
            <div className="ic"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
            <span>Client-ready proposal, ready in one click</span>
          </div>
        </div>
      </div>

      <div className="stage s2 reveal from-l d1">
        <div className="stage-num-bg">02</div>
        <div className="stage-head">
          <div className="stage-step-pill">
            <span className="n">2</span>
            <span>While It Runs</span>
          </div>
          <div className="stage-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
          </div>
        </div>
        <h3>Live Execution</h3>
        <p>Watch sentiment shift in real time, track pacing against plan, and export board-ready reports when it matters.</p>
        <div className="stage-list">
          <div className="stage-list-item">
            <div className="ic"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
            <span>Live comment telemetry, all platforms in one view</span>
          </div>
          <div className="stage-list-item">
            <div className="ic"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
            <span>Friction alerts before they become headlines</span>
          </div>
          <div className="stage-list-item">
            <div className="ic"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
            <span>Executive summaries with verifiable attribution</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

{/* ============== WHO WE SERVE ============== */}
<section className="section tight">
  <div className="container">
    <div className="sec-head center reveal">
      <div className="eyebrow">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
        <span>Who We Serve</span>
      </div>
      <h2 className="sec-title">
        Built for the people who <em>carry the work.</em>
      </h2>
      <p className="sec-sub">
        Whether you sit inside a brand, run an agency, or stand in front of
        the camera yourself — Senti was made for your Tuesday.
      </p>
    </div>

    <div className="serve-grid">
      <div className="serve-card reveal">
        <div className="serve-image">
          <img src="https://images.unsplash.com/photo-1600880292203-757bb62b4baf?w=600&q=80" alt="Brand marketer" />
          <div className="serve-label">For Brands</div>
        </div>
        <div className="serve-body">
          <h3>Marketing leaders who need proof.</h3>
          <p>
            You're tired of defending influencer spend to a CFO who doesn't
            believe in it. Senti gives you the language to prove what
            worked, what didn't, and why — in a report your board will
            actually read.
          </p>
        </div>
      </div>

      <div className="serve-card reveal d1">
        <div className="serve-image">
          <img src="https://images.unsplash.com/photo-1552664730-d307ca884978?w=600&q=80" alt="Agency team" />
          <div className="serve-label">For Agencies</div>
        </div>
        <div className="serve-body">
          <h3>Agency operators who carry ten brands at once.</h3>
          <p>
            Every client wants to feel like your only client. Senti
            gives you isolated workspaces, white-labelled reporting, and
            clarity across every account — so you can pitch with confidence
            and deliver without chaos.
          </p>
        </div>
      </div>

      <div className="serve-card reveal d2">
        <div className="serve-image">
          <img src="https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=600&q=80" alt="Creator" />
          <div className="serve-label">For Creators</div>
        </div>
        <div className="serve-body">
          <h3>Creators who want to be taken seriously.</h3>
          <p>
            You're not a follower count. Senti gives the brands you
            work with a real window into the depth of your audience — so
            your rates stop being a negotiation and start being a
            reflection of the value you actually create.
          </p>
        </div>
      </div>
    </div>
  </div>
</section>

{/* ============== WHY — CINEMATIC ============== */}
<section className="section tight">
  <div className="container">
    <div className="reveal scale">
      <div className="why-visual">
        <img src="https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?w=1600&q=80" alt="Serene sky and clouds" />
        <div className="why-overlay">
          <div className="eyebrow-light">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4-6.2-4.6-6.2 4.6 2.4-7.4L2 9.4h7.6z"/></svg>
            <span>A New Perspective</span>
          </div>
          <h3>
            Most platforms count the noise.<br />
            We listen to the <em>feeling underneath it.</em>
          </h3>
        </div>
      </div>
    </div>
  </div>
</section>

{/* ============== STORIES ============== */}
<section className="section" id="stories">
  <div className="container">
    <div className="sec-head center reveal">
      <div className="eyebrow">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z"/></svg>
        <span>Stories</span>
      </div>
      <h2 className="sec-title">
        The people who live in it <em>every day.</em>
      </h2>
    </div>

    <div className="testi-grid">
      <div className="testi reveal">
        <p className="testi-quote">
          "Senti stopped us signing a creator with 1.2M followers whose audience was 78% bots. That single look saved our client forty-five thousand dollars."
        </p>
        <div className="testi-author">
          <div className="testi-avatar">
            <img src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&q=80" alt="" />
          </div>
          <div className="testi-info">
            <strong>Babajide Adeleke</strong>
            <span>Managing Director, Pulse Media</span>
          </div>
        </div>
      </div>

      <div className="testi reveal d1">
        <p className="testi-quote">
          "The way it reads Pidgin and youth slang is unmatched. Other tools called 80% of our customer comments neutral. Senti read them exactly right, on day one."
        </p>
        <div className="testi-author">
          <div className="testi-avatar">
            <img src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&q=80" alt="" />
          </div>
          <div className="testi-info">
            <strong>Chiamaka Nwosu</strong>
            <span>Head of Brand, AfriPay Global</span>
          </div>
        </div>
      </div>

      <div className="testi reveal d2">
        <p className="testi-quote">
          "Managing fourteen client brands in isolated vaults with custom PDF exports transformed our quarterly reviews. Brand recall climbed 42% in our very first quarter."
        </p>
        <div className="testi-author">
          <div className="testi-avatar">
            <img src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&q=80" alt="" />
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

{/* ============== STATS ============== */}
<section className="stats">
  <div className="container">
    <div className="stats-inner">
      <div className="stats-copy reveal">
        <h3>A few numbers we're proud of. <em>Just a few.</em></h3>
        <p>
          We don't fill dashboards with noise. Here are the three things
          that matter most to the brands we work with.
        </p>
      </div>

      <div className="stats-grid">
        <div className="stat reveal d1">
          <div className="num" data-count="48.2" data-decimals="1" data-suffix="M">0</div>
          <div className="lbl">Audience reached<br />across active campaigns</div>
        </div>
        <div className="stat reveal d2">
          <div className="num" data-count="98.4" data-decimals="1" data-suffix="%">0</div>
          <div className="lbl">Average human<br />audience fidelity</div>
        </div>
        <div className="stat reveal d3">
          <div className="num" data-count="42.4" data-decimals="1" data-suffix="%">0</div>
          <div className="lbl">Average conversion<br />lift per campaign</div>
        </div>
      </div>
    </div>
  </div>
</section>

{/* ============== LETTER FROM THE FOUNDERS ============== */}
<section className="letter-section">
  <div className="container">
    <div className="letter-card reveal scale">
      <div className="letter-mark">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4-6.2-4.6-6.2 4.6 2.4-7.4L2 9.4h7.6z"/></svg>
        <span>A Letter From Us</span>
      </div>
      <div className="letter-body">
        <p className="lead">
          Dear friend,
        </p>
        <p>
          Thank you for reading this far. Most people skim. The fact that
          you're still here tells us you care about what we care about —
          the difference between a campaign that looks good and one that
          actually <em>does</em> something.
        </p>
        <p>
          We built Senti because we got tired. Tired of watching
          brilliant brands waste money on creators who bought their
          followers. Tired of watching genuine creators undervalue
          themselves because nobody could prove what their audience really
          felt. Tired of the whole industry pretending that a like count is
          the same thing as love.
        </p>
        <p>
          So we built something different. Something slower, quieter, more
          careful. Something that reads every comment as if a person wrote
          it — because a person did. Something that tells you the truth
          even when the truth is hard to hear.
        </p>
        <p>
          We're not the biggest company in this space, and we're fine with
          that. We'd rather be the one you trust when it matters.
        </p>
        <p>
          If that sounds like what you're looking for, we'd love to work
          with you. And if it doesn't — well, we hope you find what you
          need somewhere. The industry needs more people asking better
          questions.
        </p>
        <p style={{ marginTop: "28px" }}>
          With respect,<br />
          <em>The Senti Team</em>
        </p>
      </div>
      <div className="letter-sign">
        <img src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&q=80" alt="" />
        <div className="who">
          <strong>Adaeze Nwankwo</strong>
          <span>Co-founder &amp; CEO</span>
        </div>
      </div>
    </div>
  </div>
</section>

{/* ============== PROMISE ============== */}
<section className="promise-section">
  <div className="promise-card reveal scale">
    <div className="promise-inner">
      <div className="eyebrow">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>
        <span>Our Promise</span>
      </div>
      <h2>The Senti <em>Pact.</em></h2>
      <p>
        Every number we show you, we stand behind. Every insight, audited.
        Every claim, sourced. This is not a marketing line — it's the
        operating principle behind every line of code we ship.
      </p>

      <div className="promise-list">
        <div className="promise-item">
          <div className="ic"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
          <span>If we can't prove a number, we won't show it to you.</span>
        </div>
        <div className="promise-item">
          <div className="ic"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
          <span>If our model gets something wrong, we'll say so — and fix it.</span>
        </div>
        <div className="promise-item">
          <div className="ic"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
          <span>If you leave, your data leaves with you. Always.</span>
        </div>
        <div className="promise-item">
          <div className="ic"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>
          <span>If we ever stop listening to audiences, we've failed. Call us out.</span>
        </div>
      </div>
    </div>
  </div>
</section>

{/* ============== FAQ ============== */}
<section className="section" id="faq">
  <div className="container">
    <div className="sec-head center reveal">
      <div className="eyebrow">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        <span>Questions</span>
      </div>
      <h2 className="sec-title">
        Everything you need <em>to know.</em>
      </h2>
    </div>

    <div className="faq-wrap">
      <div className="faq open reveal">
        <button className="faq-q">
          <strong>What makes Centi-Score™ different from engagement rate?</strong>
          <div className="faq-icon"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6"/></svg></div>
        </button>
        <div className="faq-a"><div className="faq-a-inner"><p>Traditional engagement treats a bot comment identically to a real purchase inquiry. Centi-Score™ reads the actual sentiment, emotion and intent inside every comment — giving you a true picture of whether an audience is genuinely excited, quietly curious, or beginning to lose interest.</p></div></div>
      </div>

      <div className="faq reveal">
        <button className="faq-q">
          <strong>How does Senti handle Pidgin, slang, and dialect?</strong>
          <div className="faq-icon"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6"/></svg></div>
        </button>
        <div className="faq-a"><div className="faq-a-inner"><p>Our Lexicon Engine is trained on Nigerian Pidgin, Ghanaian vernacular, Kenyan Sheng and youth social idioms. Generic tools miss these entirely and mislabel them as neutral. We read them exactly as they were meant — with all the humour, urgency and warmth intact.</p></div></div>
      </div>

      <div className="faq reveal">
        <button className="faq-q">
          <strong>Can agencies manage multiple client brands securely?</strong>
          <div className="faq-icon"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6"/></svg></div>
        </button>
        <div className="faq-a"><div className="faq-a-inner"><p>Yes. Every client gets a fully isolated vault with permission-scoped members, separate budgets and white-labelled executive reports. Nothing crosses over, ever. Your clients' data stays theirs — and yours stays yours.</p></div></div>
      </div>

      <div className="faq reveal">
        <button className="faq-q">
          <strong>Which platforms are supported?</strong>
          <div className="faq-icon"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6"/></svg></div>
        </button>
        <div className="faq-a"><div className="faq-a-inner"><p>Instagram Reels, TikTok, YouTube Shorts and X. Real-time ingestion with no manual scraping. If it has comments, we can read them.</p></div></div>
      </div>

      <div className="faq reveal">
        <button className="faq-q">
          <strong>Stage One versus Stage Two — how do they work together?</strong>
          <div className="faq-icon"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6"/></svg></div>
        </button>
        <div className="faq-a"><div className="faq-a-inner"><p>Stage One simulates reach, engagement and expected sentiment before you sign — so you walk into negotiations with evidence instead of hope. Stage Two tracks the live campaign: comment telemetry, pacing, friction alerts, and the final report your board will actually read.</p></div></div>
      </div>

      <div className="faq reveal">
        <button className="faq-q">
          <strong>How fast can we onboard an existing roster?</strong>
          <div className="faq-icon"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6"/></svg></div>
        </button>
        <div className="faq-a"><div className="faq-a-inner"><p>Import by CSV, or add creators manually in minutes. We immediately audit their recent activity to establish a baseline score and verified audience fidelity. Most teams go from signup to their first insight in under ten minutes.</p></div></div>
      </div>
    </div>
  </div>
</section>

{/* ============== FINAL CTA ============== */}
<section className="cta-section">
  <div className="cta-card reveal scale">
    <div className="cta-inner">
      <div className="eyebrow">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>
        <span>Early Access</span>
      </div>
      <h2>See what your campaigns <em>actually did.</em></h2>
      <p>Join the brands and agencies replacing vanity metrics with real audience sentiment. Set up your first audit in under ten minutes.</p>
      <div className="cta-actions">
        <Link href="/register" className="btn btn-primary btn-lg">
          <span>Start Free Trial</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
        </Link>
        <Link href="/login" className="btn btn-ghost btn-lg">Book a Live Demo</Link>
      </div>
      <div className="cta-note">
        <span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
          No credit card
        </span>
        <span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
          Cancel anytime
        </span>
        <span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
          14-day full access
        </span>
      </div>
    </div>
  </div>
</section>

</main>

{/* ============== FOOTER ============== */}
<footer>
  <div className="container">
    <div className="foot-grid">
      <div className="foot-brand">
        <div className="row flex items-center gap-3">
          <SentiMark size={36} />
          <span style={{ fontFamily: "'Fraunces'", fontSize: "20px", fontWeight: 600, letterSpacing: "-0.03em", color: "var(--ink)" }}>Senti</span>
        </div>
        <p>We help brands and agencies replace vanity metrics with real audience sentiment — read in every dialect, verified in every comment.</p>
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
          <li><a href="#intelligence">Centi-Score™</a></li>
          <li><a href="#stories" onClick={() => setMobileMenuOpen(false)}>Stories</a></li>
        </ul>
      </div>

      <div className="foot-col">
        <div className="foot-col-title">Trust &amp; Security</div>
        <ul>
          <li className="flex">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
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
    </div>
  );
}
