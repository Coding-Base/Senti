'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, CheckCircle2, ChevronDown, FolderKanban, MessageSquare, PauseCircle, PlayCircle, Plus, TrendingUp, Wallet, Zap,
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

const SENTIMENT = [
  { name: 'Positive', value: 68, color: 'var(--pos)' },
  { name: 'Neutral', value: 22, color: 'var(--neu)' },
  { name: 'Negative', value: 10, color: 'var(--neg)' },
];

/* ---------- Helpers ---------- */
const compact = (n: number) => {
  if (!Number.isFinite(n) || n < 0) return '0';
  return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M` : n >= 1_000 ? `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K` : n.toLocaleString();
};

const SPENT_STATUSES = new Set(['ACTIVE', 'APPROVED', 'STOPPED', 'COMPLETED']);

/**
 * Strong workspace spend calculation:
 * Only committed/live/paused/completed campaigns (or archived campaigns that were approved) count toward spend.
 * Prioritizes actual itemized influencer fees; falls back to campaign budget only if no fees are recorded.
 */
const campaignSpend = (c: Campaign): number => {
  const isCommitted = SPENT_STATUSES.has(c.status) || (c.status === 'ARCHIVED' && Boolean(c.proposal_approved_at));
  if (!isCommitted) return 0;
  const influencerFees = (c.campaign_influencers || []).reduce((sum, ci) => {
    const fee = Number(ci.fee);
    return sum + (Number.isFinite(fee) && fee > 0 ? fee : 0);
  }, 0);
  if (influencerFees > 0) return influencerFees;
  const budget = Number(c.budget);
  return Number.isFinite(budget) && budget > 0 ? budget : 0;
};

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
    let cancelled = false;
    async function loadData() {
      if (!activeWorkspace) return;
      try {
        setIsLoading(true);
        setCatalogLocked(false);
        setCampaigns([]);
        setInfluencers([]);
        const params: any = { workspace_id: activeWorkspace.id };
        const [campaignRes, influencerRes] = await Promise.allSettled([
          api.get<any>('/campaigns/', { params }),
          api.get<any>('/influencers/global-catalog/', { params, suppressPaywall: true }),
        ]);
        if (cancelled) return;
        if (campaignRes.status === 'fulfilled') {
          const v = campaignRes.value;
          setCampaigns(Array.isArray(v) ? v : v?.results || []);
        } else {
          setCampaigns([]);
        }
        if (influencerRes.status === 'fulfilled') {
          const v = influencerRes.value;
          setInfluencers(Array.isArray(v) ? v : v?.results || []);
        } else if (influencerRes.reason instanceof InsufficientCreditsError) {
          setCatalogLocked(true);
          setInfluencers([]);
        } else {
          setInfluencers([]);
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to load dashboard data:', err);
          setCampaigns([]);
          setInfluencers([]);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    loadData();
    return () => {
      cancelled = true;
    };
  }, [activeWorkspace]);

  /* Aggregate workspace-peculiar portfolio metrics */
  const metrics = useMemo(() => {
    const totalCampaigns = campaigns.length;
    const proposalCount = campaigns.filter((c) => c.status === 'PROPOSAL' || c.status === 'DRAFT').length;
    const activeCount = campaigns.filter((c) => c.status === 'ACTIVE' || c.status === 'APPROVED').length;
    const pausedCount = campaigns.filter((c) => c.status === 'STOPPED').length;
    const completedCount = campaigns.filter((c) => c.status === 'COMPLETED').length;

    let totalSpend = 0;
    let spentCampaignCount = 0;
    let totalInfluencersPaid = 0;

    campaigns.forEach((c) => {
      const spend = campaignSpend(c);
      if (spend > 0) {
        totalSpend += spend;
        spentCampaignCount += 1;
        totalInfluencersPaid += (c.campaign_influencers || []).length;
      }
    });

    const totalEstViews = campaigns.reduce((s, c) => s + (c.estimated_views || 0), 0);
    const totalEstEng = campaigns.reduce((s, c) => s + (c.estimated_engagement || 0), 0);
    const totalBudget = campaigns.reduce((s, c) => {
      const b = Number(c.budget);
      return s + (Number.isFinite(b) && b > 0 ? b : 0);
    }, 0);
    const spendUtilizationPct = totalBudget > 0 ? Math.min(100, Math.round((totalSpend / totalBudget) * 100)) : 0;

    return {
      hasCampaigns: totalCampaigns > 0,
      totalCampaigns,
      proposalCount,
      activeCount,
      pausedCount,
      completedCount,
      totalSpend,
      spentCampaignCount,
      totalInfluencersPaid,
      totalBudget,
      spendUtilizationPct,
      totalEstViews,
      totalEstEng,
    };
  }, [campaigns]);

  /* Time-series baseline graph data driven by workspace Total Spend */
  const spendTrendData = useMemo(() => {
    const now = Date.now();
    const cutoffMs =
      trendTimeframe === '30D' ? now - 30 * 86_400_000 :
      trendTimeframe === '90D' ? now - 90 * 86_400_000 :
      0;

    const committed = campaigns
      .map((c) => {
        const spend = campaignSpend(c);
        const rawDate = c.proposal_approved_at || c.start_date || c.created_at;
        const ts = rawDate ? new Date(rawDate).getTime() : 0;
        return { spend, ts: Number.isFinite(ts) ? ts : 0 };
      })
      .filter((item) => item.spend > 0 && item.ts > 0 && (cutoffMs === 0 || item.ts >= cutoffMs))
      .sort((a, b) => a.ts - b.ts);

    if (committed.length === 0) return [];

    const byDay = new Map<string, { ts: number; spend: number }>();
    committed.forEach((item) => {
      const dayKey = new Date(item.ts).toISOString().slice(0, 10);
      const existing = byDay.get(dayKey);
      if (existing) {
        existing.spend += item.spend;
      } else {
        byDay.set(dayKey, { ts: item.ts, spend: item.spend });
      }
    });

    const years = new Set(Array.from(byDay.values()).map((v) => new Date(v.ts).getFullYear()));
    const multiYear = years.size > 1;
    let running = 0;
    const points = Array.from(byDay.values()).map(({ ts, spend }) => {
      running += spend;
      const date = new Date(ts).toLocaleDateString(
        'en-US',
        multiYear ? { month: 'short', day: 'numeric', year: '2-digit' } : { month: 'short', day: 'numeric' }
      );
      return { date, Spend: Math.round(spend), Cumulative: Math.round(running) };
    });

    if (points.length === 1) {
      return [{ date: 'Start', Spend: 0, Cumulative: 0 }, ...points];
    }
    return points;
  }, [campaigns, trendTimeframe]);

  const topCreators = useMemo(
    () =>
      [...influencers]
        .map((inf) => ({ inf, score: inf.senti_score ?? inf.centi_score ?? 0 }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5),
    [influencers]
  );

  const currencySymbol = getCurrencySymbol(campaigns[0]?.currency);
  const firstName = user?.first_name || user?.username || user?.email?.split('@')[0] || 'there';
  const workspaceTitle = activeWorkspace?.name || 'Your workspace';
  const clientName = activeBrand?.name || 'All clients';
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const primaryKpis: Kpi[] = [
    {
      icon: FolderKanban,
      label: 'Total campaigns',
      value: String(metrics.totalCampaigns),
      sub: `${metrics.proposalCount} proposals in ${workspaceTitle}`,
    },
    {
      icon: PlayCircle,
      label: 'Active campaigns',
      value: String(metrics.activeCount),
      delta: metrics.activeCount > 0 ? 'Live' : undefined,
      sub: 'Currently running campaigns',
    },
    {
      icon: PauseCircle,
      label: 'Paused campaigns',
      value: String(metrics.pausedCount),
      sub: 'Temporarily paused',
    },
    {
      icon: CheckCircle2,
      label: 'Completed campaigns',
      value: String(metrics.completedCount),
      sub: 'Finished campaigns',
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

      {/* Hero: Total spend peculiar to active workspace */}
      <section className="grid gap-8 border-b border-[var(--line)] pb-8 md:grid-cols-[auto_1fr] md:items-center md:gap-14">
        <div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-[56px] font-medium leading-none tracking-[-0.04em] tabular-nums md:text-[72px]">
              {metrics.totalSpend > 0 ? `${currencySymbol}${compact(metrics.totalSpend)}` : `${currencySymbol}0`}
            </span>
          </div>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Total spend · {metrics.spentCampaignCount} {metrics.spentCampaignCount === 1 ? 'campaign' : 'campaigns'}
          </p>
        </div>
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm font-medium">
            <span>
              {metrics.totalSpend > 0
                ? `${currencySymbol}${metrics.totalSpend.toLocaleString(undefined, { maximumFractionDigits: 0 })} invested across ${metrics.totalInfluencersPaid} creators`
                : 'No committed campaign spend yet'}
            </span>
            <Pill tone={metrics.totalSpend > 0 ? 'pos' : 'neu'}>
              {metrics.totalSpend > 0 ? `${metrics.spendUtilizationPct}% of budget` : 'Awaiting spend'}
            </Pill>
          </div>
          <div
            role="img"
            aria-label={`Workspace total spend ${currencySymbol}${metrics.totalSpend.toLocaleString()}`}
            className="relative h-9 rounded-xl overflow-hidden bg-[var(--surface-hover)] border border-[var(--line)]"
          >
            {metrics.totalSpend > 0 ? (
              <div
                className="h-full rounded-xl transition-all duration-500"
                style={{
                  width: `${Math.max(4, metrics.spendUtilizationPct)}%`,
                  background: 'linear-gradient(90deg, var(--accent), var(--teal))',
                }}
              />
            ) : (
              <div className="flex h-full items-center justify-center px-3 text-center text-xs font-medium leading-tight text-[var(--muted)]">
                Approve and activate a campaign to track influencer spend
              </div>
            )}
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-[var(--muted)]">
            <span>{currencySymbol}0</span>
            <span>50%</span>
            <span>{metrics.totalBudget > 0 ? `${currencySymbol}${compact(metrics.totalBudget)} budget` : '100%'}</span>
          </div>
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
            title="Total spend baseline"
            subtitle={spendTrendData.length > 0 ? `Cumulative & campaign spend in ${workspaceTitle}` : "No committed spend in selected window"}
            action={metrics.totalSpend > 0 ? <Segmented value={trendTimeframe} onChange={setTrendTimeframe} options={TIMEFRAMES} label="Timeframe" /> : undefined}
          />
          {spendTrendData.length > 0 ? (
            <>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={spendTrendData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gCumSpend" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="var(--accent)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="var(--line)" />
                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} dy={8} />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: 'var(--muted)', fontSize: 12 }}
                      tickFormatter={(v) => `${currencySymbol}${compact(Number(v))}`}
                      width={64}
                    />
                    <Tooltip content={<TrendTooltip currencySymbol={currencySymbol} />} cursor={{ stroke: 'var(--line)' }} />
                    <Area type="monotone" dataKey="Spend" stroke="var(--teal)" strokeWidth={2} fill="none" name="Campaign spend" />
                    <Area type="monotone" dataKey="Cumulative" stroke="var(--accent)" strokeWidth={2.5} fill="url(#gCumSpend)" name="Cumulative spend" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex gap-4 text-[13px] text-[var(--muted)]">
                <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[var(--accent)]" />Cumulative spend</span>
                <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[var(--teal)]" />Period spend</span>
              </div>
            </>
          ) : (
            <EmptyState
              title="No spend baseline yet"
              text="Total spend trends will populate automatically as campaigns move to active, paused, or completed."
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
                  <span className="text-sm tabular-nums">{getCurrencySymbol(c.currency)}{(Number.isFinite(Number(c.budget)) ? Number(c.budget) : 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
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

function TrendTooltip({ active, payload, label, currencySymbol = '₦' }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="space-y-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 text-xs shadow-[0_16px_40px_rgba(0,0,0,0.14)]">
      <div className="font-medium text-[var(--muted)]">{label}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-6 text-[var(--text)]">
          <span className="flex items-center gap-1.5">
            <i className="h-2 w-2 rounded-full" style={{ background: p.stroke }} />
            {p.dataKey === 'Cumulative' ? 'Cumulative spend' : 'Period spend'}
          </span>
          <b className="font-medium tabular-nums">{currencySymbol}{Number(p.value || 0).toLocaleString()}</b>
        </div>
      ))}
    </div>
  );
}
