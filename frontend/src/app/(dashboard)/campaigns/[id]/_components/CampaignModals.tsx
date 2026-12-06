'use client';

import React from 'react';
import { AlertTriangle, ArrowLeft, ExternalLink, RefreshCw, UserPlus } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { PLATFORM_META, Pill, Select, cx } from '@/components/ui/kit';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { ReportProgressModal } from '@/components/reports/ReportProgressModal';
import { EditCampaignModal } from './EditCampaignModal';
import { RosterEditModals } from './RosterEditModals';
import { INPUT, LABEL } from './shared';
import type { CampaignCtx } from './shared';

export function CampaignModals({ c }: { c: CampaignCtx }) {
  const {
    campaign, assignedCreatorOptions, unassignedCreatorOptions, influencerList, currencySymbol,
    isModalOpen, setIsModalOpen, errorMsg, handleCaptureLink, campaignInfId, setCampaignInfId,
    isAddingNewCreator, toggleAddNewCreatorMode, newCreatorFee, setNewCreatorFee,
    postUrl, setPostUrl, isSubmitting,
    selectedPostIdForCompare, setSelectedPostIdForCompare, comparisonData, setComparisonData, isLoadingCompare,
    isStopConfirmOpen, setIsStopConfirmOpen, executeStopCampaign, isTogglingStatus,
    isEndConfirmOpen, setIsEndConfirmOpen, executeEndCampaign, isEndingCampaign,
    sentimentModalOpen, setSentimentModalOpen, sentimentModalType, sentimentModalInfluencerId, sentimentModalComments,
    isLoadingSentimentModalComments, openSentimentModal,
    allCommentsModalOpen, setAllCommentsModalOpen, allCommentsSentiment, allCommentsItems, allCommentsCounts,
    allCommentsHasMore, isLoadingAllComments, allCommentsError, changeAllCommentsSentiment, loadMoreAllComments, retryAllComments,
    downloadModalOpen, setDownloadModalOpen, downloadReportType, downloadProgress, downloadStage, downloadElapsed, downloadStatus, downloadErrorMessage, handleCancelDownload,
  } = c;

  const closeCompare = () => { setSelectedPostIdForCompare(null); setComparisonData(null); };
  const cd = comparisonData;
  const stat = (label: string, value: React.ReactNode, sub?: React.ReactNode, tone?: string) => (
    <div className="rounded-xl bg-[var(--surface-hover)] p-4">
      <div className="text-[13px] text-[var(--muted)]">{label}</div>
      <div className={cx('mt-1 text-xl font-medium tabular-nums', tone)}>{value}</div>
      {sub && <div className="mt-0.5 text-xs">{sub}</div>}
    </div>
  );

  return (
    <>
      {/* Add post link */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add a sponsored post link">
        {errorMsg && <div role="alert" className="mb-4 rounded-xl bg-[var(--neg-soft)] px-4 py-3 text-sm text-[var(--neg)]">{errorMsg}</div>}
        <form onSubmit={handleCaptureLink} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-hover)] px-3.5 py-2.5">
            <span className="text-xs font-medium text-[var(--muted)]">
              {isAddingNewCreator
                ? 'Search workspace roster to assign & capture'
                : `${assignedCreatorOptions.length} assigned campaign ${assignedCreatorOptions.length === 1 ? 'creator' : 'creators'}`}
            </span>
            {isAddingNewCreator ? (
              assignedCreatorOptions.length > 0 && (
                <Button type="button" size="small" variant="ghost" onClick={toggleAddNewCreatorMode}>
                  <ArrowLeft size={14} /> Back to assigned
                </Button>
              )
            ) : (
              unassignedCreatorOptions.length > 0 && (
                <Button type="button" size="small" variant="secondary" onClick={toggleAddNewCreatorMode}>
                  <UserPlus size={14} /> Add another influencer
                </Button>
              )
            )}
          </div>

          {!isAddingNewCreator ? (
            <div>
              <label className={LABEL}>Assigned creator *</label>
              <Select
                className="w-full [&>button]:w-full [&>button]:justify-between"
                value={campaignInfId}
                onChange={setCampaignInfId}
                options={
                  assignedCreatorOptions.length > 0
                    ? assignedCreatorOptions.map((o) => ({ value: String(o.id), label: o.name }))
                    : [{ value: '', label: 'No creators assigned to this campaign yet' }]
                }
              />
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className={LABEL}>Search & assign influencer from roster *</label>
                {unassignedCreatorOptions.length === 0 ? (
                  <p className="rounded-xl border border-[var(--line)] bg-[var(--surface-hover)] px-3.5 py-2.5 text-xs text-[var(--muted)]">
                    {assignedCreatorOptions.length === 0
                      ? 'Your workspace roster has no influencers yet. Add a creator on the Influencer Roster page first.'
                      : 'All influencers in your workspace roster are already assigned to this campaign.'}
                  </p>
                ) : (
                  <SearchableSelect
                    required
                    value={campaignInfId}
                    onChange={setCampaignInfId}
                    placeholder="Type a creator name or handle…"
                    options={unassignedCreatorOptions.map((o) => ({
                      value: o.id,
                      label: o.name,
                      sublabel: o.sublabel,
                    }))}
                  />
                )}
              </div>
              {unassignedCreatorOptions.length > 0 && (
                <div>
                  <label htmlFor="new-creator-fee" className={LABEL}>Creator fee ({currencySymbol})</label>
                  <input
                    id="new-creator-fee"
                    type="number"
                    min="0"
                    step="0.01"
                    value={newCreatorFee}
                    onChange={(e) => setNewCreatorFee(e.target.value)}
                    placeholder="0.00"
                    className={INPUT}
                  />
                </div>
              )}
            </div>
          )}

          <div>
            <label htmlFor="post-url" className={LABEL}>Post URL (Instagram, TikTok or X) *</label>
            <input id="post-url" type="url" required value={postUrl} onChange={(e) => setPostUrl(e.target.value)} placeholder="https://www.instagram.com/p/…" className={INPUT} />
            <p className="mt-1.5 text-xs text-[var(--muted)]">Senti automatically starts polling engagement metrics and ingesting comments as soon as you save.</p>
          </div>
          <div className="flex justify-end gap-2.5 border-t border-[var(--line)] pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={isSubmitting} disabled={!campaignInfId || !postUrl}>
              {isAddingNewCreator ? 'Assign, save & monitor' : 'Save and monitor'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Sponsored vs organic */}
      <Modal isOpen={Boolean(selectedPostIdForCompare)} onClose={closeCompare} title="Sponsored vs organic baseline" maxWidth="max-w-lg">
        {isLoadingCompare || !cd ? (
          <div className="flex items-center justify-center gap-2.5 py-12 text-sm text-[var(--muted)]">
            <RefreshCw className="animate-spin text-[var(--accent)]" size={18} /> Comparing with the creator’s baseline…
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-[var(--line)] p-4">
              <div>
                <div className="text-sm font-medium">Resonance efficiency</div>
                <div className="text-xs text-[var(--muted)]">Compared with the organic post average</div>
              </div>
              <div className="text-3xl font-medium tabular-nums text-[var(--accent-text)]">{cd.resonance_efficiency !== undefined ? `${cd.resonance_efficiency.toFixed(1)}%` : '0.0%'}</div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {stat(
                'Sponsored post views',
                cd.sponsored_views !== undefined ? cd.sponsored_views.toLocaleString() : '0',
                cd.views_diff_pct !== undefined && (
                  <span className={cd.views_diff_pct >= 0 ? 'text-[var(--pos)]' : 'text-[var(--neg)]'}>
                    {cd.views_diff_pct >= 0 ? '+' : ''}{cd.views_diff_pct.toFixed(1)}% {cd.views_diff_pct >= 0 ? 'above' : 'below'} organic norm
                  </span>
                )
              )}
              {stat('Organic average views', cd.organic_avg_views !== undefined ? cd.organic_avg_views.toLocaleString() : '0', <span className="text-[var(--muted)]">From the last 10 posts</span>, 'text-[var(--muted)]')}
              {stat('Sponsored engagement rate', cd.sponsored_eng_rate !== undefined ? `${cd.sponsored_eng_rate.toFixed(2)}%` : '0.00%', undefined, 'text-[var(--pos)]')}
              {stat('Organic engagement rate', cd.organic_eng_rate !== undefined ? `${cd.organic_eng_rate.toFixed(2)}%` : '0.00%', undefined, 'text-[var(--muted)]')}
            </div>
            <div className="flex justify-end border-t border-[var(--line)] pt-4"><Button onClick={closeCompare}>Close</Button></div>
          </div>
        )}
      </Modal>

      {/* Pause confirmation */}
      <Modal isOpen={isStopConfirmOpen} onClose={() => setIsStopConfirmOpen(false)} title="Pause live tracking">
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--neg-soft)] text-[var(--neg)]"><AlertTriangle size={26} /></div>
          <div className="space-y-2">
            <h4 className="text-base font-medium">Pause monitoring for “{campaign.name}”?</h4>
            <p className="text-[13px] leading-relaxed text-[var(--muted)]">Pausing suspends automated background polling and sentiment auditing on all deliverable links. You can resume at any time.</p>
          </div>
          <div className="flex gap-3 border-t border-[var(--line)] pt-4">
            <Button variant="secondary" onClick={() => setIsStopConfirmOpen(false)} className="flex-1">Keep running</Button>
            <Button variant="danger" onClick={executeStopCampaign} isLoading={isTogglingStatus} className="flex-1">Pause tracking</Button>
          </div>
        </div>
      </Modal>

      {/* End campaign confirmation */}
      <Modal
        isOpen={isEndConfirmOpen}
        onClose={() => { if (!isEndingCampaign) setIsEndConfirmOpen(false); }}
        title="End campaign"
      >
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--neg-soft)] text-[var(--neg)]">
            <AlertTriangle size={26} />
          </div>
          <div className="space-y-2">
            <h4 className="text-base font-medium">Are you sure you want to end this campaign?</h4>
            <p className="text-[13px] leading-relaxed text-[var(--muted)]">
              Ending “{campaign.name}” will mark it as completed and permanently stop all automated background monitoring and polling. This action cannot be undone.
            </p>
          </div>
          <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3 border-t border-[var(--line)] pt-4">
            <Button
              variant="secondary"
              disabled={isEndingCampaign}
              onClick={() => setIsEndConfirmOpen(false)}
              className="flex-1"
            >
              Keep running
            </Button>
            <Button
              variant="danger"
              onClick={executeEndCampaign}
              isLoading={isEndingCampaign}
              className="flex-1"
            >
              End campaign
            </Button>
          </div>
        </div>
      </Modal>

      {/* Comment drilldown */}
      <Modal isOpen={sentimentModalOpen} onClose={() => setSentimentModalOpen(false)} title={`${sentimentModalType === 'POS' ? 'Top positive' : 'Top negative'} comments`} maxWidth="max-w-5xl">
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[13px] text-[var(--muted)]">Creator</div>
              <div className="text-sm font-medium">
                {sentimentModalInfluencerId === 'all' ? 'All campaign creators' : influencerList.find((i: any) => String(i.id) === sentimentModalInfluencerId)?.name || 'Campaign creator'}
              </div>
            </div>
            <div role="group" aria-label="Sentiment" className="inline-flex rounded-[10px] bg-[var(--surface-hover)] p-[3px]">
              {([['POS', 'Top positive'], ['NEG', 'Top negative']] as const).map(([type, label]) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={sentimentModalType === type}
                  onClick={() => openSentimentModal(sentimentModalInfluencerId, type)}
                  className={cx('h-7 rounded-lg px-3 text-[13px] font-medium transition-colors', sentimentModalType === type ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]')}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {isLoadingSentimentModalComments ? (
            <div className="flex items-center justify-center gap-2.5 py-16 text-sm text-[var(--muted)]">
              <RefreshCw className="animate-spin text-[var(--accent)]" size={18} /> Fetching the top 20 comments per platform…
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-3">
              {(['IG', 'TT', 'X'] as const).map((key) => {
                const meta = PLATFORM_META[key];
                const list: any[] = sentimentModalComments[key] || [];
                return (
                  <div key={key} className="flex max-h-[420px] flex-col rounded-xl border border-[var(--line)]">
                    <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
                      <span className="text-sm font-medium">{meta.name}</span>
                      <Pill>{list.length} comments</Pill>
                    </div>
                    <div className="flex-1 divide-y divide-[var(--line)] overflow-y-auto">
                      {list.length === 0 ? (
                        <p className="p-6 text-center text-[13px] text-[var(--muted)]">No {sentimentModalType === 'POS' ? 'positive' : 'negative'} comments found.</p>
                      ) : (
                        list.map((cm: any) => (
                          <div key={cm.id} className="space-y-1.5 p-4">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[13px] font-medium">@{cm.author_handle}</span>
                              {cm.emotion_category && cm.emotion_category.toUpperCase() !== 'NEUTRAL' && <Pill tone="accent">{cm.emotion_category}</Pill>}
                              {cm.brand_mentioned && <Pill tone="neu">Brand</Pill>}
                            </div>
                            <p className="text-sm leading-relaxed">{cm.text}</p>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
                              <span>Creator: <b className="font-medium text-[var(--text)]">{cm.influencer_name}</b></span>
                              {cm.post_url && (
                                <a href={cm.post_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-[var(--accent-text)] hover:underline"><ExternalLink size={11} /> View post</a>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="flex justify-end border-t border-[var(--line)] pt-4"><Button onClick={() => setSentimentModalOpen(false)}>Close</Button></div>
        </div>
      </Modal>

      {/* Full Campaign Comments Modal (Positive / Negative / Neutral) */}
      <Modal
        isOpen={allCommentsModalOpen}
        onClose={() => setAllCommentsModalOpen(false)}
        title="Campaign Comments Explorer"
        maxWidth="max-w-6xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3">
            <div
              className="flex flex-wrap items-center gap-2"
              role="tablist"
              aria-label="Filter comments by sentiment"
              onKeyDown={(e) => {
                const order: ('POS' | 'NEG' | 'NEU')[] = ['POS', 'NEG', 'NEU'];
                const idx = order.indexOf(allCommentsSentiment);
                if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  const next = order[(idx + 1) % order.length];
                  changeAllCommentsSentiment(next);
                  document.getElementById(`comments-tab-${next}`)?.focus();
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  const prev = order[(idx - 1 + order.length) % order.length];
                  changeAllCommentsSentiment(prev);
                  document.getElementById(`comments-tab-${prev}`)?.focus();
                } else if (e.key === 'Home') {
                  e.preventDefault();
                  changeAllCommentsSentiment('POS');
                  document.getElementById('comments-tab-POS')?.focus();
                } else if (e.key === 'End') {
                  e.preventDefault();
                  changeAllCommentsSentiment('NEU');
                  document.getElementById('comments-tab-NEU')?.focus();
                }
              }}
            >
              {(
                [
                  { key: 'POS', label: 'Positive', count: allCommentsCounts.pos, tone: 'pos' },
                  { key: 'NEG', label: 'Negative', count: allCommentsCounts.neg, tone: 'neg' },
                  { key: 'NEU', label: 'Neutral', count: allCommentsCounts.neu, tone: 'neu' },
                ] as const
              ).map((tab) => {
                const active = allCommentsSentiment === tab.key;
                return (
                  <button
                    key={tab.key}
                    id={`comments-tab-${tab.key}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls="comments-tabpanel"
                    tabIndex={active ? 0 : -1}
                    onClick={() => changeAllCommentsSentiment(tab.key)}
                    className={cx(
                      'inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                    )}
                  >
                    <span>{tab.label}</span>
                    <Pill tone={tab.tone}>{tab.count.toLocaleString()}</Pill>
                  </button>
                );
              })}
            </div>
            <span className="text-xs text-[var(--muted)]" aria-live="polite">
              Showing {allCommentsItems.length.toLocaleString()} of{' '}
              {(allCommentsSentiment === 'POS'
                ? allCommentsCounts.pos
                : allCommentsSentiment === 'NEG'
                ? allCommentsCounts.neg
                : allCommentsCounts.neu
              ).toLocaleString()}{' '}
              {allCommentsSentiment === 'POS' ? 'positive' : allCommentsSentiment === 'NEG' ? 'negative' : 'neutral'} comments
            </span>
          </div>

          <div
            id="comments-tabpanel"
            role="tabpanel"
            aria-labelledby={`comments-tab-${allCommentsSentiment}`}
            className="max-h-[65vh] overflow-y-auto rounded-xl border border-[var(--line)] bg-[var(--bg)] divide-y divide-[var(--line)]"
          >
            {allCommentsError ? (
              <div className="flex flex-col items-center justify-center gap-3 py-16 px-6 text-center">
                <p className="text-sm text-[var(--neg)]">{allCommentsError}</p>
                <Button variant="secondary" onClick={retryAllComments}>Retry</Button>
              </div>
            ) : isLoadingAllComments && allCommentsItems.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-20 text-sm text-[var(--muted)]">
                <RefreshCw size={16} className="animate-spin" /> Loading comments…
              </div>
            ) : allCommentsItems.length === 0 ? (
              <p className="py-20 text-center text-sm text-[var(--muted)]">
                No {allCommentsSentiment === 'POS' ? 'positive' : allCommentsSentiment === 'NEG' ? 'negative' : 'neutral'} comments recorded for this campaign yet.
              </p>
            ) : (
              allCommentsItems.map((cm: any) => {
                const isPos = cm.sentiment === 'POS' || cm.sentiment === 'POSITIVE';
                const isNeg = cm.sentiment === 'NEG' || cm.sentiment === 'NEGATIVE';
                const showEmotion = cm.emotion_category && String(cm.emotion_category).toUpperCase() !== 'NEUTRAL';
                const isSafeUrl = typeof cm.post_url === 'string' && /^https?:\/\//i.test(cm.post_url);
                return (
                  <div key={cm.id} className="flex items-start justify-between gap-4 bg-[var(--surface)] px-5 py-4">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium">@{cm.author_handle || 'Anonymous'}</span>
                        {showEmotion && <Pill tone="accent">{cm.emotion_category}</Pill>}
                        {cm.brand_mentioned && <Pill tone="neu">Brand mention</Pill>}
                      </div>
                      <p className="text-sm leading-relaxed text-[var(--text)] break-words">{cm.text}</p>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--muted)]">
                        <span>
                          Creator: <b className="font-medium text-[var(--text)]">{cm.influencer_name}</b>
                        </span>
                        {cm.platform && <span>Platform: {cm.platform}</span>}
                        {isSafeUrl && (
                          <a
                            href={cm.post_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-[var(--accent-text)] hover:underline"
                          >
                            <ExternalLink size={11} /> View post
                          </a>
                        )}
                      </div>
                    </div>
                    <Pill tone={isPos ? 'pos' : isNeg ? 'neg' : 'muted'} className="shrink-0">
                      {isPos ? 'Positive' : isNeg ? 'Negative' : 'Neutral'}
                    </Pill>
                  </div>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between border-t border-[var(--line)] pt-4">
            <div>
              {allCommentsHasMore && (
                <Button variant="secondary" onClick={loadMoreAllComments} disabled={isLoadingAllComments}>
                  {isLoadingAllComments ? 'Loading…' : 'Load more comments'}
                </Button>
              )}
            </div>
            <Button onClick={() => setAllCommentsModalOpen(false)}>Close</Button>
          </div>
        </div>
      </Modal>

      {/* Edit campaign details */}
      <EditCampaignModal c={c} />

      {/* Add / Edit Fee / Remove creator modals */}
      <RosterEditModals c={c} />

      {/* PDF compile progress */}
      <ReportProgressModal
        isOpen={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        onCancel={handleCancelDownload}
        reportType={downloadReportType}
        progress={downloadProgress}
        stage={downloadStage}
        elapsedSeconds={downloadElapsed}
        status={downloadStatus}
        errorMessage={downloadErrorMessage}
      />
    </>
  );
}
