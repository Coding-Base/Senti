'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, Play, Plus, RefreshCw, Search, Square, X } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, Panel, Select, StatusPill, buttonClass, cx } from '@/components/ui/kit';
import { useAuthStore } from '@/stores/authStore';
import { Campaign } from '@/lib/types';
import { getCurrencySymbol } from '@/lib/currency';
import { useCampaigns } from '@/hooks/queries/useCampaigns';
import { useRestartCampaign, useStopCampaign } from '@/hooks/mutations/useCampaignMutations';

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'PROPOSAL', label: 'Proposal (pending approval)' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'ACTIVE', label: 'Live' },
  { value: 'STOPPED', label: 'Paused' },
  { value: 'COMPLETED', label: 'Completed' },
];
const PAGE_SIZES = [5, 10, 20, 50].map((n) => ({ value: n, label: String(n) }));
const INPUT = 'h-10 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] outline-none transition-colors focus:border-[var(--accent)]';

export default function CampaignsList() {
  const router = useRouter();
  const { activeWorkspace } = useAuthStore();

  // Filters and pagination
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showDates, setShowDates] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  // Stop modal
  const [isStopModalOpen, setIsStopModalOpen] = useState(false);
  const [campaignToStop, setCampaignToStop] = useState<Campaign | null>(null);

  // Debounce search input by 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Query campaigns
  const {
    data: queryData,
    isPending: isLoading,
    isError,
    error,
    refetch,
    isPlaceholderData,
  } = useCampaigns({
    workspaceId: activeWorkspace?.id,
    status: statusFilter !== 'ALL' ? statusFilter : undefined,
    search: debouncedSearch.trim() || undefined,
    start_date: startDate || undefined,
    end_date: endDate || undefined,
    page,
    page_size: pageSize,
  });

  const campaigns = useMemo(() => {
    if (!queryData) return [];
    return Array.isArray(queryData) ? queryData : queryData.results || [];
  }, [queryData]);

  const totalCount = useMemo(() => {
    if (!queryData) return 0;
    return Array.isArray(queryData) ? queryData.length : queryData.count || 0;
  }, [queryData]);

  const totalPages = useMemo(() => {
    if (!queryData) return 1;
    return Array.isArray(queryData) ? 1 : queryData.total_pages || 1;
  }, [queryData]);

  const restartMutation = useRestartCampaign();
  const stopMutation = useStopCampaign();

  const handleClearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setStatusFilter('ALL');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  // Pause / restart / open proposal
  const handleToggleStatus = async (e: React.MouseEvent, campaign: Campaign) => {
    e.stopPropagation();
    if (campaign.status === 'PROPOSAL') {
      router.push(`/campaigns/${campaign.id}`);
      return;
    }
    if (campaign.status === 'ACTIVE') {
      setCampaignToStop(campaign);
      setIsStopModalOpen(true);
      return;
    }
    try {
      setActionLoadingId(campaign.id);
      await restartMutation.mutateAsync(campaign.id);
    } catch (err) {
      console.error('Failed to restart/start campaign:', err);
    } finally {
      setActionLoadingId(null);
    }
  };

  const executeStopCampaign = async () => {
    if (!campaignToStop) return;
    try {
      setActionLoadingId(campaignToStop.id);
      setIsStopModalOpen(false);
      await stopMutation.mutateAsync(campaignToStop.id);
    } catch (err) {
      console.error('Failed to stop campaign:', err);
    } finally {
      setActionLoadingId(null);
      setCampaignToStop(null);
    }
  };

  const closeStopModal = () => { setIsStopModalOpen(false); setCampaignToStop(null); };
  const hasDateFilter = Boolean(startDate || endDate);
  const hasActiveFilters = Boolean(search || statusFilter !== 'ALL' || hasDateFilter);

  return (
    <div className="mx-auto max-w-[1240px] space-y-6 pb-16">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium leading-[34px] tracking-[-0.02em]">Campaigns</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">Review proposals, launch campaigns and track live results.</p>
        </div>
        <Link href="/campaigns/new" className={buttonClass({ variant: 'primary' })}>
          <Plus size={16} strokeWidth={2} /> New proposal
        </Link>
      </header>

      {/* Toolbar */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-auto sm:min-w-[240px] sm:max-w-sm sm:flex-1">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search by campaign or brand"
              aria-label="Search campaigns"
              className={cx(INPUT, 'w-full pl-10')}
            />
          </div>
          <Select value={statusFilter} onChange={(v) => { setStatusFilter(v); setPage(1); }} options={STATUS_OPTIONS} label="Status" />
          <button type="button" aria-expanded={showDates} onClick={() => setShowDates((v) => !v)} className={cx(buttonClass(), 'relative')}>
            <CalendarDays size={16} className="text-[var(--muted)]" /> Dates
            {hasDateFilter && <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />}
          </button>
          {hasActiveFilters && (
            <button type="button" onClick={handleClearFilters} className={cx(buttonClass({ variant: 'ghost' }), 'ml-auto')}>
              <X size={14} /> Reset filters
            </button>
          )}
        </div>
        {showDates && (
          <div className="flex flex-wrap items-center gap-2.5">
            <input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setPage(1); }} aria-label="Start date" className={INPUT} />
            <span className="text-[var(--muted)]">to</span>
            <input type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setPage(1); }} aria-label="End date" className={INPUT} />
          </div>
        )}
      </div>

      {/* Table */}
      <Panel className="p-0">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2.5 py-20 text-sm text-[var(--muted)]">
            <RefreshCw className="animate-spin text-[var(--accent)]" size={18} />
            <span>Loading campaigns…</span>
          </div>
        ) : isError ? (
          <div className="p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--neg-soft)] text-[var(--neg)]">
              <AlertTriangle size={24} />
            </div>
            <h3 className="mt-4 font-medium text-base">Failed to load campaigns</h3>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {error instanceof Error ? error.message : 'A network error occurred while retrieving campaign data.'}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className={buttonClass({ variant: 'secondary', size: 'sm', className: 'mt-4 inline-flex items-center gap-1.5' })}
            >
              <RefreshCw size={14} /> Retry
            </button>
          </div>
        ) : campaigns.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No matching campaigns"
              text={hasActiveFilters ? 'Try relaxing the status filter or clearing the date range.' : 'Start with a proposal that forecasts reach, views and engagement before you spend.'}
              action={
                hasActiveFilters ? (
                  <button type="button" onClick={handleClearFilters} className={buttonClass({ size: 'sm' })}>Reset filters</button>
                ) : (
                  <Link href="/campaigns/new" className={buttonClass({ variant: 'primary', size: 'sm' })}>Create first proposal</Link>
                )
              }
            />
          </div>
        ) : (
          <div className={cx('overflow-x-auto transition-opacity', isPlaceholderData && 'opacity-60')}>
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="text-[13px] text-[var(--muted)]">
                  <th className="px-6 py-4 font-normal">Campaign</th>
                  <th className="px-4 py-4 font-normal">Status</th>
                  <th className="px-4 py-4 font-normal">Budget</th>
                  <th className="px-4 py-4 font-normal">Creators</th>
                  <th className="px-4 py-4 font-normal">Progress</th>
                  <th className="px-6 py-4 text-right font-normal"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map((c) => {
                  const isProposal = c.status === 'PROPOSAL';
                  const isActive = c.status === 'ACTIVE';
                  const isCompleted = c.status === 'COMPLETED';
                  const progress = isCompleted ? 100 : c.status === 'STOPPED' ? 45 : isActive ? 65 : c.status === 'APPROVED' ? 15 : 0;
                  const busy = actionLoadingId === c.id;

                  return (
                    <tr
                      key={c.id}
                      onClick={() => router.push(`/campaigns/${c.id}`)}
                      className="cursor-pointer border-t border-[var(--line)] transition-colors hover:bg-[var(--surface-hover)]"
                    >
                      <td className="whitespace-nowrap px-6 py-4">
                        <div className="font-medium">{c.name}</div>
                        <div className="text-xs text-[var(--muted)]">{c.brand_name || 'Internal workspace'}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4"><StatusPill status={c.status as string} /></td>
                      <td className="whitespace-nowrap px-4 py-4 tabular-nums">
                        {getCurrencySymbol(c.currency)}{Number(c.budget).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 tabular-nums">{c.campaign_influencers?.length || 0}</td>
                      <td className="whitespace-nowrap px-4 py-4">
                        {isProposal ? (
                          <span className="text-[13px] text-[var(--muted)]">Awaiting client approval</span>
                        ) : (
                          <div className="flex w-40 items-center gap-3">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-hover)]">
                              <div className={cx('h-full rounded-full', progress === 100 ? 'bg-[var(--pos)]' : 'bg-[var(--accent)]')} style={{ width: `${progress}%` }} />
                            </div>
                            <span className="text-xs tabular-nums text-[var(--muted)]">{progress}%</span>
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        {isProposal ? (
                          <button type="button" onClick={() => router.push(`/campaigns/${c.id}`)} className={buttonClass({ size: 'sm' })}>
                            Review and approve
                          </button>
                        ) : isActive ? (
                          <button type="button" onClick={(e) => handleToggleStatus(e, c)} disabled={busy} className={buttonClass({ size: 'sm' })}>
                            <Square size={12} className="fill-current" /> {busy ? 'Pausing…' : 'Pause'}
                          </button>
                        ) : (
                          <button type="button" onClick={(e) => handleToggleStatus(e, c)} disabled={busy} className={buttonClass({ variant: 'primary', size: 'sm' })}>
                            <Play size={12} className="fill-current" /> {busy ? 'Starting…' : isCompleted || c.status === 'STOPPED' ? 'Restart' : 'Launch'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="flex flex-col items-center justify-between gap-4 border-t border-[var(--line)] px-6 py-4 text-[13px] text-[var(--muted)] sm:flex-row">
          <div>
            Showing <span className="text-[var(--text)]">{totalCount === 0 ? 0 : (page - 1) * pageSize + 1}</span> to{' '}
            <span className="text-[var(--text)]">{Math.min(page * pageSize, totalCount)}</span> of{' '}
            <span className="text-[var(--text)]">{totalCount}</span> campaigns
          </div>
          <div className="flex items-center gap-5">
            <Select value={pageSize} onChange={(v) => { setPageSize(v); setPage(1); }} options={PAGE_SIZES} label="Rows" placement="up" align="right" size="sm" />
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1 || isLoading} className={cx(buttonClass({ variant: 'ghost', size: 'sm' }), 'w-8 px-0')} aria-label="Previous page">
                <ChevronLeft size={16} />
              </button>
              <span className="px-2 tabular-nums text-[var(--text)]">{page} / {totalPages}</span>
              <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages || isLoading} className={cx(buttonClass({ variant: 'ghost', size: 'sm' }), 'w-8 px-0')} aria-label="Next page">
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </Panel>

      {/* Pause confirmation */}
      <Modal isOpen={isStopModalOpen} onClose={closeStopModal} title="Pause live tracking">
        <div className="space-y-5 p-2 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--neg-soft)] text-[var(--neg)]">
            <AlertTriangle size={26} />
          </div>
          <div className="space-y-2">
            <h4 className="text-base font-medium text-[var(--text)]">Pause tracking for &ldquo;{campaignToStop?.name}&rdquo;?</h4>
            <p className="text-[13px] leading-relaxed text-[var(--muted)]">
              Pausing suspends automated polling, net sentiment checks and comment health alerts for this campaign. You can restart it at any time.
            </p>
          </div>
          <div className="flex items-center gap-3 border-t border-[var(--line)] pt-4">
            <button type="button" onClick={closeStopModal} className={cx(buttonClass(), 'flex-1')}>Keep running</button>
            <button type="button" onClick={executeStopCampaign} disabled={actionLoadingId === campaignToStop?.id} className={cx(buttonClass({ variant: 'danger' }), 'flex-1')}>
              {actionLoadingId === campaignToStop?.id ? 'Pausing…' : 'Pause tracking'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
