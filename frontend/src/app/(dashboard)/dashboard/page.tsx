'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, ChevronDown, Eye, FolderKanban, MessageSquare, Plus, TrendingUp, Users, Wallet, Zap,
  type LucideIcon,
} from 'lucide-react';
import { AreaChart, Area, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { api, BASE_URL, InsufficientCreditsError } from '@/lib/api';
import { Campaign, Influencer, GlobalInfluencerSearchResult } from '@/lib/types';
import { getCurrencySymbol } from '@/lib/currency';
import { EmptyState, Panel, PanelHeader, Pill, ScoreRing, Segmented, StatusPill, buttonClass, cx, scoreTier } from '@/components/ui/kit';
import { usePaywallStore } from '@/stores/paywallStore';

/* ---------- Static / placeholder data (replace with API data when available) ---------- */
type Timeframe = '30D' | '90D' | 'ALL';
const TIMEFRAMES: { value: Timeframe; label: string }[] = [
  { value: '30D', label: '30D' },
  { value: '90D', label: '90D' },
  { value: 'ALL', label: 'All' },
];

// TODO: trend data is still mock data and does not react to the timeframe yet.
const TREND_DATA = [
  { date: 'Sep 1', Engagement: 35, Resonance: 28 },
  { date: 'Sep 7', Engagement: 42, Resonance: 34 },
  { date: 'Sep 14', Engagement: 45, Resonance: 42 },
  { date: 'Sep 21', Engagement: 58, Resonance: 48 },
  { date: 'Sep 28', Engagement: 68, Resonance: 54 },
  { date: 'Sep 30', Engagement: 74, Resonance: 60 },
];

const SENTIMENT = [
  { name: 'Positive', value: 68, color: 'var(--pos)' },
  { name: 'Neutral', value: 22, color: 'var(--neu)' },
  { name: 'Negative', value: 10, color: 'var(--neg)' },
];

/* ---------- Helpers ---------- */
const compact = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `${(n / 1_000).toFixed(1)}K` : n.toLocaleString();

const reachOf = (inf: GlobalInfluencerSearchResult | Influencer) =>
  inf.platform_metrics?.reduce((sum, m) => sum + (m.followers || 0), 0) || (inf as any).total_followers || 0;

const handleOf = (inf: GlobalInfluencerSearchResult | Influencer) =>
  inf.ig_handle ? `@${inf.ig_handle}` : inf.tiktok_handle ? `@${inf.tiktok_handle}` : `@${inf.x_handle || 'creator'}`;

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

/* ---------- Page ---------- */
export default function DashboardHome() {
  const { activeWorkspace, user } = useAuthStore();
  const { activeBrand } = useWorkspaceStore();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [influencers, setInfluencers] = useState<GlobalInfluencerSearchResult[]>([]);
  const [catalogLocked, setCatalogLocked] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [trendTimeframe, setTrendTimeframe] = useState<Timeframe>('30D');
  const [showExtendedMetrics, setShowExtendedMetrics] = useState(false);

  useEffect(() => {
    async function loadData() {
      if (!activeWorkspace) return;
      try {
        setIsLoading(true);
        setCatalogLocked(false);
        const params: any = { workspace_id: activeWorkspace.id };
        const [campaignRes, influencerRes] = await Promise.allSettled([
          api.get<any>('/campaigns/', { params }),
          api.get<any>('/influencers/global-catalog/', { params, suppressPaywall: true }),
        ]);
        if (campaignRes.status === 'fulfilled') {
          const v = campaignRes.value;
          setCampaigns(Array.isArray(v) ? v : v?.results || []);
        }
        if (influencerRes.status === 'fulfilled') {
          const v = influencerRes.value;
          setInfluencers(Array.isArray(v) ? v : v?.results || []);
        } else if (influencerRes.reason instanceof InsufficientCreditsError) {
          setCatalogLocked(true);
          setInfluencers([]);
        }
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [activeWorkspace]);

  /* Aggregate portfolio metrics */
  const metrics = useMemo(() => {
    const proposalCount = campaigns.filter((c) => c.status === 'PROPOSAL' || c.status === 'DRAFT').length;
    const activeCount = campaigns.filter((c) => c.status === 'ACTIVE' || c.status === 'APPROVED').length;

    let totalRosterReach = 0, totalSentiScore = 0, validSentiCount = 0, totalRE = 0, validRECount = 0;
    influencers.forEach((inf) => {
      totalRosterReach += reachOf(inf);
      const score = inf.senti_score ?? inf.centi_score ?? 0;
      if (score > 0) { totalSentiScore += score; validSentiCount += 1; }
      const re = inf.platform_metrics?.[0]?.resonance_efficiency || 0;
      if (re > 0) { totalRE += Number(re); validRECount += 1; }
    });

    const totalEstReach = campaigns.reduce((s, c) => s + (c.estimated_reach || 0), 0);
    const totalEstViews = campaigns.reduce((s, c) => s + (c.estimated_views || 0), 0);
    const totalEstEng = campaigns.reduce((s, c) => s + (c.estimated_engagement || 0), 0);
    const totalBudget = campaigns.reduce((s, c) => s + (Number(c.budget) || 0), 0);

    const hasCampaigns = campaigns.length > 0;
    const hasInfluencers = influencers.length > 0;

    return {
      hasCampaigns,
      hasInfluencers,
      proposalCount,
      activeCount,
      totalCreators: influencers.length,
      totalRosterReach,
      avgSentiScore: validSentiCount > 0 ? Math.round(totalSentiScore / validSentiCount) : 0,
      avgRE: validRECount > 0 ? (totalRE / validRECount).toFixed(1) : '0.0',
      totalBudget,
      totalEstReach,
      totalEstViews,
      totalEstEng,
      portfolioCR: totalEstViews > 0 ? ((totalEstEng / totalEstViews) * 100).toFixed(1) : '0.0',
      portfolioAAR: totalEstReach > 0 ? ((totalEstViews / totalEstReach) * 100).toFixed(1) : '0.0',
    };
  }, [campaigns, influencers]);

  const topCreators = useMemo(
    () =>
      [...influencers]
        .map((inf) => ({ inf, score: inf.senti_score ?? inf.centi_score ?? 0 }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5),
    [influencers]
  );

  const tier = scoreTier(metrics.avgSentiScore);
  const currencySymbol = getCurrencySymbol(campaigns[0]?.currency);
  const firstName = user?.first_name || user?.username || user?.email?.split('@')[0] || 'there';
  const workspaceTitle = activeWorkspace?.name || 'Your workspace';
  const clientName = activeBrand?.name || 'All clients';
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const primaryKpis: Kpi[] = [
    {
      icon: Users,
      label: 'Global creators',
      value: catalogLocked ? 'Locked' : String(metrics.totalCreators),
      delta: !catalogLocked && metrics.totalCreators > 0 ? 'Global' : undefined,
      sub: catalogLocked
        ? 'Verify email or add credits to unlock'
        : (metrics.totalCreators > 0 ? `${compact(metrics.totalRosterReach)} combined reach` : 'No creators indexed yet'),
    },
    {
      icon: FolderKanban,
      label: 'Active campaigns',
      value: String(metrics.activeCount),
      delta: metrics.activeCount > 0 ? '100%' : undefined,
      sub: `${metrics.activeCount} live, ${metrics.proposalCount} proposals`,
    },
    {
      icon: TrendingUp,
      label: 'Resonance efficiency',
      value: metrics.hasCampaigns || Number(metrics.avgRE) > 0 ? `${metrics.avgRE}%` : '—',
      sub: metrics.hasCampaigns ? `CR ${metrics.portfolioCR}% and AAR ${metrics.portfolioAAR}%` : 'Awaiting live campaigns',
    },
    {
      icon: Eye,
      label: 'Projected views',
      value: metrics.hasCampaigns ? compact(metrics.totalEstViews) : '0',
      sub: metrics.hasCampaigns ? 'Video impressions across campaigns' : 'No campaign projections',
    },
  ];

  const extendedKpis: Kpi[] = [
    {
      icon: MessageSquare,
      label: 'Total engagement',
      value: metrics.hasCampaigns ? compact(metrics.totalEstEng) : '0',
      sub: metrics.hasCampaigns ? 'Likes, comments, shares, saves' : 'No engagement data yet',
    },
    {
      icon: Wallet,
      label: 'Campaign budget',
      value: `${currencySymbol}${metrics.totalBudget.toLocaleString()}`,
      sub: metrics.hasCampaigns ? 'Proposed and committed spend' : 'No budget allocated',
    },
    {
      icon: Zap,
      label: 'Portfolio health',
      value: metrics.hasCampaigns ? 'Balanced' : '—',
      delta: metrics.hasCampaigns ? '12.5%' : undefined,
      sub: metrics.hasCampaigns ? 'Algorithmic integrity index' : 'Awaiting campaigns',
    },
  ];

  return (
    <div aria-busy={isLoading} className={cx('mx-auto max-w-[1240px] space-y-8 pb-16 transition-opacity', isLoading && 'opacity-70')}>
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium leading-[34px] tracking-[-0.02em]">{greeting()}, {firstName}</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">{workspaceTitle} · {clientName} · {today}</p>
        </div>
        <div className="flex gap-2.5">
          <Link href="/influencers" className={buttonClass()}>Explore roster</Link>
          <Link href="/campaigns/new" className={buttonClass({ variant: 'primary' })}>
            <Plus size={16} strokeWidth={2} /> New proposal
          </Link>
        </div>
      </header>

      {/* Hero: average Senti score */}
      <section className="grid gap-8 border-b border-[var(--line)] pb-8 md:grid-cols-[auto_1fr] md:items-center md:gap-14">
        <div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-[64px] font-medium leading-none tracking-[-0.04em] tabular-nums md:text-[80px]">
              {metrics.avgSentiScore > 0 ? metrics.avgSentiScore : '—'}
            </span>
            {metrics.avgSentiScore > 0 && <span className="text-xl text-[var(--muted)]">/100</span>}
          </div>
          <p className="mt-2 text-sm text-[var(--muted)]">Average Senti score</p>
        </div>
        <div>
          <div className="mb-3 flex items-center justify-between text-sm font-medium">
            <span>{metrics.avgSentiScore > 0 ? `${tier.label} baseline` : 'No audited baseline'}</span>
            <Pill tone={metrics.avgSentiScore > 0 ? 'neu' : 'neu'}>
              {metrics.avgSentiScore > 0 ? 'Audited' : 'Awaiting data'}
            </Pill>
          </div>
          <div
            role="img"
            aria-label={`Average Senti score ${metrics.avgSentiScore} out of 100`}
            className="relative h-9 rounded-xl overflow-hidden"
            style={{ background: 'linear-gradient(90deg,#F26B5B,#F7C45A 50%,#8FD16A)' }}
          >
            {metrics.avgSentiScore > 0 ? (
              <span
                className="absolute -bottom-1.5 -top-1.5 w-[3px] rounded bg-[var(--text)]"
                style={{ left: `${Math.min(Math.max(metrics.avgSentiScore, 0), 100)}%` }}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs font-semibold text-slate-900/80 bg-black/10">
                Add creators to calculate baseline Senti score
              </div>
            )}
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-[var(--muted)]"><span>0</span><span>50</span><span>100</span></div>
        </div>
      </section>

      {/* KPIs (4 main, 3 behind "Show more") */}
      <section>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {primaryKpis.map((k) => <KpiCard key={k.label} {...k} />)}
        </div>
        {showExtendedMetrics && (
          <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            {extendedKpis.map((k) => <KpiCard key={k.label} {...k} />)}
          </div>
        )}
        <button
          type="button"
          aria-expanded={showExtendedMetrics}
          onClick={() => setShowExtendedMetrics((v) => !v)}
          className={cx(buttonClass({ size: 'sm' }), 'mt-3.5')}
        >
          {showExtendedMetrics ? 'Show fewer metrics' : `Show ${extendedKpis.length} more metrics`}
          <ChevronDown size={14} className={cx('transition-transform', showExtendedMetrics && 'rotate-180')} />
        </button>
      </section>

      {/* Trend chart + net sentiment */}
      <div className="grid gap-3.5 lg:grid-cols-[1.7fr_1fr]">
        <Panel>
          <PanelHeader
            title="Engagement and resonance"
            subtitle={metrics.hasCampaigns ? "Aggregated across all live campaigns" : "No live campaign activity"}
            action={metrics.hasCampaigns ? <Segmented value={trendTimeframe} onChange={setTrendTimeframe} options={TIMEFRAMES} label="Timeframe" /> : undefined}
          />
          {metrics.hasCampaigns ? (
            <>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={TREND_DATA} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gEng" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="var(--accent)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="var(--line)" />
                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} dy={8} />
                    <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} dx={-4} />
                    <Tooltip content={<TrendTooltip />} cursor={{ stroke: 'var(--line)' }} />
                    <Area type="monotone" dataKey="Resonance" stroke="var(--teal)" strokeWidth={2.5} fill="none" name="Resonance score" />
                    <Area type="monotone" dataKey="Engagement" stroke="var(--accent)" strokeWidth={2.5} fill="url(#gEng)" name="Engagement rate" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex gap-4 text-[13px] text-[var(--muted)]">
                <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[var(--accent)]" />Engagement rate</span>
                <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[var(--teal)]" />Resonance score</span>
              </div>
            </>
          ) : (
            <EmptyState
              title="No trend data yet"
              text="Engagement and resonance trends will populate automatically as active campaigns run."
              action={
                <Link href="/campaigns/new" className={buttonClass({ variant: 'primary', size: 'sm' })}>
                  <Plus size={14} /> Create campaign proposal
                </Link>
              }
            />
          )}
        </Panel>

        <Panel>
          <PanelHeader
            title="Net sentiment"
            action={<Pill tone={metrics.hasCampaigns ? "pos" : "neu"}>{metrics.hasCampaigns ? "NLP live" : "Offline"}</Pill>}
          />
          {metrics.hasCampaigns ? (
            <>
              <div className="relative mx-auto h-[150px] max-w-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={SENTIMENT} dataKey="value" startAngle={180} endAngle={0} cx="50%" cy="100%" innerRadius="72%" outerRadius="100%" paddingAngle={3} stroke="none">
                      {SENTIMENT.map((s) => <Cell key={s.name} fill={s.color} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 text-center">
                  <div className="text-[32px] font-medium leading-none tracking-tight">68%</div>
                  <div className="text-xs text-[var(--muted)]">Positive</div>
                </div>
              </div>
              <ul className="mt-5">
                {SENTIMENT.map((s) => (
                  <li key={s.name} className="flex items-center gap-2.5 border-t border-[var(--line)] py-2.5 text-sm">
                    <i className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                    <span className="flex-1">{s.name}</span>
                    <b className="font-medium tabular-nums">{s.value}%</b>
                  </li>
                ))}
              </ul>
              <p className="mt-1 flex items-center gap-1.5 border-t border-[var(--line)] pt-3 text-[13px] text-[var(--muted)]">
                <TrendingUp size={14} className="text-[var(--pos)]" /> Up 6.4% vs previous 7 days
              </p>
            </>
          ) : (
            <EmptyState
              title="No sentiment data"
              text="Audience sentiment breakdown will appear here once campaign posts are monitored."
            />
          )}
        </Panel>
      </div>

      {/* Campaigns + top creators */}
      <div className="grid gap-3.5 lg:grid-cols-[1.7fr_1fr]">
        <Panel>
          <PanelHeader title="Active campaigns" action={<Link href="/campaigns" className={buttonClass({ size: 'sm' })}>View all <ArrowRight size={14} /></Link>} />
          {campaigns.length === 0 ? (
            <EmptyState
              title="No campaigns yet"
              text="Build a proposal to forecast results before you spend."
              action={<Link href="/campaigns/new" className={buttonClass({ variant: 'primary', size: 'sm' })}>Build proposal</Link>}
            />
          ) : (
            <div>
              <div className="grid grid-cols-[minmax(0,2fr)_1fr_auto] gap-3 pb-2 text-[13px] text-[var(--muted)] sm:grid-cols-[minmax(0,2fr)_1fr_1fr_auto]">
                <span>Campaign</span><span className="hidden sm:block">Creators</span><span>Budget</span><span>Status</span>
              </div>
              {campaigns.slice(0, 4).map((c) => (
                <Link
                  key={c.id}
                  href={`/campaigns/${c.id}`}
                  className="grid grid-cols-[minmax(0,2fr)_1fr_auto] items-center gap-3 border-t border-[var(--line)] py-3 transition-colors hover:bg-[var(--surface-hover)] sm:grid-cols-[minmax(0,2fr)_1fr_1fr_auto]"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{c.name}</div>
                    <div className="truncate text-xs text-[var(--muted)]">{c.brand_name || 'Internal workspace'}</div>
                  </div>
                  <span className="hidden text-sm sm:block">{c.campaign_influencers?.length || 0}</span>
                  <span className="text-sm tabular-nums">{getCurrencySymbol(c.currency)}{Number(c.budget).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                  <StatusPill status={c.status as string} />
                </Link>
              ))}
            </div>
          )}
        </Panel>

        <Panel>
          <PanelHeader title="Top creators" action={<Link href="/influencers" className={buttonClass({ size: 'sm' })}>View all <ArrowRight size={14} /></Link>} />
          {catalogLocked ? (
            <EmptyState
              title="Unlock global creator catalog"
              text="Verify your email for 50 free trial credits or purchase credits to browse verified creators and Senti scores."
              action={
                <button
                  type="button"
                  onClick={() => usePaywallStore.getState().openPaywall({
                    requiredCredits: 1,
                    availableCredits: 0,
                    action: 'access the global creator catalog',
                  })}
                  className={buttonClass({ variant: 'primary', size: 'sm' })}
                >
                  <Zap size={14} /> Unlock credits
                </button>
              }
            />
          ) : topCreators.length === 0 ? (
            <EmptyState
              title="No creators yet"
              text="Index your first creator to unlock sentiment benchmarking and resonance tracking."
              action={<Link href="/influencers" className={buttonClass({ variant: 'primary', size: 'sm' })}><Plus size={14} /> Add first creator</Link>}
            />
          ) : (
            <div>
              {topCreators.map(({ inf, score }) => {
                const t = scoreTier(score);
                const proxyUrl = `${BASE_URL}/influencers/global/${inf.id}/avatar/`;
                return (
                  <Link key={inf.id} href={`/influencers/${inf.id}?global=true`} className="flex items-center gap-3 border-t border-[var(--line)] py-3 first:border-t-0 first:pt-0 hover:opacity-90">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={inf.avatar_url && !inf.avatar_url.includes('/api/v1') ? inf.avatar_url : proxyUrl}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        if (target.src !== proxyUrl) {
                          target.src = proxyUrl;
                        } else {
                          target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(inf.display_name)}&background=18181b&color=fafafa&size=120`;
                        }
                      }}
                      alt={inf.display_name}
                      className="h-9 w-9 shrink-0 rounded-full border border-[var(--line)] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{inf.display_name}</div>
                      <div className="truncate text-xs text-[var(--muted)]">{handleOf(inf)} · {reachOf(inf) ? compact(reachOf(inf)) : '—'} reach</div>
                    </div>
                    <Pill tone={t.tone}>{t.label}</Pill>
                    <ScoreRing value={score} />
                  </Link>
                );
              })}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

/* ---------- Local components ---------- */
type Kpi = { icon: LucideIcon; label: string; value: string; delta?: string; sub: string };

function KpiCard({ icon: Icon, label, value, delta, sub }: Kpi) {
  return (
    <Panel>
      <div className="mb-3.5 flex items-center gap-2 text-sm text-[var(--muted)]">
        <Icon size={18} strokeWidth={1.6} />
        <span>{label}</span>
      </div>
      <div className="flex items-center gap-2.5 text-4xl font-medium leading-10 tracking-[-0.03em] tabular-nums">
        {value}
        {delta && <Pill tone="pos" outline>↑ {delta}</Pill>}
      </div>
      <p className="mt-1.5 text-[13px] text-[var(--muted)]">{sub}</p>
    </Panel>
  );
}

function TrendTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="space-y-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 text-xs shadow-[0_16px_40px_rgba(0,0,0,0.14)]">
      <div className="font-medium text-[var(--muted)]">{label}, 2026</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-6 text-[var(--text)]">
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: p.stroke }} />{p.dataKey === 'Engagement' ? 'Engagement' : 'Resonance'}</span>
          <b className="font-medium tabular-nums">{p.value}%</b>
        </div>
      ))}
    </div>
  );
}
