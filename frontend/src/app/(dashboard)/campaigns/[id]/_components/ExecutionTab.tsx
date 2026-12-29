'use client';

import React, { useMemo, useState } from 'react';
import { ExternalLink, Pencil, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Button } from '@/components/ui/Button';
import { EmptyState, PLATFORM_META, Panel, PanelHeader, PlatformDot, Pill, Select, buttonClass, cx } from '@/components/ui/kit';
import { InsightsPanel } from './InsightsPanel';
import { DEMO_CAMPAIGN_ID } from '@/lib/walkthrough/demoData';
import { useWalkthroughStore } from '@/stores/walkthroughStore';
import { CreatorFilter, DataTable, Metric, TD, TH, UnderlineTabs, fmt, platformLabel } from './shared';
import type { CampaignCtx } from './shared';

const SENTIMENT_COLORS = ['var(--pos)', 'var(--neu)', 'var(--neg)'];
const ENGAGEMENT_COLORS = ['var(--accent)', 'var(--teal)', 'var(--pos)', 'var(--neu)'];

const chartTooltipStyle = {
  contentStyle: { backgroundColor: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '12px', fontSize: '12px', color: 'var(--text)', boxShadow: 'var(--shadow-lg)' },
  itemStyle: { color: 'var(--text)' },
  labelStyle: { color: 'var(--muted)', fontWeight: 500 },
};

type View = 'posts' | 'targets' | 'sentiment' | 'creators' | 'platform' | 'comments';
const VIEWS: { value: View; label: string }[] = [
  { value: 'posts', label: 'Posts' },
  { value: 'targets', label: 'Targets vs actual' },
  { value: 'sentiment', label: 'Sentiment by creator' },
  { value: 'creators', label: 'Creator performance' },
  { value: 'platform', label: 'Platform performance' },
  { value: 'comments', label: 'Live comments' },
];

type PostSort = 'default' | 'engagement' | 'views' | 'engagement_rate';
type TrendGranularity = 'daily' | 'monthly';
type TrendMode =
  | 'views_engagement'
  | 'views_er'
  | 'engagement_er'
  | 'views'
  | 'engagement'
  | 'engagement_rate';

const compactNum = (n: number) =>
  !Number.isFinite(n) || n < 0
    ? '0'
    : n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
    : n >= 1_000
    ? `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`
    : n.toLocaleString();
const isSafeHttpUrl = (url: unknown): url is string => typeof url === 'string' && /^https?:\/\//i.test(url);

const postEngagement = (p: any) =>
  Number(p?.likes || 0) +
  Number(p?.comments_count || 0) +
  Number(p?.shares || 0) +
  Number(p?.saves || 0) +
  Number(p?.retweets || 0);
const postEngagementRate = (p: any) => {
  const views = Number(p?.views || 0);
  return views > 0 ? (postEngagement(p) / views) * 100 : 0;
};

const platformMeta = (p?: string) => PLATFORM_META[(p === 'IG' || p === 'TT' ? p : 'X') as 'IG' | 'TT' | 'X'];
const dateOf = (p: any) => {
  const raw = p?.published_at || p?.created_at;
  if (!raw) return '—';
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
};

