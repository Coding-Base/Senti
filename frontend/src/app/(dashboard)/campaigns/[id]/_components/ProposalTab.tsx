'use client';

import React from 'react';
import Link from 'next/link';
import { CheckCircle2, Lock, Pencil, Trash2, UserPlus, Zap } from 'lucide-react';
import { BASE_URL } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Panel, PanelHeader, Pill, buttonClass, cx, scoreTier } from '@/components/ui/kit';
import { useIsEnterprisePlan } from '@/hooks/queries/useBilling';
import { InsightsPanel } from './InsightsPanel';
import { DataTable, INPUT, LABEL, Metric, TH, TD, fmt } from './shared';
import type { CampaignCtx } from './shared';

export function ProposalTab({ c }: { c: CampaignCtx }) {
  const {
    campaign, currencySymbol, router, activeWorkspace,
    isCampaignEditable, allocatedCreatorFees, setIsAddCreatorOpen, setEditingCreator, setRemovingCreator,
    llmSummary, setLlmSummary, llmPublicOpinion, setLlmPublicOpinion, llmPrediction, setLlmPrediction,
    llmTopPositive, llmTopNegative, llmPositiveKeywords, setLlmPositiveKeywords, llmNegativeKeywords, setLlmNegativeKeywords,
    llmCreatorsAnalysis, selectedLlmInfluencerId, setSelectedLlmInfluencerId, isGeneratingInsights, isSavingInsights,
    handleGenerateLLMInsights, handleSaveLLMInsights, handleUpdateCreatorAnalysis, handleUpdateComment,
  } = c;
  const roster: any[] = campaign.campaign_influencers || [];
  const isEnterprisePlan = useIsEnterprisePlan(activeWorkspace?.id);

  return (
    <div className="space-y-5">
      {campaign.status !== 'PROPOSAL' && (
        <div className="flex items-center gap-2 rounded-xl bg-[var(--pos-soft)] px-4 py-3 text-sm text-[var(--pos)]">
          <CheckCircle2 size={16} /> The client approved this proposal. Live results are on the next tab.
        </div>
      )}

      {/* Projected KPIs */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Estimated reach" value={fmt(campaign.estimated_reach)} sub="Combined authentic audience" />
        <Metric label="Projected views" value={fmt(campaign.estimated_views)} sub="Algorithmic view forecast" />
        <Metric
          label="Estimated engagement"
          value={fmt(campaign.estimated_engagement)}
          sub={`${campaign.estimated_aar ? campaign.estimated_aar.toFixed(1) : '0'}% AAR`}
        />
        <Metric
          label="Cost efficiency"
          value={<>{currencySymbol}{campaign.estimated_cpe ? campaign.estimated_cpe.toFixed(2) : '0'}<span className="ml-1.5 text-sm font-normal text-[var(--muted)]">CPE</span></>}
          sub={<>{currencySymbol}{campaign.estimated_cpm ? campaign.estimated_cpm.toFixed(2) : '0'} CPM on {currencySymbol}{Number(campaign.budget).toLocaleString()} budget</>}
        />
      </section>

      {/* Roster */}
      <Panel className="p-0">
        <div className="p-5 pb-3">
          <PanelHeader
            title="Creator roster"
            subtitle={`Creators on this proposal and their agreed fees. Allocated: ${currencySymbol}${allocatedCreatorFees.toLocaleString()} of ${currencySymbol}${Number(campaign.budget || 0).toLocaleString()} budget.`}
            action={
              <div className="flex items-center gap-2">
                <Pill>{roster.length} creators</Pill>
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
          empty={roster.length === 0 ? <p className="rounded-xl bg-[var(--surface-hover)] px-4 py-8 text-center text-sm text-[var(--muted)]">No creators assigned yet. Add creators from the roster to build this proposal.</p> : undefined}
          head={
            <>
              <th className={`${TH} pl-6`}>Creator</th>
              <th className={TH}>Senti score</th>
              <th className={TH}>Authentic audience</th>
              <th className={TH}>Agreed fee</th>
              <th className={`${TH} text-right`}>Projected impact</th>
              {isCampaignEditable && <th className={`${TH} pr-6 text-right`}>Actions</th>}
            </>
          }
        >
          {roster.map((ci) => {
            const inf = ci.influencer;
            const score = inf?.senti_score ?? inf?.centi_score ?? 0;
            const tier = scoreTier(score);
            const avatarSrc = inf?.avatar_url && !inf.avatar_url.includes('/api/v1')
              ? inf.avatar_url
              : `${BASE_URL}/influencers/${inf?.id || 1}/avatar/`;
            return (
              <tr
                key={ci.id}
                tabIndex={inf?.id ? 0 : undefined}
                role={inf?.id ? 'link' : undefined}
                onClick={() => { if (inf?.id) router.push(`/influencers/${inf.id}`); }}
                onKeyDown={(e) => {
                  if (inf?.id && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    router.push(`/influencers/${inf.id}`);
                  }
                }}
                className={inf?.id ? 'cursor-pointer' : undefined}
              >
                <td className="whitespace-nowrap py-3.5 pl-6 pr-4">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={avatarSrc}
                      referrerPolicy="no-referrer"
                      alt={inf?.display_name || 'Creator'}
                      className="h-9 w-9 shrink-0 rounded-full border border-[var(--line)] object-cover"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        const proxy = `${BASE_URL}/influencers/${inf?.id || 1}/avatar/`;
                        if (target.src !== proxy) {
                          target.src = proxy;
                        } else {
                          target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(inf?.display_name || 'C')}&background=18181b&color=fafafa&size=100`;
                        }
                      }}
                    />
                    <div>
                      <div className="text-sm font-medium">{inf?.display_name || 'Unknown'}</div>
                      <div className="text-xs text-[var(--muted)]">{inf?.niche || 'Verified partner'}</div>
                    </div>
                  </div>
                </td>
                <td className={TD}><Pill tone={tier.tone}>{score} · {tier.label}</Pill></td>
                <td className={TD}>
                  {isEnterprisePlan && !inf?.authenticity_locked ? (
                    inf?.fake_follower_score != null ? `${inf.fake_follower_score}%` : '—'
                  ) : (
                    <Link
                      href="/billing#plans"
                      onClick={(e) => e.stopPropagation()}
                      aria-label="Upgrade to Enterprise to unlock audience authenticity scores"
                      className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-medium text-[var(--accent-text)] transition-opacity hover:opacity-85"
                    >
                      <Lock size={11} /> Enterprise
                    </Link>
                  )}
                </td>
                <td className={TD}>{currencySymbol}{Number(ci.fee || 0).toLocaleString()}</td>
                <td className={`${TD} ${!isCampaignEditable ? 'pr-6' : ''} text-right text-[var(--muted)]`}>
                  ~{(inf?.total_followers ? Math.round(inf.total_followers * 0.25) : 0).toLocaleString()} views, {campaign.estimated_cr ? campaign.estimated_cr + '% CR' : '—'}
                </td>
                {isCampaignEditable && (
                  <td className={`${TD} pr-6 text-right`} onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center justify-end gap-1">
                      <button
                        type="button"
                        aria-label={`Adjust fee for ${inf?.display_name || 'creator'}`}
                        title="Adjust fee"
                        onClick={() => setEditingCreator(ci)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${inf?.display_name || 'creator'} from campaign`}
                        title="Remove creator"
                        onClick={() => setRemovingCreator(ci)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--neg-soft)] hover:text-[var(--neg)]"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </DataTable>
        {!isEnterprisePlan && roster.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] bg-[var(--surface-hover)]/60 px-6 py-3.5">
            <div className="flex items-center gap-2.5 text-xs text-[var(--muted)]">
              <Lock size={14} className="shrink-0 text-[var(--accent-text)]" />
              <span>
                Audience authenticity scores &amp; bot detection are exclusive to the <strong className="text-[var(--text)]">Enterprise</strong> plan.
              </span>
            </div>
            <Link href="/billing#plans" className={buttonClass({ variant: 'secondary', size: 'sm' })}>
              <Zap size={13} /> Upgrade to Enterprise
            </Link>
          </div>
        )}
      </Panel>

      {/* AI proposal analysis */}
      {activeWorkspace?.use_llm_sentiment_analysis && (
        <InsightsPanel
          title="AI proposal analysis"
          subtitle="Public perception, sentiment drivers and predictions."
          generateLabel="Generate insights"
          busyLabel="Analyzing comments…"
          onGenerate={handleGenerateLLMInsights}
          onSave={handleSaveLLMInsights}
          isGenerating={isGeneratingInsights}
          isSaving={isSavingInsights}
          creators={roster}
          selectedId={selectedLlmInfluencerId}
          onSelect={setSelectedLlmInfluencerId}
          summaryLabel="Proposal Summary"
          fields={[
            { label: 'Drivers of Senti score', value: llmSummary, onChange: setLlmSummary, rows: 4, placeholder: "Click “Generate insights” to summarise the comments driving creator sentiment scores." },
            { label: 'General public opinion', value: llmPublicOpinion, onChange: setLlmPublicOpinion, rows: 3, placeholder: 'General thoughts of the audience…' },
            { label: 'Strategic prediction (ROI and safety)', value: llmPrediction, onChange: setLlmPrediction, rows: 3, placeholder: 'Realistic projection of what is likely to happen…' },
          ]}
          keywords={[
            { label: 'Positive keywords (comma-separated)', value: llmPositiveKeywords, onChange: setLlmPositiveKeywords, placeholder: 'e.g. suya pairing, authentic vibe, local match' },
            { label: 'Negative keywords (comma-separated)', value: llmNegativeKeywords, onChange: setLlmNegativeKeywords, placeholder: 'e.g. price increase, forced ad, too expensive' },
          ]}
        >
          {selectedLlmInfluencerId === null && (
            <div>
              <h4 className="mb-2 text-sm font-medium">Creator comparison</h4>
              {llmCreatorsAnalysis.length === 0 ? (
                <p className="text-[13px] text-[var(--muted)]">No creator analysis generated yet.</p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[var(--line)]">
                  <table className="w-full min-w-[480px] text-left text-sm">
                    <thead className="bg-[var(--surface-hover)] text-[13px] text-[var(--muted)]"><tr><th className="w-1/4 p-3 font-normal">Creator</th><th className="p-3 font-normal">What drives their sentiment</th></tr></thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {llmCreatorsAnalysis.map((item: any, index: number) => (
                        <tr key={index}>
                          <td className="p-2"><input type="text" value={item.name} onChange={(e) => handleUpdateCreatorAnalysis(index, 'name', e.target.value)} className={cx(INPUT, 'h-9')} /></td>
                          <td className="p-2"><textarea value={item.qualitative_sentiment} onChange={(e) => handleUpdateCreatorAnalysis(index, 'qualitative_sentiment', e.target.value)} rows={2} className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]" /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            {([['pos', 'Top positive comments', llmTopPositive], ['neg', 'Top negative comments', llmTopNegative]] as const).map(([type, title, list]) => (
              <div key={type}>
                <label className={LABEL}>{title}</label>
                {list.length === 0 ? (
                  <p className="text-[13px] text-[var(--muted)]">None generated yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {list.map((cm: any, i: number) => (
                      <div key={i} className="space-y-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-hover)]/40 p-2.5">
                        <input
                          type="text"
                          aria-label={`${title} author ${i + 1}`}
                          value={cm.author}
                          onChange={(e) => handleUpdateComment(type, i, 'author', e.target.value)}
                          placeholder="@author"
                          className="h-8 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text)] outline-none focus:border-[var(--accent)]"
                        />
                        <textarea
                          aria-label={`${title} text ${i + 1}`}
                          rows={2}
                          value={cm.text}
                          onChange={(e) => handleUpdateComment(type, i, 'text', e.target.value)}
                          placeholder="Comment text"
                          className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </InsightsPanel>
      )}
    </div>
  );
}
