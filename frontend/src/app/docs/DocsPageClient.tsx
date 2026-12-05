'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Coins,
  FileText,
  Layers,
  Menu,
  MessageSquareText,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { LandingFooter } from '@/components/landing';
import { Pill, cx } from '@/components/ui/kit';

interface DocSection {
  id: string;
  category: 'Getting Started' | 'Core Metrics & Scoring' | 'Campaign Lifecycle' | 'Workspaces & Credits';
  title: string;
  summary: string;
  readTime: string;
  icon: React.ReactNode;
  keywords: string[];
  content: React.ReactNode;
}

const CATEGORIES: DocSection['category'][] = [
  'Getting Started',
  'Core Metrics & Scoring',
  'Campaign Lifecycle',
  'Workspaces & Credits',
];

function FormulaBox({ label, formula, note }: { label: string; formula: string; note?: string }) {
  return (
    <div className="my-4 rounded-2xl border border-[var(--line)] bg-[var(--surface-hover)] p-4">
      <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">{label}</div>
      <div className="mt-1.5 font-mono text-sm font-semibold text-[var(--text)] break-words">{formula}</div>
      {note && <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">{note}</p>}
    </div>
  );
}

function Callout({
  tone = 'accent',
  title,
  children,
}: {
  tone?: 'accent' | 'pos' | 'warn';
  title: string;
  children: React.ReactNode;
}) {
  const styles =
    tone === 'pos'
      ? 'border-[var(--pos)]/25 bg-[var(--pos-soft)]/50'
      : tone === 'warn'
      ? 'border-[var(--warn)]/25 bg-[var(--warn-soft)]/50'
      : 'border-[var(--accent)]/25 bg-[var(--accent-soft)]/50';
  const titleColor =
    tone === 'pos' ? 'text-[var(--pos)]' : tone === 'warn' ? 'text-[var(--warn)]' : 'text-[var(--accent-text)]';

  return (
    <div className={cx('my-4 rounded-2xl border p-4', styles)}>
      <div className={cx('text-xs font-bold uppercase tracking-wider', titleColor)}>{title}</div>
      <div className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{children}</div>
    </div>
  );
}

const DOC_SECTIONS: DocSection[] = [
  {
    id: 'overview',
    category: 'Getting Started',
    title: 'What is Senti?',
    summary: 'How Senti replaces vanity follower counts with verifiable audience sentiment, authenticity, and unit economics.',
    readTime: '3 min read',
    icon: <BookOpen size={16} />,
    keywords: ['overview', 'introduction', 'platform', 'sentiment', 'intelligence', 'quickstart'],
    content: (
      <div className="space-y-4 text-sm leading-7 text-[var(--muted)]">
        <p>
          Senti is an influencer intelligence and campaign analytics platform built for brands and agencies. Instead of
          evaluating creators solely on raw follower counts or surface-level likes, Senti audits real audience comments
          across <strong className="text-[var(--text)]">Instagram, TikTok, and X</strong>—including regional dialects
          and slang—to quantify whether an audience actually trusts, engages with, and responds positively to a creator.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-hover)] p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-text)]">1. Discover</div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
              Benchmark creators using Senti Score, Authenticity %, historical Engagement Rate, and niche resonance.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-hover)] p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-text)]">2. Forecast</div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
              Build campaign proposals with live reach, views, engagement, CPE, and CPM projections before committing budget.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-hover)] p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-text)]">3. Audit</div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
              Track live post URLs, inspect comment-level sentiment drivers, and export executive PDF reports.
            </p>
          </div>
        </div>
        <Callout title="Analytical Principle">
          Every metric in Senti is designed to be auditable back to source deliverables and comment samples—never a black-box vanity number.
        </Callout>
      </div>
    ),
  },
  {
    id: 'quick-start',
    category: 'Getting Started',
    title: 'Quick Start Workflow',
    summary: 'Go from workspace setup to your first creator audit and campaign proposal in under five minutes.',
    readTime: '3 min read',
    icon: <Sparkles size={16} />,
    keywords: ['quick start', 'onboarding', 'workspace', 'setup', 'first campaign'],
    content: (
      <div className="space-y-4 text-sm leading-7 text-[var(--muted)]">
        <ol className="list-decimal space-y-3 pl-5">
          <li>
            <strong className="text-[var(--text)]">Create & verify your workspace:</strong> Sign up, verify your email
            to unlock your 50-credit starter trial, and configure your Brand or Agency workspace in{' '}
            <code className="rounded bg-[var(--surface-hover)] px-1.5 py-0.5 text-xs text-[var(--text)]">/settings</code>.
          </li>
          <li>
            <strong className="text-[var(--text)]">Explore the Creator Roster:</strong> Open{' '}
            <code className="rounded bg-[var(--surface-hover)] px-1.5 py-0.5 text-xs text-[var(--text)]">/influencers</code>{' '}
            to inspect verified creators or request a fresh profile analysis across Instagram, TikTok, or X.
          </li>
          <li>
            <strong className="text-[var(--text)]">Draft a Campaign Proposal:</strong> Launch the 3-step wizard at{' '}
            <code className="rounded bg-[var(--surface-hover)] px-1.5 py-0.5 text-xs text-[var(--text)]">/campaigns/new</code>{' '}
            to set your budget, select creators, and review projected CPM, CPE, and reach.
          </li>
          <li>
            <strong className="text-[var(--text)]">Approve & Track Deliverables:</strong> Approve the proposal to begin
            execution, attach live post URLs, and monitor automated polling and comment sentiment in real time.
          </li>
        </ol>
      </div>
    ),
  },
  {
    id: 'senti-score',
    category: 'Core Metrics & Scoring',
    title: 'Senti Score (0–100)',
    summary: 'Composite creator and campaign quality index weighting sentiment resonance, authenticity, and engagement consistency.',
    readTime: '4 min read',
    icon: <Activity size={16} />,
    keywords: ['senti score', 'tier', 'elite', 'strong', 'average', 'below average', 'scoring'],
    content: (
      <div className="space-y-4 text-sm leading-7 text-[var(--muted)]">
        <p>
          The <strong className="text-[var(--text)]">Senti Score</strong> is a normalized 0–100 index summarizing overall
          creator or campaign quality. Rather than rewarding raw volume alone, it balances audience sentiment polarity,
          audience authenticity, and engagement efficiency relative to reach.
        </p>
        <div className="overflow-x-auto rounded-2xl border border-[var(--line)]">
          <table className="w-full min-w-[460px] border-collapse text-left text-xs">
            <thead className="bg-[var(--surface-hover)] text-[var(--muted)]">
              <tr>
                <th className="px-4 py-3 font-semibold">Score Range</th>
                <th className="px-4 py-3 font-semibold">Tier Label</th>
                <th className="px-4 py-3 font-semibold">Analytical Interpretation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)] text-[var(--text)]">
              <tr>
                <td className="px-4 py-3 font-mono font-semibold">90 – 100</td>
                <td className="px-4 py-3"><Pill tone="pos">Elite</Pill></td>
                <td className="px-4 py-3 text-[var(--muted)]">Exceptional positive audience affinity, high authenticity, and consistent engagement.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono font-semibold">75 – 89</td>
                <td className="px-4 py-3"><Pill tone="neu">Strong</Pill></td>
                <td className="px-4 py-3 text-[var(--muted)]">Reliable commercial fit with healthy organic discussion and low fraud risk.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono font-semibold">60 – 74</td>
                <td className="px-4 py-3"><Pill tone="muted">Average</Pill></td>
                <td className="px-4 py-3 text-[var(--muted)]">Mixed or passive audience response; inspect comment drivers before scaling spend.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono font-semibold">0 – 59</td>
                <td className="px-4 py-3"><Pill tone="neg">Below average</Pill></td>
                <td className="px-4 py-3 text-[var(--muted)]">Elevated negative sentiment, weak resonance, or authenticity concerns.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    ),
  },
  {
    id: 'authenticity',
    category: 'Core Metrics & Scoring',
    title: 'Authenticity & Fraud Detection',
    summary: 'How Senti scores audience integrity (0–100%) and flags bot activity, engagement pods, and suspicious spikes.',
    readTime: '4 min read',
    icon: <ShieldCheck size={16} />,
    keywords: ['authenticity', 'fraud', 'bots', 'pods', 'fake followers', 'integrity'],
    content: (
      <div className="space-y-4 text-sm leading-7 text-[var(--muted)]">
        <p>
          <strong className="text-[var(--text)]">Authenticity (%)</strong> measures the estimated share of genuine human
          audience interaction versus automated bots, repetitive spam templates, and coordinated engagement-pod behavior.
        </p>
        <div className="overflow-x-auto rounded-2xl border border-[var(--line)]">
          <table className="w-full min-w-[460px] border-collapse text-left text-xs">
            <thead className="bg-[var(--surface-hover)] text-[var(--muted)]">
              <tr>
                <th className="px-4 py-3 font-semibold">Authenticity %</th>
                <th className="px-4 py-3 font-semibold">Classification</th>
                <th className="px-4 py-3 font-semibold">Recommended Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)] text-[var(--text)]">
              <tr>
                <td className="px-4 py-3 font-mono font-semibold">80% – 100%</td>
                <td className="px-4 py-3"><Pill tone="pos">High authenticity</Pill></td>
                <td className="px-4 py-3 text-[var(--muted)]">Safe for primary campaign allocation and brand ambassadorship.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono font-semibold">60% – 79%</td>
                <td className="px-4 py-3"><Pill tone="neu">Moderate authenticity</Pill></td>
                <td className="px-4 py-3 text-[var(--muted)]">Acceptable for awareness campaigns; monitor post-level comment quality.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono font-semibold">40% – 59%</td>
                <td className="px-4 py-3"><Pill tone="warn">Borderline audience</Pill></td>
                <td className="px-4 py-3 text-[var(--muted)]">Audit comment samples manually; consider performance-capped fees.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono font-semibold">0% – 39%</td>
                <td className="px-4 py-3"><Pill tone="neg">High fraud risk</Pill></td>
                <td className="px-4 py-3 text-[var(--muted)]">High concentration of bot/pod signals; avoid unverified fixed-fee spend.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    ),
  },
  {
    id: 'sentiment-nlp',
    category: 'Core Metrics & Scoring',
    title: 'Comment Sentiment & Dialect NLP',
    summary: 'Positive, Neutral, and Negative comment classification, Net Sentiment calculation, and multilingual dialect parsing.',
    readTime: '5 min read',
    icon: <MessageSquareText size={16} />,
    keywords: ['sentiment', 'net sentiment', 'nlp', 'comments', 'pidgin', 'dialect', 'lexicon', 'llm'],
    content: (
      <div className="space-y-4 text-sm leading-7 text-[var(--muted)]">
        <p>
          Standard sentiment tools misclassify regional expressions, sarcasm, and local slang. Senti combines a{' '}
          <strong className="text-[var(--text)]">dialect-aware lexicon engine</strong> (covering English, Nigerian
          Pidgin, Yoruba, Igbo, Hausa, and creator-community slang) with{' '}
          <strong className="text-[var(--text)]">LLM qualitative synthesis</strong> to classify every audited comment
          into <span className="font-medium text-[var(--pos)]">Positive</span>,{' '}
          <span className="font-medium text-[var(--neu)]">Neutral</span>, or{' '}
          <span className="font-medium text-[var(--neg)]">Negative</span>.
        </p>
        <FormulaBox
          label="Net Sentiment Formula"
          formula="Net Sentiment (%) = ((Positive Comments − Negative Comments) ÷ Total Audited Comments) × 100"
          note="Ranges from -100% (all negative) to +100% (all positive). Neutral comments remain in the denominator to prevent small-sample inflation."
        />
        <p>
          In Campaign Execution and Creator Detail views, Senti also surfaces top{' '}
          <strong className="text-[var(--text)]">Positive &amp; Negative Keyword Drivers</strong> and per-creator
          qualitative takeaways so teams understand <em>why</em> an audience reacted the way it did.
        </p>
      </div>
    ),
  },
  {
    id: 'efficiency-metrics',
    category: 'Core Metrics & Scoring',
    title: 'Engagement Rate, CPM & CPE',
    summary: 'Standardized definitions for Views, Engagements, Engagement Rate (ER), Cost per Engagement, and Cost per 1,000 Views.',
    readTime: '4 min read',
    icon: <TrendingUp size={16} />,
    keywords: ['engagement rate', 'er', 'cpm', 'cpe', 'views', 'reach', 'roi', 'unit efficiency'],
    content: (
      <div className="space-y-4 text-sm leading-7 text-[var(--muted)]">
        <p>
          Senti normalizes performance across Instagram, TikTok, and X so media planners can compare creators on an
          apples-to-apples financial basis:
        </p>
        <FormulaBox
          label="Engagement Rate (ER)"
          formula="ER (%) = ((Likes + Comments + Shares + Saves) ÷ Views) × 100"
          note="When view counts are unavailable on image/text posts, reach or follower-normalized baselines are used."
        />
        <FormulaBox
          label="Cost per Engagement (CPE)"
          formula="CPE = Campaign or Creator Budget ÷ Total Engagements"
          note="Measures how efficiently spend converts into active audience interactions."
        />
        <FormulaBox
          label="Cost per 1,000 Views (CPM)"
          formula="CPM = (Campaign or Creator Budget ÷ Total Views) × 1,000"
          note="Standardized media efficiency benchmark for top-of-funnel video and awareness reach."
        />
      </div>
    ),
  },
  {
    id: 'campaign-lifecycle',
    category: 'Campaign Lifecycle',
    title: 'Proposal to Executive Report',
    summary: 'End-to-end guide covering Proposal creation, Creator Lineup modeling, Live Tracking, and PDF Report Preview.',
    readTime: '5 min read',
    icon: <Layers size={16} />,
    keywords: ['campaign', 'proposal', 'execution', 'report preview', 'pdf', 'tracking', 'polling'],
    content: (
      <div className="space-y-4 text-sm leading-7 text-[var(--muted)]">
        <p>Every campaign on Senti moves through three structured stages:</p>
        <div className="space-y-3">
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-hover)] p-4">
            <h3 className="text-sm font-semibold text-[var(--text)]">Stage 1: Proposal &amp; Forecasting</h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              Set brand, currency (NGN, USD, GBP, EUR, ZAR), target budget, and campaign dates. Add creators to the
              lineup and assign fees &amp; deliverable counts—the Live Projections panel computes Est. Reach, Est. Views,
              Est. Engagements, ER, CPE, and CPM in real time. Export a Proposal PDF for client sign-off.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-hover)] p-4">
            <h3 className="text-sm font-semibold text-[var(--text)]">Stage 2: Execution &amp; Automated Polling</h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              Approve and launch the proposal to activate live monitoring. Attach published post URLs; Senti
              periodically polls views, likes, comments, shares, and saves while auditing incoming comments for sentiment
              and authenticity. You can pause or resume polling anytime from the campaign header.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-hover)] p-4">
            <h3 className="text-sm font-semibold text-[var(--text)]">Stage 3: Report Preview &amp; Executive PDF</h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              Open <strong className="text-[var(--text)]">Preview Report</strong> to review and customize executive
              summaries, platform performance insights, and creator takeaways before generating the final branded PDF.
            </p>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'workspaces-credits',
    category: 'Workspaces & Credits',
    title: 'Workspaces, Team Roles & Credits',
    summary: 'How isolated Brand/Agency workspaces, role permissions, and credit consumption work across the platform.',
    readTime: '3 min read',
    icon: <Coins size={16} />,
    keywords: ['workspace', 'roles', 'owner', 'admin', 'analyst', 'viewer', 'credits', 'billing', 'cache'],
    content: (
      <div className="space-y-4 text-sm leading-7 text-[var(--muted)]">
        <p>
          Senti isolates campaigns, creator rosters, reports, and billing wallets per{' '}
          <strong className="text-[var(--text)]">Workspace</strong>. Agencies can manage separate client workspaces
          under a single account and invite team members with granular roles:
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-xs sm:text-sm">
          <li><strong className="text-[var(--text)]">Owner / Admin:</strong> Full access to campaigns, team management, workspace branding, and billing.</li>
          <li><strong className="text-[var(--text)]">Analyst / Member:</strong> Can create proposals, add post links, run analyses, and export reports.</li>
          <li><strong className="text-[var(--text)]">Viewer:</strong> Read-only access to campaign dashboards and executive reports.</li>
        </ul>
        <Callout tone="pos" title="Credit Efficiency">
          Credits are consumed only when Senti performs fresh external data fetches or AI/LLM analysis (such as requesting
          an uncached creator or refreshing live post metrics). Cached creator lookups cost <strong>0 credits</strong>.
        </Callout>
      </div>
    ),
  },
];

