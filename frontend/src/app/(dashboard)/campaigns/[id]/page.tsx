'use client';

import React from 'react';
import { RefreshCw } from 'lucide-react';
import { useCampaignDetail } from './useCampaignDetail';
import { CampaignHeader } from './_components/CampaignHeader';
import { ProposalTab } from './_components/ProposalTab';
import { ExecutionTab } from './_components/ExecutionTab';
import { AnalyticsTab } from './_components/AnalyticsTab';
import { CampaignModals } from './_components/CampaignModals';
import { UnderlineTabs, type CampaignCtx } from './_components/shared';

export default function CampaignDetailPage() {
  const ctx = useCampaignDetail();
  const { campaign, isLoading, isError, error, loadCampaign, activeTab, setActiveTab } = ctx;

  if (isLoading && !campaign) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-[var(--muted)] gap-3">
        <RefreshCw className="animate-spin text-[var(--accent)]" size={26} />
        <span className="text-sm font-medium text-[var(--text)]">Loading campaign portfolio...</span>
      </div>
    );
  }

  if (isError && !campaign) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-[var(--muted)] gap-3">
        <span className="text-sm font-medium text-[var(--neg)]">
          {error?.message || 'Failed to load campaign'}
        </span>
        <button
          type="button"
          onClick={() => loadCampaign()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] px-3 py-1.5 text-xs text-[var(--text)] hover:bg-[var(--surface-hover)]"
        >
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-[var(--muted)] gap-3">
        <span className="text-sm font-medium text-[var(--text)]">Campaign not found</span>
      </div>
    );
  }

  const c: CampaignCtx = { ...ctx, campaign };

  return (
    <div className="mx-auto max-w-[1240px] space-y-6 pb-20">
      <CampaignHeader c={c} />

      <UnderlineTabs
        value={activeTab}
        onChange={setActiveTab}
        label="Campaign sections"
        options={[
          { value: 'proposal', label: 'Proposal & plan' },
          { value: 'execution', label: 'Live results' },
          { value: 'analytics', label: 'Analytics & sync' },
        ]}
      />

      {activeTab === 'proposal' && <ProposalTab c={c} />}
      {activeTab === 'execution' && <ExecutionTab c={c} />}
      {activeTab === 'analytics' && <AnalyticsTab c={c} />}

      <CampaignModals c={c} />
    </div>
  );
}
