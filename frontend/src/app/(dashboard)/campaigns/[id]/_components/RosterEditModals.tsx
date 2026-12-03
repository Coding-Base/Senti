'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Globe, RefreshCw, Users } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { cx } from '@/components/ui/kit';
import { api, InsufficientCreditsError } from '@/lib/api';
import type { GlobalInfluencerSearchResult } from '@/lib/types';
import { INPUT, LABEL } from './shared';
import type { CampaignCtx } from './shared';

export function RosterEditModals({ c }: { c: CampaignCtx }) {
  const {
    campaign,
    currencySymbol,
    unassignedCreatorOptions,
    isAddCreatorOpen,
    setIsAddCreatorOpen,
    editingCreator,
    setEditingCreator,
    removingCreator,
    setRemovingCreator,
    isAddingCreatorToCampaign,
    isUpdatingCreatorFee,
    isRemovingCreator,
    handleAddCreatorToCampaign,
    handleUpdateCreatorFee,
    handleRemoveCreatorFromCampaign,
  } = c;

  // Add Creator state
  const [sourceTab, setSourceTab] = useState<'workspace' | 'global'>('workspace');
  const [selectedCreatorValue, setSelectedCreatorValue] = useState('');
  const [addFee, setAddFee] = useState('0');
  const [addError, setAddError] = useState('');
  const [globalCatalog, setGlobalCatalog] = useState<GlobalInfluencerSearchResult[]>([]);
  const [globalLoading, setGlobalLoading] = useState(false);
  const [globalLocked, setGlobalLocked] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const wasAddOpenRef = useRef(false);
  const catalogWorkspaceRef = useRef<number | null>(null);

  // Edit Fee state
  const [editFee, setEditFee] = useState('0');
  const [feeError, setFeeError] = useState('');

  // Remove state
  const [removeError, setRemoveError] = useState('');

  useEffect(() => {
    if (isAddCreatorOpen && !wasAddOpenRef.current) {
      setSourceTab('workspace');
      setSelectedCreatorValue('');
      setAddFee(campaign.currency === 'NGN' ? '50000' : '500');
      setAddError('');
      setGlobalError('');
    }
    wasAddOpenRef.current = isAddCreatorOpen;
  }, [isAddCreatorOpen, campaign.currency]);

  useEffect(() => {
    if (catalogWorkspaceRef.current !== null && catalogWorkspaceRef.current !== campaign.workspace) {
      setGlobalCatalog([]);
      catalogWorkspaceRef.current = null;
    }
  }, [campaign.workspace]);

  useEffect(() => {
    if (
      !isAddCreatorOpen ||
      sourceTab !== 'global' ||
      (globalCatalog.length > 0 && catalogWorkspaceRef.current === campaign.workspace)
    ) {
      return;
    }
    let cancelled = false;
    async function fetchCatalog() {
      try {
        setGlobalLoading(true);
        setGlobalLocked(false);
        setGlobalError('');
        const data = await api.get<any>('/influencers/global-catalog/', {
          params: { workspace_id: campaign.workspace },
          suppressPaywall: true,
        });
        if (cancelled) return;
        const list: GlobalInfluencerSearchResult[] = Array.isArray(data) ? data : data?.results || [];
        catalogWorkspaceRef.current = campaign.workspace;
        setGlobalCatalog(list);
      } catch (err: any) {
        if (cancelled) return;
        if (err instanceof InsufficientCreditsError) {
          setGlobalLocked(true);
        } else {
          setGlobalError(err?.message || 'Unable to load the global creator catalog.');
        }
      } finally {
        if (!cancelled) setGlobalLoading(false);
      }
    }
    fetchCatalog();
    return () => {
      cancelled = true;
    };
  }, [isAddCreatorOpen, sourceTab, campaign.workspace, globalCatalog.length]);

  useEffect(() => {
    if (editingCreator) {
      setEditFee(String(editingCreator.fee ?? 0));
      setFeeError('');
    }
  }, [editingCreator]);

  useEffect(() => {
    if (removingCreator) {
      setRemoveError('');
    }
  }, [removingCreator]);

  const assignedGlobalIds = useMemo(() => {
    const set = new Set<number>();
    (campaign.campaign_influencers || []).forEach((ci) => {
      if (ci.influencer?.global_influencer) {
        set.add(ci.influencer.global_influencer);
      }
    });
    return set;
  }, [campaign.campaign_influencers]);

  const globalOptions = useMemo(
    () =>
      globalCatalog
        .filter((g) => !assignedGlobalIds.has(g.id))
        .map((g) => ({
          value: `global_${g.id}`,
          label: g.display_name,
          sublabel:
            [g.ig_handle, g.tiktok_handle, g.x_handle].filter(Boolean).join(' · ') ||
            g.niche ||
            'Global catalog',
        })),
    [globalCatalog, assignedGlobalIds]
  );

  const onAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAddingCreatorToCampaign) return;
    setAddError('');

    const numericFee = Number(addFee);
    if (!Number.isFinite(numericFee) || numericFee < 0 || numericFee > 99999999.99) {
      setAddError('Fee must be a valid amount between 0 and 99,999,999.99.');
      return;
    }
    if (!selectedCreatorValue) {
      setAddError('Please select a creator to add.');
      return;
    }

    try {
      const roundedFee = Math.round(numericFee * 100) / 100;
      if (selectedCreatorValue.startsWith('global_')) {
        const globalId = Number(selectedCreatorValue.replace('global_', ''));
        await handleAddCreatorToCampaign({ global_influencer_id: globalId, fee: roundedFee });
      } else {
        const infId = Number(selectedCreatorValue.replace('inf_', ''));
        await handleAddCreatorToCampaign({ influencer_id: infId, fee: roundedFee });
      }
    } catch (err: any) {
      setAddError(err?.message || 'Failed to add creator.');
    }
  };

  const onEditFeeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCreator || isUpdatingCreatorFee) return;
    setFeeError('');

    const numericFee = Number(editFee);
    if (!Number.isFinite(numericFee) || numericFee < 0 || numericFee > 99999999.99) {
      setFeeError('Fee must be a valid amount between 0 and 99,999,999.99.');
      return;
    }

    try {
      await handleUpdateCreatorFee(editingCreator.id, Math.round(numericFee * 100) / 100);
    } catch (err: any) {
      setFeeError(err?.message || 'Failed to update fee.');
    }
  };

  const onConfirmRemove = async () => {
    if (!removingCreator || isRemovingCreator) return;
    setRemoveError('');
    try {
      await handleRemoveCreatorFromCampaign(removingCreator);
    } catch (err: any) {
      setRemoveError(err?.message || 'Failed to remove creator.');
    }
  };

  const trackedPostsCount = removingCreator?.tracked_posts?.length || 0;

  return (
    <>
      {/* Add Creator to Campaign */}
      <Modal
        isOpen={isAddCreatorOpen}
        onClose={() => { if (!isAddingCreatorToCampaign) setIsAddCreatorOpen(false); }}
        title="Add creator to campaign"
      >
        {addError && (
          <div role="alert" className="mb-4 rounded-xl bg-[var(--neg-soft)] px-4 py-3 text-sm text-[var(--neg)]">
            {addError}
          </div>
        )}

        <form onSubmit={onAddSubmit} className="space-y-4">
          <div
            role="tablist"
            aria-label="Creator source"
            className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--surface-hover)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={sourceTab === 'workspace'}
              disabled={isAddingCreatorToCampaign}
              onClick={() => {
                setSourceTab('workspace');
                setSelectedCreatorValue('');
              }}
              className={cx(
                'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors',
                sourceTab === 'workspace'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              )}
            >
              <Users size={14} /> Workspace roster
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sourceTab === 'global'}
              disabled={isAddingCreatorToCampaign}
              onClick={() => {
                setSourceTab('global');
                setSelectedCreatorValue('');
              }}
              className={cx(
                'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors',
                sourceTab === 'global'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              )}
            >
              <Globe size={14} /> Global catalog
            </button>
          </div>

          {sourceTab === 'workspace' ? (
            <div>
              <label className={LABEL}>Select creator from workspace *</label>
              {unassignedCreatorOptions.length === 0 ? (
                <p className="rounded-xl border border-[var(--line)] bg-[var(--surface-hover)] px-3.5 py-3 text-xs text-[var(--muted)]">
                  All workspace creators are already on this campaign. Switch to <b>Global catalog</b> to add a new creator.
                </p>
              ) : (
                <SearchableSelect
                  required
                  value={selectedCreatorValue}
                  onChange={setSelectedCreatorValue}
                  placeholder="Search workspace creator…"
                  options={unassignedCreatorOptions.map((o) => ({
                    value: o.id,
                    label: o.name,
                    sublabel: o.sublabel,
                  }))}
                />
              )}
            </div>
          ) : (
            <div>
              <label className={LABEL}>Select creator from global catalog *</label>
              {globalLoading ? (
                <div className="flex items-center gap-2 rounded-xl border border-[var(--line)] px-3.5 py-3 text-xs text-[var(--muted)]">
                  <RefreshCw size={14} className="animate-spin text-[var(--accent)]" /> Loading global catalog…
                </div>
              ) : globalLocked ? (
                <p className="rounded-xl border border-[var(--warn)]/40 bg-[var(--warn-soft)] px-3.5 py-3 text-xs text-[var(--warn)]">
                  Credits are required to browse and link creators from the global catalog.
                </p>
              ) : globalError ? (
                <p className="rounded-xl border border-[var(--neg)]/40 bg-[var(--neg-soft)] px-3.5 py-3 text-xs text-[var(--neg)]">
                  {globalError}
                </p>
              ) : globalOptions.length === 0 ? (
                <p className="rounded-xl border border-[var(--line)] bg-[var(--surface-hover)] px-3.5 py-3 text-xs text-[var(--muted)]">
                  No additional creators available in the global catalog.
                </p>
              ) : (
                <SearchableSelect
                  required
                  value={selectedCreatorValue}
                  onChange={setSelectedCreatorValue}
                  placeholder="Search global catalog…"
                  options={globalOptions}
                />
              )}
              <p className="mt-1.5 text-xs text-[var(--muted)]">
                Linking a new global catalog creator adds them to your workspace roster (uses 1 credit).
              </p>
            </div>
          )}

          <div>
            <label htmlFor="add-creator-fee" className={LABEL}>Agreed fee ({currencySymbol}) *</label>
            <input
              id="add-creator-fee"
              type="number"
              min="0"
              max="99999999.99"
              step="0.01"
              required
              value={addFee}
              onChange={(e) => setAddFee(e.target.value)}
              className={INPUT}
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[var(--line)] pt-4">
            <Button
              type="button"
              variant="secondary"
              disabled={isAddingCreatorToCampaign}
              onClick={() => setIsAddCreatorOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={isAddingCreatorToCampaign} disabled={!selectedCreatorValue}>
              Add creator
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Creator Fee */}
      <Modal
        isOpen={Boolean(editingCreator)}
        onClose={() => { if (!isUpdatingCreatorFee) setEditingCreator(null); }}
        title={`Adjust fee · ${editingCreator?.influencer?.display_name || 'Creator'}`}
      >
        {feeError && (
          <div role="alert" className="mb-4 rounded-xl bg-[var(--neg-soft)] px-4 py-3 text-sm text-[var(--neg)]">
            {feeError}
          </div>
        )}
        <form onSubmit={onEditFeeSubmit} className="space-y-4">
          <div>
            <label htmlFor="edit-creator-fee" className={LABEL}>Agreed fee ({currencySymbol}) *</label>
            <input
              id="edit-creator-fee"
              type="number"
              min="0"
              max="99999999.99"
              step="0.01"
              required
              value={editFee}
              onChange={(e) => setEditFee(e.target.value)}
              className={INPUT}
            />
            <p className="mt-1.5 text-xs text-[var(--muted)]">
              Campaign projections (CPE, CPM) recalculate automatically when you save.
            </p>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[var(--line)] pt-4">
            <Button
              type="button"
              variant="secondary"
              disabled={isUpdatingCreatorFee}
              onClick={() => setEditingCreator(null)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={isUpdatingCreatorFee}>
              Update fee
            </Button>
          </div>
        </form>
      </Modal>

      {/* Remove Creator Confirmation */}
      <Modal
        isOpen={Boolean(removingCreator)}
        onClose={() => { if (!isRemovingCreator) setRemovingCreator(null); }}
        title="Remove creator from campaign"
      >
        <div className="space-y-4">
          {removeError && (
            <div role="alert" className="rounded-xl bg-[var(--neg-soft)] px-4 py-3 text-sm text-[var(--neg)]">
              {removeError}
            </div>
          )}

          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--neg-soft)] text-[var(--neg)]">
              <AlertTriangle size={20} />
            </div>
            <div className="space-y-1.5">
              <h4 className="text-sm font-medium text-[var(--text)]">
                Remove “{removingCreator?.influencer?.display_name || 'this creator'}”?
              </h4>
              <p className="text-[13px] leading-relaxed text-[var(--muted)]">
                They will be removed from this campaign’s roster and KPI projections will be recalculated.
              </p>
              {trackedPostsCount > 0 && (
                <div className="mt-2 rounded-xl border border-[var(--neg)]/30 bg-[var(--neg-soft)] px-3.5 py-2.5 text-xs text-[var(--neg)]">
                  <b>Execution warning:</b> This creator has <b>{trackedPostsCount}</b> tracked {trackedPostsCount === 1 ? 'post' : 'posts'} in this campaign. Removing them will stop monitoring and permanently delete those tracked posts and their collected comments from this campaign.
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[var(--line)] pt-4">
            <Button
              type="button"
              variant="secondary"
              disabled={isRemovingCreator}
              onClick={() => setRemovingCreator(null)}
            >
              Cancel
            </Button>
            <Button type="button" variant="danger" onClick={onConfirmRemove} isLoading={isRemovingCreator}>
              {trackedPostsCount > 0
                ? `Remove creator & delete ${trackedPostsCount} ${trackedPostsCount === 1 ? 'post' : 'posts'}`
                : 'Remove creator'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
