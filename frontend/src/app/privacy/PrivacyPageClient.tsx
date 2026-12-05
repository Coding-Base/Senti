'use client';

import React from 'react';
import Link from 'next/link';
import { Shield, Lock, Database, Globe, Clock, UserCheck, Mail } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { LandingFooter } from '@/components/landing';
import { Pill } from '@/components/ui/kit';

const TOC_ITEMS = [
  { id: 'overview', label: '1. Overview & Scope' },
  { id: 'data-collected', label: '2. Information We Collect' },
  { id: 'how-we-use', label: '3. How We Use Information' },
  { id: 'public-social-data', label: '4. Public Social Media Data' },
  { id: 'security-isolation', label: '5. Security & Workspace Isolation' },
  { id: 'retention', label: '6. Data Retention' },
  { id: 'rights', label: '7. Your Privacy Rights' },
  { id: 'contact', label: '8. Contact Us' },
];

export default function PrivacyPageClient() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col font-sans">
      <PublicHeader />

      <main className="flex-1 pt-20">
        {/* Header Band */}
        <section className="border-b border-[var(--line)] bg-[var(--surface)]">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
            <div className="max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/20 bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent-text)]">
                <Shield size={12} />
                <span>Trust &amp; Compliance</span>
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
                Privacy Policy
              </h1>
              <p className="text-sm leading-relaxed text-[var(--muted)] sm:text-base">
                Senti Inc. (&ldquo;Senti&rdquo;, &ldquo;we&rdquo;, &ldquo;our&rdquo;) is committed to protecting the
                privacy and integrity of your workspace, campaign, and account data in alignment with the Nigeria Data
                Protection Regulation (NDPR) and the General Data Protection Regulation (GDPR).
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Pill tone="accent">Last Updated: December 2026</Pill>
                <Pill tone="pos">GDPR &amp; NDPR Aligned</Pill>
              </div>
            </div>
          </div>
        </section>

        {/* Body */}
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
          {/* Mobile Horizontal Jump Bar */}
          <div className="mb-6 flex gap-2 overflow-x-auto pb-2 lg:hidden">
            {TOC_ITEMS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="shrink-0 whitespace-nowrap rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--text)]"
              >
                {item.label}
              </a>
            ))}
          </div>

          <div className="flex flex-col gap-8 lg:flex-row">
            {/* Sticky Desktop TOC */}
            <aside className="hidden lg:block lg:w-64 lg:shrink-0">
              <nav
                aria-label="Privacy policy sections"
                className="sticky top-24 space-y-1 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4"
              >
                <div className="px-2 pb-2 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  Contents
                </div>
                {TOC_ITEMS.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="block rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            </aside>

            {/* Legal & Analytical Content */}
            <article className="min-w-0 flex-1 space-y-8 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-8">
              <section id="overview" className="scroll-mt-24 space-y-3">
                <div className="flex items-center gap-2 text-[var(--accent-text)]">
                  <Globe size={16} />
                  <h2 className="text-lg font-semibold text-[var(--text)]">1. Overview &amp; Scope</h2>
                </div>
                <p className="text-sm leading-7 text-[var(--muted)]">
                  This Privacy Policy explains how Senti collects, uses, stores, and safeguards personal and workspace
                  information when you visit our website, create an account, manage influencer campaigns, or use our
                  analytics and reporting services.
                </p>
              </section>

              <section id="data-collected" className="scroll-mt-24 space-y-3 border-t border-[var(--line)] pt-6">
                <div className="flex items-center gap-2 text-[var(--accent-text)]">
                  <Database size={16} />
                  <h2 className="text-lg font-semibold text-[var(--text)]">2. Information We Collect</h2>
                </div>
                <ul className="list-disc space-y-2 pl-5 text-sm leading-7 text-[var(--muted)]">
                  <li>
                    <strong className="text-[var(--text)]">Account &amp; Workspace Information:</strong> Name, email
                    address, authentication credentials (or Google OAuth profile identifiers), workspace name, and team
                    member role assignments.
                  </li>
                  <li>
                    <strong className="text-[var(--text)]">Campaign &amp; Brand Assets:</strong> Campaign titles,
                    budgets, client/brand names, creator lineups, custom report edits, and uploaded workspace logos.
                  </li>
                  <li>
                    <strong className="text-[var(--text)]">Billing &amp; Transaction Metadata:</strong> Subscription
                    plans, credit balances, and payment references processed via third-party payment providers (such as
                    Paystack). Senti does not store raw card numbers on its servers.
                  </li>
                  <li>
                    <strong className="text-[var(--text)]">Technical &amp; Security Logs:</strong> IP addresses, browser
                    metadata, API usage logs, and session tokens used to maintain security, prevent abuse, and diagnose
                    errors.
                  </li>
                </ul>
              </section>

              <section id="how-we-use" className="scroll-mt-24 space-y-3 border-t border-[var(--line)] pt-6">
                <h2 className="text-lg font-semibold text-[var(--text)]">3. How We Use Information</h2>
                <p className="text-sm leading-7 text-[var(--muted)]">
                  We process information strictly to deliver and improve the Senti platform:
                </p>
                <ul className="list-disc space-y-1.5 pl-5 text-sm leading-7 text-[var(--muted)]">
                  <li>Authenticate users, enforce workspace permissions, and isolate client environments.</li>
                  <li>Compute Senti Scores, authenticity signals, sentiment distributions, and campaign projections.</li>
                  <li>Meter credit usage, process plan subscriptions/top-ups, and prevent fraudulent or abusive activity.</li>
                  <li>Generate executive PDF reports and deliver transactional notifications (e.g., email verification, team invites).</li>
                </ul>
              </section>

              <section id="public-social-data" className="scroll-mt-24 space-y-3 border-t border-[var(--line)] pt-6">
                <h2 className="text-lg font-semibold text-[var(--text)]">4. Public Social Media Data</h2>
                <p className="text-sm leading-7 text-[var(--muted)]">
                  When a workspace requests a creator audit or tracks a campaign post URL on Instagram, TikTok, or X,
                  Senti retrieves publicly available profile metadata, post engagement counts, and public comments. This
                  data is analyzed solely to provide aggregated sentiment, dialect, and authenticity intelligence to the
                  requesting workspace. We do not access private direct messages or non-public account data.
                </p>
              </section>

              <section id="security-isolation" className="scroll-mt-24 space-y-3 border-t border-[var(--line)] pt-6">
                <div className="flex items-center gap-2 text-[var(--accent-text)]">
                  <Lock size={16} />
                  <h2 className="text-lg font-semibold text-[var(--text)]">5. Security &amp; Workspace Isolation</h2>
                </div>
                <p className="text-sm leading-7 text-[var(--muted)]">
                  Each brand or agency workspace is logically isolated at the API and database query layer. All traffic
                  is encrypted in transit via TLS/HTTPS, passwords are hashed using industry-standard algorithms, and
                  administrative access is gated by role-based access controls and audit logging.
                </p>
              </section>

              <section id="retention" className="scroll-mt-24 space-y-3 border-t border-[var(--line)] pt-6">
                <div className="flex items-center gap-2 text-[var(--accent-text)]">
                  <Clock size={16} />
                  <h2 className="text-lg font-semibold text-[var(--text)]">6. Data Retention</h2>
                </div>
                <p className="text-sm leading-7 text-[var(--muted)]">
                  We retain account and campaign data for as long as your workspace remains active or as required to
                  comply with legal, tax, and billing obligations. Cached creator intelligence snapshots are periodically
                  refreshed or purged according to platform retention schedules.
                </p>
              </section>

              <section id="rights" className="scroll-mt-24 space-y-3 border-t border-[var(--line)] pt-6">
                <div className="flex items-center gap-2 text-[var(--accent-text)]">
                  <UserCheck size={16} />
                  <h2 className="text-lg font-semibold text-[var(--text)]">7. Your Privacy Rights</h2>
                </div>
                <p className="text-sm leading-7 text-[var(--muted)]">
                  Depending on your jurisdiction (including under GDPR and NDPR), you have the right to request access
                  to your personal data, correct inaccurate information, export your workspace data, or request deletion
                  of your account. Workspace owners can also manage or remove team members and workspace assets directly
                  in{' '}
                  <Link href="/settings" className="font-medium text-[var(--accent-text)] hover:underline">
                    Workspace Settings
                  </Link>
                  .
                </p>
              </section>

              <section id="contact" className="scroll-mt-24 space-y-3 border-t border-[var(--line)] pt-6">
                <div className="flex items-center gap-2 text-[var(--accent-text)]">
                  <Mail size={16} />
                  <h2 className="text-lg font-semibold text-[var(--text)]">8. Contact Us</h2>
                </div>
                <p className="text-sm leading-7 text-[var(--muted)]">
                  If you have questions about this Privacy Policy, data processing, or deletion requests, please contact
                  our privacy team at{' '}
                  <a
                    href="mailto:privacy@sentimetri.com"
                    className="font-medium text-[var(--accent-text)] hover:underline"
                  >
                    privacy@sentimetri.com
                  </a>
                  .
                </p>
              </section>
            </article>
          </div>
        </div>
      </main>

      <LandingFooter />
    </div>
  );
}