export function ExecutionTab({ c }: { c: CampaignCtx }) {
  const {
    campaign, activeWorkspace, currencySymbol, allocatedCreatorFees, isCampaignEditable, setIsAddCreatorOpen, setEditingCreator, setRemovingCreator,
    allPosts, totalPos, totalNeu, totalNeg, totalSentiment, sentimentPieData, hasSentiment, totalViews,
    engagementBarData, actualCR, benchmarkCR, crDiff, influencerList, followersPool, totalEngagement,
    actualObservedAAR, actualObservedCR, actualObservedRE, filteredTrackingPosts, postTrackingFilter, setPostTrackingFilter,
    filteredSentimentStats, sentimentLevelFilter, setSentimentLevelFilter, filteredCreatorPerformance, creatorPerformanceFilter,
    setCreatorPerformanceFilter, platformPerformanceStats, openAllCommentsModal, recentComments, setIsModalOpen, setSelectedPostIdForCompare, openSentimentModal,
    execLlmSummary, setExecLlmSummary, execLlmPublicOpinion, setExecLlmPublicOpinion, execLlmNextSteps, setExecLlmNextSteps,
    execLlmPositiveKeywords, setExecLlmPositiveKeywords, execLlmNegativeKeywords, setExecLlmNegativeKeywords,
    selectedExecLlmInfluencerId, setSelectedExecLlmInfluencerId, isGeneratingExecInsights, isSavingExecInsights,
    handleGenerateExecLLMInsights, handleSaveExecLLMInsights,
  } = c;
  const [view, setViewState] = useState<View>('posts');
  const isWalkthroughActive = useWalkthroughStore((s) => s.isActive);
  const demoExecutionView = useWalkthroughStore((s) => s.demoExecutionView);
  const setDemoExecutionView = useWalkthroughStore((s) => s.setDemoExecutionView);
  const setView = (next: View) => {
    setViewState(next);
    if (campaign?.id === DEMO_CAMPAIGN_ID && isWalkthroughActive) {
      setDemoExecutionView(next);
    }
  };
  React.useEffect(() => {
    if (campaign?.id === DEMO_CAMPAIGN_ID && isWalkthroughActive) {
      setViewState(demoExecutionView);
    }
  }, [campaign?.id, isWalkthroughActive, demoExecutionView]);
  const [postSortBy, setPostSortBy] = useState<PostSort>('default');
  const [trendGranularity, setTrendGranularity] = useState<TrendGranularity>('daily');
  const [trendMode, setTrendMode] = useState<TrendMode>('views_engagement');

  const sortedTrackingPosts = useMemo(() => {
    const list = [...filteredTrackingPosts];
    if (postSortBy === 'engagement') {
      list.sort((a, b) => (postEngagement(b) - postEngagement(a)) || (Number(b?.id || 0) - Number(a?.id || 0)));
    } else if (postSortBy === 'views') {
      list.sort((a, b) => (Number(b?.views || 0) - Number(a?.views || 0)) || (Number(b?.id || 0) - Number(a?.id || 0)));
    } else if (postSortBy === 'engagement_rate') {
      list.sort((a, b) => (postEngagementRate(b) - postEngagementRate(a)) || (Number(b?.id || 0) - Number(a?.id || 0)));
    }
    return list;
  }, [filteredTrackingPosts, postSortBy]);

  const topPlatform = useMemo(() => {
    const withPosts = (platformPerformanceStats || []).filter((p: any) => p.postsCount > 0);
    if (withPosts.length === 0) return null;
    return [...withPosts].sort((a: any, b: any) => b.engagement - a.engagement)[0];
  }, [platformPerformanceStats]);

  const performanceTrendData = useMemo(() => {
    const buckets = new Map<
      string,
      { key: string; label: string; views: number; engagement: number; posts: number }
    >();

    for (const p of allPosts) {
      const rawDate = p.published_at || p.created_at;
      const d = rawDate ? new Date(rawDate) : null;
      if (!d || Number.isNaN(d.getTime())) continue;

      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const key = trendGranularity === 'monthly' ? `${yyyy}-${mm}` : `${yyyy}-${mm}-${dd}`;
      const label =
        trendGranularity === 'monthly'
          ? d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
          : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' });

      const existing = buckets.get(key) || { key, label, views: 0, engagement: 0, posts: 0 };
      existing.views += Number(p?.views || 0);
      existing.engagement += postEngagement(p);
      existing.posts += 1;
      buckets.set(key, existing);
    }

    return Array.from(buckets.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .map((b) => ({
        ...b,
        engagement_rate: b.views > 0 ? Number(((b.engagement / b.views) * 100).toFixed(2)) : 0,
      }));
  }, [allPosts, trendGranularity]);

  const showViewsLine =
    trendMode === 'views_engagement' || trendMode === 'views_er' || trendMode === 'views';
  const showEngagementLine =
    trendMode === 'views_engagement' ||
    trendMode === 'engagement_er' ||
    trendMode === 'engagement';
  const showErLine =
    trendMode === 'views_er' || trendMode === 'engagement_er' || trendMode === 'engagement_rate';
  const needsRightAxis =
    trendMode === 'views_engagement' || trendMode === 'views_er' || trendMode === 'engagement_er';

  const liveEngagementRate = totalViews > 0 ? (totalEngagement / totalViews) * 100 : 0;
  const proposedEngagementRate =
    Number(campaign.estimated_views || 0) > 0
      ? (Number(campaign.estimated_engagement || 0) / Number(campaign.estimated_views)) * 100
      : 0;
  const displayReach = allPosts.length === 0 ? 0 : followersPool;

  const net = totalSentiment > 0 ? Math.round(((totalPos - totalNeg) / totalSentiment) * 100) : 0;
  const pct = (n: number) => (totalSentiment > 0 ? (n / totalSentiment) * 100 : 0);
  const count = (key: 'IG' | 'TT' | 'X') =>
    allPosts.filter((p: any) =>
      key === 'IG' ? p.platform === 'IG' || p.post_url?.includes('instagram')
        : key === 'TT' ? p.platform === 'TT' || p.post_url?.includes('tiktok')
        : p.platform === 'X' || p.post_url?.includes('twitter') || p.post_url?.includes('x.com')
    ).length;

  return (
    <div className="space-y-5">
      {/* Headline numbers */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <Metric
          label="Live posts"
          value={allPosts.length}
          sub={`Instagram ${count('IG')} · TikTok ${count('TT')} · X ${count('X')}`}
        />
        <Metric label="Total views" value={totalViews.toLocaleString()} sub="Cross-platform, auto-synced" />
        <Metric label="Total engagement" value={totalEngagement.toLocaleString()} sub="Likes, comments, shares, saves/reposts" />
        <Metric
          label="Total reach"
          value={displayReach.toLocaleString()}
          sub={allPosts.length === 0 ? 'Add post links to track reach' : 'Audience reach from live posts'}
        />
        <Metric label="Engagement rate" value={`${liveEngagementRate.toFixed(2)}%`} sub="Engagement / Views" />
        <Metric
          label="Net sentiment"
          value={<span className={cx(net > 0 ? 'text-[var(--pos)]' : net < 0 ? 'text-[var(--neg)]' : '')}>{net > 0 ? `+${net}` : net}%</span>}
          sub={
            <div className="space-y-2">
              <div className="flex h-1.5 overflow-hidden rounded-full bg-[var(--line)]">
                <i style={{ width: `${pct(totalPos)}%`, background: 'var(--pos)' }} />
                <i style={{ width: `${pct(totalNeu)}%`, background: 'var(--neu)' }} />
                <i style={{ width: `${pct(totalNeg)}%`, background: 'var(--neg)' }} />
              </div>
              <div>{totalPos.toLocaleString()} positive, {totalNeg.toLocaleString()} negative</div>
            </div>
          }
        />
      </section>

      {/* Charts */}
      <section className="grid gap-3.5 lg:grid-cols-2">
        <Panel className="min-w-0">
          <PanelHeader
            title="Comment sentiment"
            subtitle={hasSentiment ? 'Distribution across audited comments' : 'Add post links to start auditing comments'}
            action={
              <button
                type="button"
                onClick={() => openAllCommentsModal('POS')}
                aria-label="Open all campaign comments explorer"
                title="View all comments by sentiment"
                className="inline-flex min-h-[28px] cursor-pointer items-center rounded-full px-1 transition-all hover:opacity-85 hover:scale-[1.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <Pill tone={totalSentiment > 0 ? 'pos' : 'muted'}>
                  {totalSentiment.toLocaleString()} comments →
                </Pill>
              </button>
            }
          />
          {totalSentiment === 0 ? (
            <EmptyState title="No audited comments yet" text="Capture post URLs to activate live sentiment auditing." />
          ) : (
            <div className="flex flex-wrap items-center gap-6">
              <div className="relative h-[220px] w-[220px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={sentimentPieData} cx="50%" cy="50%" innerRadius={68} outerRadius={100} paddingAngle={3} dataKey="value" stroke="var(--surface)" strokeWidth={3}>
                      {sentimentPieData.map((_: any, i: number) => <Cell key={i} fill={SENTIMENT_COLORS[i % 3]} />)}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }: any) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0];
                        return (
                          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs shadow-[var(--shadow-lg)]">
                            <div className="font-medium">{d.name}</div>
                            <div className="text-[var(--muted)]">{Number(d.value).toLocaleString()} comments ({pct(Number(d.value)).toFixed(1)}%)</div>
                          </div>
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-medium tabular-nums">{totalSentiment.toLocaleString()}</span>
                  <span className="text-xs text-[var(--muted)]">Total comments</span>
                </div>
              </div>
              <ul className="min-w-[180px] flex-1">
                {sentimentPieData.map((e: any, i: number) => (
                  <li key={e.name} className="flex items-center gap-2.5 border-t border-[var(--line)] py-2.5 text-sm first:border-t-0">
                    <i className="h-2 w-2 rounded-full" style={{ background: SENTIMENT_COLORS[i] }} />
                    <span className="flex-1">{e.name.replace(' Lexicon', '')}</span>
                    <b className="font-medium tabular-nums">{e.value.toLocaleString()} <span className="text-[var(--muted)]">({pct(e.value).toFixed(1)}%)</span></b>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>

        <Panel>
          <PanelHeader
            title="Performance trend"
            subtitle="Track views, engagement, and engagement rate over time."
            action={
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  size="sm"
                  value={trendMode}
                  onChange={(v) => setTrendMode(v as TrendMode)}
                  options={[
                    { value: 'views_engagement', label: 'Views & Engagement' },
                    { value: 'views_er', label: 'Views & Eng. Rate' },
                    { value: 'engagement_er', label: 'Engagement & Eng. Rate' },
                    { value: 'views', label: 'Trend of Views' },
                    { value: 'engagement', label: 'Trend of Engagement' },
                    { value: 'engagement_rate', label: 'Trend of Eng. Rate' },
                  ]}
                />
                <Select
                  size="sm"
                  value={trendGranularity}
                  onChange={(v) => setTrendGranularity(v as TrendGranularity)}
                  options={[
                    { value: 'daily', label: 'Daily' },
                    { value: 'monthly', label: 'Monthly' },
                  ]}
                />
              </div>
            }
          />
          {performanceTrendData.length === 0 ? (
            <EmptyState title="No trend data yet" text="Add post links to track performance over time." />
          ) : (
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={performanceTrendData} margin={{ top: 10, right: needsRightAxis ? 12 : 16, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 4" stroke="var(--line)" vertical={false} />
                  <XAxis
                    dataKey="key"
                    tickFormatter={(val) => {
                      const pt = performanceTrendData.find((p) => p.key === val);
                      return pt ? pt.label : String(val);
                    }}
                    tick={{ fill: 'var(--muted)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="left"
                    tick={{ fill: 'var(--muted)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) =>
                      trendMode === 'engagement_rate' ? `${Number(v).toFixed(1)}%` : compactNum(Number(v))
                    }
                    width={52}
                  />
                  {needsRightAxis && (
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tick={{ fill: 'var(--muted)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) =>
                        showErLine ? `${Number(v).toFixed(1)}%` : compactNum(Number(v))
                      }
                      width={48}
                    />
                  )}
                  <Tooltip
                    {...chartTooltipStyle}
                    formatter={(value: any, name: any) => {
                      const label = String(name || '');
                      if (label.includes('Rate')) return [`${Number(value).toFixed(2)}%`, label];
                      return [Number(value || 0).toLocaleString(), label];
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                  {showViewsLine && (
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="views"
                      name="Views"
                      stroke="var(--accent)"
                      strokeWidth={2.5}
                      dot={{ r: 3.5 }}
                      activeDot={{ r: 5.5 }}
                    />
                  )}
                  {showEngagementLine && (
                    <Line
                      yAxisId={trendMode === 'views_engagement' ? 'right' : 'left'}
                      type="monotone"
                      dataKey="engagement"
                      name="Engagement"
                      stroke="var(--teal)"
                      strokeWidth={2.5}
                      dot={{ r: 3.5 }}
                      activeDot={{ r: 5.5 }}
                    />
                  )}
                  {showErLine && (
                    <Line
                      yAxisId={needsRightAxis ? 'right' : 'left'}
                      type="monotone"
                      dataKey="engagement_rate"
                      name="Eng. Rate (%)"
                      stroke="var(--pos)"
                      strokeWidth={2.5}
                      dot={{ r: 3.5 }}
                      activeDot={{ r: 5.5 }}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </section>

      {/* AI performance insights */}
      {(activeWorkspace?.use_llm_sentiment_analysis || campaign.id === DEMO_CAMPAIGN_ID) && (
        <div data-tour="exec-insights">
        <InsightsPanel
          title="Performance insights"
          subtitle="Qualitative analysis of audience reception."
          generateLabel="Run performance audit"
          busyLabel="Auditing comments…"
          onGenerate={handleGenerateExecLLMInsights}
          onSave={handleSaveExecLLMInsights}
          isGenerating={isGeneratingExecInsights}
          isSaving={isSavingExecInsights}
          creators={campaign.campaign_influencers || []}
          selectedId={selectedExecLlmInfluencerId}
          onSelect={setSelectedExecLlmInfluencerId}
          summaryLabel="Execution Summary"
          fields={[
            { label: 'Performance audit summary', value: execLlmSummary, onChange: setExecLlmSummary, rows: 4, placeholder: 'Click “Run performance audit” to summarise the live comment stream.' },
            { label: 'Audience response', value: execLlmPublicOpinion, onChange: setExecLlmPublicOpinion, rows: 3, placeholder: "Audience's response sentiment…" },
            { label: 'Recommended next steps', value: execLlmNextSteps, onChange: setExecLlmNextSteps, rows: 3, placeholder: 'Actionable recommendations for future runs…' },
          ]}
          keywords={[
            { label: 'Positive keywords (comma-separated)', value: execLlmPositiveKeywords, onChange: setExecLlmPositiveKeywords, placeholder: 'e.g. delicious taste, very authentic, great promotion' },
            { label: 'Negative friction keywords (comma-separated)', value: execLlmNegativeKeywords, onChange: setExecLlmNegativeKeywords, placeholder: 'e.g. ad label, forced sponsor, delivery delay' },
          ]}
        />
        </div>
      )}

      {/* Details, one view at a time */}
      <section data-tour="execution-subtabs" className="space-y-4">
        <UnderlineTabs value={view} onChange={setView} options={VIEWS} label="Campaign details" />

        {view === 'posts' && (
          <Panel className="p-0">
            <div className="p-5 pb-3">
              <PanelHeader
                title="Content performance"
                subtitle="Live metrics for every tracked post."
                action={
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      label="Sort"
                      value={postSortBy}
                      onChange={(v) => setPostSortBy(v as PostSort)}
                      options={[
                        { value: 'default', label: 'Default' },
                        { value: 'engagement', label: 'Engagement' },
                        { value: 'views', label: 'Views' },
                        { value: 'engagement_rate', label: 'Engagement Rate' },
                      ]}
                    />
                    <CreatorFilter value={postTrackingFilter} onChange={setPostTrackingFilter} creators={influencerList} />
                    {isCampaignEditable && (
                      <button type="button" onClick={() => setIsModalOpen(true)} className={buttonClass({ size: 'sm' })}>Add post link</button>
                    )}
                  </div>
                }
              />
            </div>
            <DataTable
              empty={sortedTrackingPosts.length === 0 ? <EmptyState title="No content performance data yet" text="Add a post link to begin live tracking." /> : undefined}
              head={<><th className={`${TH} pl-6`}>Post</th><th className={TH}>Creator</th><th className={TH}>Platform</th><th className={TH}>Date</th><th className={`${TH} text-right`}>Views</th><th className={`${TH} text-right`}>Engagement</th><th className={`${TH} text-right`}>Likes</th><th className={`${TH} text-right`}>Comments</th><th className={`${TH} text-right`}>Shares</th><th className={`${TH} text-right`}>Saves</th><th className={`${TH} text-right`}>ER</th><th className={`${TH} pr-6`}><span className="sr-only">Actions</span></th></>}
            >
              {sortedTrackingPosts.map((p: any) => {
                const eng = postEngagement(p);
                const er = postEngagementRate(p);
                const meta = platformMeta(p.platform);
                const isSyncingPost =
                  p.status === 'MONITORING' &&
                  !p.last_successful_fetch_at &&
                  !(p.consecutive_fetch_failures && p.consecutive_fetch_failures > 0);
                return (
                  <tr key={p.id}>
                    <td className="whitespace-nowrap py-3.5 pl-6 pr-4 text-sm">
                      <div className="flex items-center gap-2">
                        {isSafeHttpUrl(p.post_url) ? (
                          <a href={p.post_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-medium text-[var(--accent-text)] hover:underline"><ExternalLink size={13} /> View post</a>
                        ) : (
                          <span className="text-[var(--muted)]">Invalid URL</span>
                        )}
                        {isSyncingPost && (
                          <Pill tone="accent">
                            <RefreshCw size={11} className="animate-spin" /> Syncing
                          </Pill>
                        )}
                      </div>
                    </td>
                    <td className={`${TD} font-medium`}>{p.creator_name}</td>
                    <td className={TD}><span className="inline-flex items-center gap-2"><PlatformDot img={meta.img} bg={meta.bg} label={platformLabel(p.platform)} size={16} />{platformLabel(p.platform)}</span></td>
                    <td className={`${TD} text-[var(--muted)]`}>{dateOf(p)}</td>
                    <td className={`${TD} text-right font-medium`}>{fmt(p.views)}</td>
                    <td className={`${TD} text-right font-medium text-[var(--accent-text)]`}>{fmt(eng)}</td>
                    <td className={`${TD} text-right`}>{fmt(p.likes)}</td>
                    <td className={`${TD} text-right`}>{fmt(p.comments_count)}</td>
                    <td className={`${TD} text-right text-[var(--muted)]`}>{fmt(p.shares)}</td>
                    <td className={`${TD} text-right text-[var(--muted)]`}>{fmt((p.saves || 0) + (p.retweets || 0))}</td>
                    <td className={`${TD} text-right text-[var(--pos)]`}>{er.toFixed(2)}%</td>
                    <td className={`${TD} pr-6 text-right`}><Button size="small" variant="secondary" onClick={() => setSelectedPostIdForCompare(p.id)}>Compare</Button></td>
                  </tr>
                );
              })}
            </DataTable>
          </Panel>
        )}

        {view === 'targets' && (
          <Panel className="p-0">
            <div className="p-5 pb-3"><PanelHeader title="Proposal vs live results" subtitle="Projected KPIs next to what the campaign actually delivered." /></div>
            <DataTable head={<><th className={`${TH} pl-6`}>KPI</th><th className={`${TH} text-right`}>Proposed</th><th className={`${TH} text-right`}>Actual</th><th className={`${TH} pr-6 text-right`}>Variance</th></>}>
              {[
                { label: 'Audience reach (followers)', proposed: campaign.estimated_reach || 0, actual: displayReach, f: 'num' },
                { label: 'Views / impressions', proposed: campaign.estimated_views || 0, actual: totalViews, f: 'num' },
                { label: 'Gross interactions', proposed: campaign.estimated_engagement || 0, actual: totalEngagement, f: 'num' },
                { label: 'Engagement rate', proposed: proposedEngagementRate, actual: liveEngagementRate, f: 'pct' },
                { label: 'Audience activity rate (AAR)', proposed: campaign.estimated_aar || 0, actual: actualObservedAAR, f: 'pct' },
                { label: 'Content resonance (CR)', proposed: campaign.estimated_cr || 0, actual: actualObservedCR, f: 'pct' },
                { label: 'Resonance efficiency (RE)', proposed: campaign.estimated_re || 0, actual: actualObservedRE, f: 'pct' },
              ].map((row) => {
                const rawDiff = row.actual - row.proposed;
                const diff = row.f === 'pct' && Math.abs(rawDiff) < 0.005 ? 0 : rawDiff;
                const show = (n: number) => (row.f === 'pct' ? `${Number(n).toFixed(2)}%` : Number(n).toLocaleString());
                const showDiff = (n: number) => (row.f === 'pct' ? `${Number(n).toFixed(2)} pp` : Number(n).toLocaleString());
                return (
                  <tr key={row.label}>
                    <td className={`${TD} pl-6 font-medium`}>{row.label}</td>
                    <td className={`${TD} text-right text-[var(--muted)]`}>{show(row.proposed)}</td>
                    <td className={`${TD} text-right font-medium`}>{show(row.actual)}</td>
                    <td className={`${TD} pr-6 text-right ${diff >= 0 ? 'text-[var(--pos)]' : 'text-[var(--neg)]'}`}>{diff >= 0 ? '+' : ''}{showDiff(diff)}</td>
                  </tr>
                );
              })}
            </DataTable>
          </Panel>
        )}

        {view === 'sentiment' && (
          <Panel className="p-0">
            <div className="p-5 pb-3">
              <PanelHeader title="Sentiment by creator" subtitle="Select a positive or negative count to read sample comments." action={<CreatorFilter value={sentimentLevelFilter} onChange={setSentimentLevelFilter} creators={influencerList} />} />
            </div>
            <DataTable
              empty={filteredSentimentStats.length === 0 ? <EmptyState title="Nothing to show" text="No sentiment metrics match this filter." /> : undefined}
              head={<><th className={`${TH} pl-6`}>Creator</th><th className={`${TH} text-center`}>Positive</th><th className={`${TH} text-center`}>Negative</th><th className={`${TH} text-center`}>Neutral</th><th className={`${TH} text-right`}>Net sentiment</th><th className={`${TH} pr-6 text-right`}>Comments</th></>}
            >
              {filteredSentimentStats.map((s: any) => {
                const t = s.pos + s.neg + s.neu;
                const p = (n: number) => (t > 0 ? Math.round((n / t) * 100) : 0);
                const netVal = s.netSentiment ?? (t > 0 ? Math.round(((s.pos - s.neg) / t) * 100) : 0);
                return (
                  <tr key={s.influencerId}>
                    <td className={`${TD} pl-6 font-medium`}>{s.name}</td>
                    <td className={`${TD} text-center`}><button type="button" onClick={() => openSentimentModal(String(s.influencerId), 'POS')} className="rounded-lg bg-[var(--pos-soft)] px-3 py-1.5 text-[13px] font-medium text-[var(--pos)] hover:opacity-80">{s.pos} ({p(s.pos)}%)</button></td>
                    <td className={`${TD} text-center`}><button type="button" onClick={() => openSentimentModal(String(s.influencerId), 'NEG')} className="rounded-lg bg-[var(--neg-soft)] px-3 py-1.5 text-[13px] font-medium text-[var(--neg)] hover:opacity-80">{s.neg} ({p(s.neg)}%)</button></td>
                    <td className={`${TD} text-center text-[var(--muted)]`}>{s.neu}</td>
                    <td className={`${TD} text-right font-medium ${netVal > 0 ? 'text-[var(--pos)]' : netVal < 0 ? 'text-[var(--neg)]' : 'text-[var(--muted)]'}`}>
                      {netVal > 0 ? `+${netVal}` : netVal}%
                    </td>
                    <td className={`${TD} pr-6 text-right`}>{s.comments.toLocaleString()}</td>
                  </tr>
                );
              })}
            </DataTable>
          </Panel>
        )}

        {view === 'creators' && (
          <Panel className="p-0">
            <div className="p-5 pb-3">
              <PanelHeader
                title="Creator performance"
                subtitle={`Engagement, agreed fees, and roster controls across all platforms. Allocated: ${currencySymbol}${allocatedCreatorFees.toLocaleString()} of ${currencySymbol}${Number(campaign.budget || 0).toLocaleString()} budget.`}
                action={
                  <div className="flex flex-wrap items-center gap-2">
                    <CreatorFilter value={creatorPerformanceFilter} onChange={setCreatorPerformanceFilter} creators={influencerList} />
                    {isCampaignEditable && (
                      <Button size="small" variant="secondary" onClick={() => setIsAddCreatorOpen(true)}>
                        <UserPlus size={14} /> Add creator
                      </Button>
                    )}
                  </div>
                }
              />
            </div>
            <DataTable
              empty={filteredCreatorPerformance.length === 0 ? <EmptyState title="Nothing to show" text="No performance metrics match this filter." /> : undefined}
              head={
                <>
                  <th className={`${TH} pl-6`}>Creator</th>
                  <th className={TH}>Agreed fee</th>
                  <th className={`${TH} text-center`}>Posts</th>
                  <th className={`${TH} text-right`}>Engagement</th>
                  <th className={`${TH} text-right`}>Views</th>
                  <th className={`${TH} text-right`}>Engagement rate</th>
                  <th className={`${TH} text-right`}>Shares</th>
                  <th className={`${TH} ${!isCampaignEditable ? 'pr-6' : ''} text-right`}>Saves</th>
                  {isCampaignEditable && <th className={`${TH} pr-6 text-right`}>Actions</th>}
                </>
              }
            >
              {filteredCreatorPerformance.map((s: any) => {
                const ci = (campaign.campaign_influencers || []).find(
                  (item) => item.influencer?.id === s.influencerId
                );
                const engRate = s.engagementRate ?? (s.views > 0 ? (s.engagement / s.views) * 100 : 0);
                return (
                  <tr key={ci?.id ?? s.influencerId}>
                    <td className={`${TD} pl-6 font-medium`}>{s.name}</td>
                    <td className={TD}>{ci ? `${currencySymbol}${Number(ci.fee || 0).toLocaleString()}` : '—'}</td>
                    <td className={`${TD} text-center`}>{s.postsCount}</td>
                    <td className={`${TD} text-right font-medium text-[var(--accent-text)]`}>{s.engagement.toLocaleString()}</td>
                    <td className={`${TD} text-right font-medium`}>{s.views.toLocaleString()}</td>
                    <td className={`${TD} text-right font-medium text-[var(--pos)]`}>{engRate.toFixed(2)}%</td>
                    <td className={`${TD} text-right text-[var(--muted)]`}>{s.shares.toLocaleString()}</td>
                    <td className={`${TD} ${!isCampaignEditable ? 'pr-6' : ''} text-right text-[var(--muted)]`}>{s.saves.toLocaleString()}</td>
                    {isCampaignEditable && (
                      <td className={`${TD} pr-6 text-right`}>
                        {ci && (
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              aria-label={`Adjust fee for ${s.name}`}
                              title="Adjust fee"
                              onClick={() => setEditingCreator(ci)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove ${s.name} from campaign`}
                              title="Remove creator"
                              onClick={() => setRemovingCreator(ci)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--neg-soft)] hover:text-[var(--neg)]"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </DataTable>
          </Panel>
        )}

        {view === 'platform' && (
          <Panel className="p-0">
            <div className="p-5 pb-3">
              <PanelHeader
                title="Platform performance"
                subtitle="Cross-platform comparison across TikTok, X, and Instagram."
                action={topPlatform ? <Pill tone="pos">Top: {topPlatform.label}</Pill> : undefined}
              />
            </div>
            <DataTable
              empty={allPosts.length === 0 ? <EmptyState title="No platform metrics yet" text="Add tracked post links to compare TikTok, X, and Instagram performance." /> : undefined}
              head={
                <>
                  <th className={`${TH} pl-6`}>Platform</th>
                  <th className={`${TH} text-center`}>Posts</th>
                  <th className={`${TH} text-right`}>Views</th>
                  <th className={`${TH} text-right`}>Engagement</th>
                  <th className={`${TH} text-right`}>Eng. Rate</th>
                  <th className={`${TH} text-right`}>Likes</th>
                  <th className={`${TH} text-right`}>Comments</th>
                  <th className={`${TH} text-right`}>Shares</th>
                  <th className={`${TH} pr-6 text-right`}>Saves/Reposts</th>
                </>
              }
            >
              {(platformPerformanceStats || []).map((row: any) => {
                const meta = platformMeta(row.platform);
                const isTop = topPlatform?.platform === row.platform;
                return (
                  <tr key={row.platform}>
                    <td className={`${TD} pl-6 font-medium`}>
                      <span className="inline-flex items-center gap-2">
                        <PlatformDot img={meta.img} bg={meta.bg} label={row.label} size={16} />
                        <span>{row.label}</span>
                        {isTop && <Pill tone="pos">Best</Pill>}
                      </span>
                    </td>
                    <td className={`${TD} text-center`}>{row.postsCount}</td>
                    <td className={`${TD} text-right font-medium`}>{row.views.toLocaleString()}</td>
                    <td className={`${TD} text-right font-medium text-[var(--accent-text)]`}>{row.engagement.toLocaleString()}</td>
                    <td className={`${TD} text-right font-medium text-[var(--pos)]`}>{row.engagementRate.toFixed(2)}%</td>
                    <td className={`${TD} text-right`}>{row.likes.toLocaleString()}</td>
                    <td className={`${TD} text-right`}>{row.comments.toLocaleString()}</td>
                    <td className={`${TD} text-right text-[var(--muted)]`}>{row.shares.toLocaleString()}</td>
                    <td className={`${TD} pr-6 text-right text-[var(--muted)]`}>{row.saves.toLocaleString()}</td>
                  </tr>
                );
              })}
            </DataTable>
          </Panel>
        )}

        {view === 'comments' && (
          <Panel className="p-0">
            <div className="p-5 pb-3">
              <PanelHeader title="Live comment stream" subtitle="Comments sorted by the sentiment model as they arrive." action={<Pill tone="pos"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" /> Live</Pill>} />
            </div>
            {recentComments.length === 0 ? (
              <div className="p-5 pt-0"><EmptyState title="No comments yet" text="Comments appear automatically as polling cycles complete." /></div>
            ) : (
              <ul className="max-h-[560px] divide-y divide-[var(--line)] overflow-y-auto border-t border-[var(--line)]">
                {recentComments.map((cm: any) => {
                  const isPos = cm.sentiment === 'POS' || cm.sentiment === 'POSITIVE';
                  const isNeg = cm.sentiment === 'NEG' || cm.sentiment === 'NEGATIVE';
                  const showEmotion = cm.emotion_category && cm.emotion_category.toUpperCase() !== 'NEUTRAL';
                  return (
                    <li key={cm.id} className="flex items-start justify-between gap-4 px-5 py-4">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium">@{cm.author_handle || 'user'}</span>
                          {showEmotion && <Pill tone="accent">{cm.emotion_category}</Pill>}
                          {cm.brand_mentioned && <Pill tone="neu">Brand mention</Pill>}
                        </div>
                        <p className="text-sm leading-relaxed">{cm.text}</p>
                        <span className="block text-xs text-[var(--muted)]">On a post by <b className="font-medium text-[var(--text)]">{cm.influencer_name}</b></span>
                      </div>
                      <Pill tone={isPos ? 'pos' : isNeg ? 'neg' : 'muted'} className="shrink-0">{isPos ? 'Positive' : isNeg ? 'Negative' : 'Neutral'}</Pill>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        )}
      </section>
    </div>
  );
}
