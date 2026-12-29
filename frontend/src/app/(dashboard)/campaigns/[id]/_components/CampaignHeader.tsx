'use client';

import React from 'react';
import Link from 'next/link';
import { Calendar, ChevronLeft, Copy, Download, Eye, Pause, Pencil, Play, Plus, MoreHorizontal, CheckCircle2, Presentation, Square } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dropdown, MenuItem, Panel, StatusPill } from '@/components/ui/kit';
import { DEMO_CAMPAIGN_ID } from '@/lib/walkthrough/demoData';
import { downloadSamplePptx } from '@/lib/walkthrough/sampleDeliverables';
import type { CampaignCtx } from './shared';

export function CampaignHeader({ c }: { c: CampaignCtx }) {
  const {
    campaign, currencySymbol, router, addToast, isTogglingStatus, isEndingCampaign, isApproving, isCompilingReport,
    canManageCampaign, isCampaignEditable, setIsEditCampaignOpen, setIsEndConfirmOpen,
    handleToggleCampaignStatus, handleApproveProposal, handleDownloadPDF, setIsModalOpen,
  } = c;
  const isProposal = campaign.status === 'PROPOSAL' || campaign.status === 'DRAFT';
  const isActive = campaign.status === 'ACTIVE';
  const isStopped = campaign.status === 'STOPPED';
  const canEndCampaign = canManageCampaign && ['ACTIVE', 'STOPPED', 'APPROVED'].includes(campaign.status);

  return (
    <header className="space-y-4">
      <Link href="/campaigns" className="inline-flex items-center gap-1 text-sm text-[var(--muted)] transition-colors hover:text-[var(--text)]">
        <ChevronLeft size={16} /> Campaigns
      </Link>

      <Panel className="space-y-4">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="truncate text-[28px] font-medium leading-[34px] tracking-[-0.02em]">{campaign.name}</h1>
            <StatusPill status={campaign.status} />
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-[var(--muted)]">
            <span className="flex items-center gap-1.5">
              <Calendar size={14} />
              {campaign.start_date && campaign.end_date ? `${campaign.start_date} to ${campaign.end_date}` : 'Rolling execution'}
            </span>
            <span>Budget <b className="font-medium text-[var(--text)]">{currencySymbol}{Number(campaign.budget).toLocaleString()}</b></span>
            <span>Brand <b className="font-medium text-[var(--text)]">{campaign.brand_name || 'Internal workspace'}</b></span>
          </div>
        </div>

        <div data-tour="campaign-header-actions" className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--line)] pt-4">
          <div data-tour="campaign-deliverables" className="flex flex-wrap items-center gap-2.5">
            {isCampaignEditable && (
              <Button
                variant="secondary"
                onClick={() => setIsEditCampaignOpen(true)}
                title="Edit campaign name, budget, dates, brand, or goal"
              >
                <Pencil size={14} /> Edit campaign
              </Button>
            )}
            <Button
              variant="secondary"
              disabled={isCompilingReport}
              onClick={() => handleDownloadPDF(isProposal ? 'CAMPAIGN_PROPOSAL' : 'CAMPAIGN_PERFORMANCE')}
              title={isProposal ? 'Download Proposal Report (PDF)' : 'Download Executive Report (PDF)'}
              aria-label={isProposal ? 'Download Proposal Report (PDF)' : 'Download Executive Report (PDF)'}
            >
              <Download size={14} className="text-amber-500" />
              {isCompilingReport ? 'Compiling…' : isProposal ? 'Proposal PDF' : 'Executive PDF'}
            </Button>
            {canManageCampaign && isActive && (
              <Button variant="secondary" onClick={handleToggleCampaignStatus} disabled={isTogglingStatus} title="Pause automatic monitoring for this campaign">
                <Pause size={14} className="fill-current" /> {isTogglingStatus ? 'Pausing…' : 'Pause'}
              </Button>
            )}
            {canManageCampaign && isStopped && (
              <Button variant="secondary" onClick={handleToggleCampaignStatus} disabled={isTogglingStatus} title="Resume automatic deliverable polling">
                <Play size={14} className="fill-current" /> {isTogglingStatus ? 'Resuming…' : 'Resume'}
              </Button>
            )}

            {/* Secondary Action: Preview Report & Slide Studio (outside in execution mode) */}
            {!isProposal && (
              <>
                <Button
                  variant="secondary"
                  onClick={() => {
                    if (campaign.id === DEMO_CAMPAIGN_ID) {
                      handleDownloadPDF('CAMPAIGN_PERFORMANCE');
                      return;
                    }
                    router.push(`/campaigns/${campaign.id}/report-preview`);
                  }}
                  title="Preview executive report presentation"
                >
                  <Eye size={15} className="text-amber-500" /> Preview report
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    if (campaign.id === DEMO_CAMPAIGN_ID) {
                      downloadSamplePptx();
                      addToast('Sample Slide Studio (.pptx) deck downloaded!', 'success');
                      return;
                    }
                    router.push(`/campaigns/${campaign.id}/slide-studio`);
                  }}
                  title="Customize and export PowerPoint (.pptx) slides"
                >
                  <Presentation size={15} className="text-indigo-400" /> Slide Studio (.pptx)
                </Button>
              </>
            )}

            {canEndCampaign && (
              <Button
                variant="secondary"
                disabled={isEndingCampaign}
                onClick={() => setIsEndConfirmOpen(true)}
                title="End this campaign and stop all background monitoring"
                className="text-rose-500 hover:border-rose-500/40 hover:bg-rose-500/10"
              >
                <Square size={13} className="fill-current" /> End campaign
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {isProposal ? (
              canManageCampaign && (
                <Button data-tour="campaign-approve-btn" onClick={handleApproveProposal} isLoading={isApproving}>
                  <CheckCircle2 size={16} /> Approve and launch
                </Button>
              )
            ) : (
              isCampaignEditable && (
                <Button data-tour="add-post-btn" onClick={() => setIsModalOpen(true)}>
                  <Plus size={16} strokeWidth={2} /> Add post link
                </Button>
              )
            )}

            <Dropdown
              align="right"
              menuClassName="w-64"
              trigger={({ open, toggle }) => (
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={open}
                  aria-label="More actions"
                  onClick={toggle}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                >
                  <MoreHorizontal size={17} />
                </button>
              )}
            >
              {(close) => (
                <>
                  {isProposal ? (
                    <MenuItem 
                      icon={<Download size={16} className="text-amber-500" />} 
                      onClick={() => { if (!isCompilingReport) { close(); handleDownloadPDF('CAMPAIGN_PROPOSAL'); } }}
                    >
                      {isCompilingReport ? 'Compiling Proposal PDF…' : 'Download Proposal Report (PDF)'}
                    </MenuItem>
                  ) : (
                    <MenuItem 
                      icon={<Download size={16} className="text-amber-500" />} 
                      onClick={() => { if (!isCompilingReport) { close(); handleDownloadPDF('CAMPAIGN_PERFORMANCE'); } }}
                    >
                      {isCompilingReport ? 'Compiling Executive PDF…' : 'Download Executive Report (PDF)'}
                    </MenuItem>
                  )}

                  {isProposal && isCampaignEditable && (
                    <MenuItem icon={<Plus size={16} />} onClick={() => { close(); setIsModalOpen(true); }}>Add post link</MenuItem>
                  )}
                  <MenuItem
                    icon={<Copy size={16} />}
                    onClick={() => { navigator.clipboard.writeText(window.location.href); addToast('Campaign URL copied to clipboard!', 'success'); close(); }}
                  >
                    Copy campaign link
                  </MenuItem>
                </>
              )}
            </Dropdown>
          </div>
        </div>
      </Panel>
    </header>
  );
}