export default function DocsPageClient() {
  const [search, setSearch] = useState('');
  const [activeId, setActiveId] = useState<string>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});

  const filteredSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return DOC_SECTIONS;
    return DOC_SECTIONS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.keywords.some((k) => k.toLowerCase().includes(q))
    );
  }, [search]);

  const activeSection = useMemo(() => {
    return (
      filteredSections.find((s) => s.id === activeId) ||
      filteredSections[0] ||
      DOC_SECTIONS[0]
    );
  }, [filteredSections, activeId]);

  const activeIndex = DOC_SECTIONS.findIndex((s) => s.id === activeSection.id);
  const prevSection = activeIndex > 0 ? DOC_SECTIONS[activeIndex - 1] : null;
  const nextSection = activeIndex < DOC_SECTIONS.length - 1 ? DOC_SECTIONS[activeIndex + 1] : null;

  const toggleCategory = (cat: string) => {
    setCollapsedCategories((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  const selectSection = (id: string) => {
    setActiveId(id);
    setMobileNavOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col font-sans">
      <PublicHeader />

      <main className="flex-1 pt-20">
        {/* Top Hero / Search Band (GoDocs-inspired, Senti design tokens) */}
        <section className="border-b border-[var(--line)] bg-[var(--surface)]">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/20 bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent-text)]">
                  <FileText size={12} />
                  <span>Senti Knowledge Base</span>
                </div>
                <h1 className="text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
                  Documentation &amp; Metrics Reference
                </h1>
                <p className="text-sm leading-relaxed text-[var(--muted)] sm:text-base">
                  Analytical definitions, scoring formulas, and operational guides for evaluating creators and running
                  campaigns on Senti.
                </p>
              </div>

              <div className="w-full lg:max-w-sm">
                <label className="relative flex items-center">
                  <Search size={16} className="pointer-events-none absolute left-3.5 text-[var(--muted)]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search metrics, formulas, guides…"
                    aria-label="Search documentation"
                    className="h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] pl-10 pr-9 text-sm text-[var(--text)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--accent)]"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Clear search"
                      className="absolute right-3 text-[var(--muted)] hover:text-[var(--text)]"
                    >
                      <X size={14} />
                    </button>
                  )}
                </label>
              </div>
            </div>

            {/* Topic Quick Cards */}
            <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { id: 'overview', title: 'Getting Started', desc: 'Platform overview & 5-min quick start', icon: <BookOpen size={16} /> },
                { id: 'senti-score', title: 'Senti & Authenticity', desc: '0–100 tiers and bot/pod detection', icon: <BarChart3 size={16} /> },
                { id: 'sentiment-nlp', title: 'Sentiment & Efficiency', desc: 'Net Sentiment, ER, CPE & CPM math', icon: <Users size={16} /> },
                { id: 'campaign-lifecycle', title: 'Campaigns & Credits', desc: 'Proposals, polling, PDFs & wallets', icon: <Layers size={16} /> },
              ].map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => selectSection(card.id)}
                  className={cx(
                    'flex items-start gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer',
                    activeSection.id === card.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]/35'
                      : 'border-[var(--line)] bg-[var(--bg)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-hover)]'
                  )}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                    {card.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-[var(--text)]">{card.title}</span>
                    <span className="mt-0.5 block text-xs text-[var(--muted)]">{card.desc}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Two-Column Documentation Body (Dyno-inspired) */}
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
          {/* Mobile Section Picker */}
          <div className="mb-6 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-expanded={mobileNavOpen}
              className="flex w-full items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm font-medium text-[var(--text)]"
            >
              <span className="flex items-center gap-2 truncate">
                <Menu size={16} className="shrink-0 text-[var(--muted)]" />
                <span className="truncate">{activeSection.category} / {activeSection.title}</span>
              </span>
              <ChevronDown size={16} className={cx('shrink-0 text-[var(--muted)] transition-transform', mobileNavOpen && 'rotate-180')} />
            </button>
          </div>

          <div className="flex flex-col gap-8 lg:flex-row">
            {/* Sidebar Navigation */}
            <aside
              className={cx(
                'lg:w-64 lg:shrink-0',
                mobileNavOpen ? 'block' : 'hidden lg:block'
              )}
            >
              <nav
                aria-label="Documentation navigation"
                className="sticky top-24 space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4"
              >
                {CATEGORIES.map((category) => {
                  const items = filteredSections.filter((s) => s.category === category);
                  if (items.length === 0) return null;
                  const isCollapsed = collapsedCategories[category];
                  return (
                    <div key={category} className="space-y-1">
                      <button
                        type="button"
                        onClick={() => toggleCategory(category)}
                        aria-expanded={!isCollapsed}
                        className="flex w-full items-center justify-between px-2 py-1.5 text-left text-xs font-bold uppercase tracking-wider text-[var(--text)]"
                      >
                        <span>{category}</span>
                        <ChevronDown
                          size={14}
                          className={cx('text-[var(--muted)] transition-transform', isCollapsed && '-rotate-90')}
                        />
                      </button>
                      {!isCollapsed && (
                        <ul className="space-y-0.5 pl-1">
                          {items.map((item) => {
                            const isActive = item.id === activeSection.id;
                            return (
                              <li key={item.id}>
                                <button
                                  type="button"
                                  onClick={() => selectSection(item.id)}
                                  className={cx(
                                    'flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer',
                                    isActive
                                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                                      : 'text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                                  )}
                                >
                                  <span className="shrink-0">{item.icon}</span>
                                  <span className="truncate">{item.title}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </nav>
            </aside>

            {/* Main Article Content */}
            <article className="min-w-0 flex-1 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-8">
              {filteredSections.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <p className="text-base font-medium text-[var(--text)]">No documentation matches &ldquo;{search}&rdquo;</p>
                  <p className="text-sm text-[var(--muted)]">Try searching for Senti Score, Authenticity, CPM, CPE, or Credits.</p>
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--on-accent)]"
                  >
                    Reset search
                  </button>
                </div>
              ) : (
                <>
                  {/* Breadcrumb */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--muted)]">
                    <span>Docs</span>
                    <ChevronRight size={12} />
                    <span>{activeSection.category}</span>
                    <ChevronRight size={12} />
                    <span className="font-medium text-[var(--accent-text)]">{activeSection.title}</span>
                  </div>

                  {/* Article Header */}
                  <header className="mt-4 border-b border-[var(--line)] pb-6">
                    <h2 className="text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
                      {activeSection.title}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
                      {activeSection.summary}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                      <Pill tone="accent">{activeSection.readTime}</Pill>
                      <span className="text-xs text-[var(--muted)]">Senti Intelligence Specification</span>
                    </div>
                  </header>

                  {/* Body */}
                  <div className="py-6">{activeSection.content}</div>

                  {/* Prev / Next Footer */}
                  <footer className="mt-4 flex flex-col gap-3 border-t border-[var(--line)] pt-6 sm:flex-row sm:items-center sm:justify-between">
                    {prevSection ? (
                      <button
                        type="button"
                        onClick={() => selectSection(prevSection.id)}
                        className="flex items-center gap-2 rounded-xl border border-[var(--line)] px-4 py-2.5 text-left text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] cursor-pointer"
                      >
                        <ArrowLeft size={14} className="shrink-0 text-[var(--muted)]" />
                        <span className="min-w-0 truncate">{prevSection.title}</span>
                      </button>
                    ) : (
                      <div />
                    )}

                    {nextSection ? (
                      <button
                        type="button"
                        onClick={() => selectSection(nextSection.id)}
                        className="flex items-center justify-end gap-2 rounded-xl border border-[var(--line)] px-4 py-2.5 text-right text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] cursor-pointer"
                      >
                        <span className="min-w-0 truncate">{nextSection.title}</span>
                        <ArrowRight size={14} className="shrink-0 text-[var(--muted)]" />
                      </button>
                    ) : (
                      <Link
                        href="/register"
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-hover)]"
                      >
                        Start Free on Senti <ArrowRight size={14} />
                      </Link>
                    )}
                  </footer>
                </>
              )}
            </article>
          </div>
        </div>
      </main>

      <LandingFooter />
    </div>
  );
}
