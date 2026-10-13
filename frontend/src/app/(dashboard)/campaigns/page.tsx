'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
  PlusCircle, 
  Calendar, 
  Search, 
  X, 
  Play, 
  Square, 
  ChevronLeft, 
  ChevronRight,
  RefreshCw,
  AlertTriangle,
  FileText,
  CheckCircle2,
  Sparkles,
  ExternalLink
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { Campaign, PaginatedResponse } from '@/lib/types';
import { getCurrencySymbol } from '@/lib/currency';

export default function CampaignsList() {
  const router = useRouter();
  const { activeWorkspace } = useAuthStore();

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters and Pagination State
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);
  
  // Custom stop modal state
  const [isStopModalOpen, setIsStopModalOpen] = useState(false);
  const [campaignToStop, setCampaignToStop] = useState<Campaign | null>(null);

  // Load Campaigns from server with pagination & filters
  const fetchCampaigns = useCallback(async () => {
    if (!activeWorkspace) return;
    try {
      setIsLoading(true);
      const params: any = {
        workspace_id: activeWorkspace.id,
        page,
        page_size: pageSize,
      };

      if (search.trim()) params.search = search.trim();
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;

      const res = await api.get<PaginatedResponse<Campaign> | Campaign[]>('/campaigns/', { params });

      if (Array.isArray(res)) {
        setCampaigns(res);
        setTotalCount(res.length);
        setTotalPages(1);
      } else {
        setCampaigns(res.results || []);
        setTotalCount(res.count || 0);
        setTotalPages(res.total_pages || 1);
      }
    } catch (err) {
      console.error('Failed to load campaigns:', err);
    } finally {
      setIsLoading(false);
    }
  }, [activeWorkspace, page, pageSize, search, statusFilter, startDate, endDate]);

  useEffect(() => {
    fetchCampaigns();
  }, [fetchCampaigns]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setStatusFilter(e.target.value);
    setPage(1);
  };

  const handleStartDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setStartDate(e.target.value);
    setPage(1);
  };

  const handleEndDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEndDate(e.target.value);
    setPage(1);
  };

  const handleClearFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  // Toggle Stop / Restart / Approve campaign action
  const handleToggleStatus = async (e: React.MouseEvent, campaign: Campaign) => {
    e.stopPropagation(); // prevent row navigation
    
    if (campaign.status === 'PROPOSAL') {
      router.push(`/campaigns/${campaign.id}`);
      return;
    }

    if (campaign.status === 'ACTIVE') {
      setCampaignToStop(campaign);
      setIsStopModalOpen(true);
    } else {
      try {
        setActionLoadingId(campaign.id);
        await api.post(`/campaigns/${campaign.id}/restart/`);
        await fetchCampaigns();
      } catch (err) {
        console.error('Failed to restart/start campaign:', err);
      } finally {
        setActionLoadingId(null);
      }
    }
  };

  const executeStopCampaign = async () => {
    if (!campaignToStop) return;
    try {
      setActionLoadingId(campaignToStop.id);
      setIsStopModalOpen(false);
      await api.post(`/campaigns/${campaignToStop.id}/stop/`);
      await fetchCampaigns();
    } catch (err) {
      console.error('Failed to stop campaign:', err);
    } finally {
      setActionLoadingId(null);
      setCampaignToStop(null);
    }
  };

  const hasActiveFilters = search || statusFilter !== 'ALL' || startDate || endDate;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Header & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-brand-border pb-5">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-2xl font-black text-brand-text tracking-tight">
              Campaign Portfolios
            </h1>
            <span className="bg-purple-500/15 text-purple-400 border border-purple-500/30 text-xxs font-extrabold uppercase px-2.5 py-0.5 rounded-full flex items-center gap-1">
              <Sparkles size={11} className="animate-pulse text-brand-primary" /> Proposal & Execution Road Map
            </span>
          </div>
          <p className="text-sm text-brand-muted font-medium">
            Manage 2-stage client proposals, review estimated impact projections, and track live deliverable ROI.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/campaigns/new">
            <Button className="inline-flex items-center gap-2 bg-gradient-to-r from-brand-primary to-purple-600 hover:from-brand-primary/90 hover:to-purple-600/90 text-white font-extrabold py-2.5 px-5 shadow-md">
              <PlusCircle size={16} />
              Create Campaign Proposal
            </Button>
          </Link>
        </div>
      </div>

      {/* Control Bar: Search & Filters */}
      <div className="flex flex-wrap items-center gap-3 bg-brand-card/60 border border-brand-border p-3.5 rounded-2xl shadow-sm">
        <div className="relative flex-1 min-w-[240px] max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-muted" size={15} />
          <input
            type="text"
            value={search}
            onChange={handleSearchChange}
            placeholder="Search campaigns by name or brand..."
            className="w-full bg-brand-bg border border-brand-border text-brand-text text-xs rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:border-brand-primary font-medium"
          />
        </div>

        <div className="flex items-center gap-2 bg-brand-bg border border-brand-border rounded-xl px-3 py-2 text-xs font-bold text-brand-text">
          <Calendar size={14} className="text-brand-muted" />
          <input
            type="date"
            value={startDate}
            onChange={handleStartDateChange}
            className="bg-transparent text-brand-text outline-none w-[110px] cursor-pointer"
          />
          <span className="text-brand-muted">-</span>
          <input
            type="date"
            value={endDate}
            onChange={handleEndDateChange}
            className="bg-transparent text-brand-text outline-none w-[110px] cursor-pointer"
          />
        </div>

        <select
          value={statusFilter}
          onChange={handleStatusChange}
          className="bg-brand-bg border border-brand-border text-brand-text text-xs font-extrabold rounded-xl px-4 py-2.5 outline-none focus:border-brand-primary appearance-none pr-9 cursor-pointer bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxNiIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IiM4RThBQTciIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cG9seWxpbmUgcG9pbnRzPSI2IDkgMTIgMTUgMTggOSI+PC9wb2x5bGluZT48L3N2Zz4=')] bg-no-repeat bg-[right_10px_center]"
        >
          <option value="ALL">All Stages & Statuses</option>
          <option value="PROPOSAL">Stage 1: Proposal (Pending Approval)</option>
          <option value="APPROVED">Approved for Execution</option>
          <option value="ACTIVE">Stage 2: Live Active Execution</option>
          <option value="STOPPED">Paused / Stopped</option>
          <option value="COMPLETED">Completed Archive</option>
        </select>
        
        {hasActiveFilters && (
          <button
            onClick={handleClearFilters}
            className="text-brand-primary hover:underline text-xs font-bold inline-flex items-center gap-1 ml-auto"
          >
            <X size={13} /> Reset filters
          </button>
        )}
      </div>

      {/* Server-Side Paginated Table */}
      <Card className="p-0 overflow-hidden border-brand-border rounded-2xl shadow-md">
        {isLoading ? (
          <div className="flex items-center justify-center py-20 text-brand-muted font-bold text-sm gap-2.5">
            <RefreshCw className="animate-spin text-brand-primary" size={18} />
            <span>Loading campaign portfolios...</span>
          </div>
        ) : campaigns.length === 0 ? (
          <div className="text-center py-20 px-4 space-y-3">
            <div className="text-base font-extrabold text-brand-text">No matching campaigns found</div>
            <p className="text-xs text-brand-muted max-w-md mx-auto font-medium leading-relaxed">
              {hasActiveFilters ? 'Try relaxing your stage filters or clearing date range criteria.' : 'Start by building a 2-stage campaign proposal with real-time KPI projection estimates.'}
            </p>
            {hasActiveFilters ? (
              <button
                onClick={handleClearFilters}
                className="px-5 py-2.5 bg-brand-border text-brand-text rounded-xl text-xs font-extrabold hover:bg-brand-primary hover:text-white transition-colors shadow-sm"
              >
                Reset All Filters
              </button>
            ) : (
              <Link href="/campaigns/new">
                <Button className="py-2.5 px-6 text-xs font-extrabold bg-brand-primary text-white shadow-md">
                  Create First Proposal
                </Button>
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-brand-border text-brand-muted uppercase tracking-wider text-xxs font-extrabold bg-brand-bg/80">
                  <th className="py-4 px-6 font-medium">Campaign & Brand</th>
                  <th className="py-4 px-4 font-medium">Stage Status</th>
                  <th className="py-4 px-4 font-medium">Budget Allocation</th>
                  <th className="py-4 px-4 font-medium">Roster Creators</th>
                  <th className="py-4 px-4 font-medium">Projected Impact / Progress</th>
                  <th className="py-4 px-6 text-right font-medium">Action & Workflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border/70">
                {campaigns.map((c) => {
                  // Determine stage & styling
                  const isProposal = c.status === 'PROPOSAL';
                  const isApproved = c.status === 'APPROVED';
                  const isActive = c.status === 'ACTIVE';
                  const isCompleted = c.status === 'COMPLETED';

                  let statusBadge = {
                    label: c.status as string,
                    classes: 'bg-brand-border/60 text-brand-muted',
                    icon: null as React.ReactNode
                  };

                  if (isProposal) {
                    statusBadge = { label: 'Stage 1: Proposal', classes: 'bg-purple-500/20 text-purple-300 border border-purple-500/30', icon: <FileText size={11} className="text-purple-400" /> };
                  } else if (isApproved) {
                    statusBadge = { label: 'Approved', classes: 'bg-blue-500/20 text-blue-400 border border-blue-500/30', icon: <CheckCircle2 size={11} className="text-blue-400" /> };
                  } else if (isActive) {
                    statusBadge = { label: 'Stage 2: Live Execution', classes: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30', icon: <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping mr-0.5" /> };
                  } else if (isCompleted) {
                    statusBadge = { label: 'Completed Archive', classes: 'bg-slate-500/20 text-slate-300 border border-slate-500/30', icon: null };
                  } else if (c.status === 'STOPPED') {
                    statusBadge = { label: 'Paused / Stopped', classes: 'bg-rose-500/20 text-rose-400 border border-rose-500/30', icon: <Square size={11} className="fill-current" /> };
                  }

                  const progress = isCompleted ? 100 : c.status === 'STOPPED' ? 45 : isActive ? 65 : isApproved ? 15 : 0;
                  
                  return (
                    <tr
                      key={c.id}
                      onClick={() => router.push(`/campaigns/${c.id}`)}
                      className="hover:bg-brand-card/80 transition-colors cursor-pointer group"
                    >
                      {/* Campaign Name & Brand */}
                      <td className="py-4 px-6 whitespace-nowrap">
                        <div className="font-extrabold text-brand-text text-sm group-hover:text-brand-primary transition-colors">
                          {c.name}
                        </div>
                        <span className="text-xxs font-bold text-brand-muted uppercase tracking-wider block mt-0.5">
                          Brand: <strong className="text-brand-text/80">{c.brand_name || 'Internal Workspace'}</strong>
                        </span>
                      </td>

                      {/* Status Badge */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xxs font-extrabold uppercase tracking-wider shadow-sm ${statusBadge.classes}`}>
                          {statusBadge.icon}
                          {statusBadge.label}
                        </span>
                      </td>

                      {/* Budget */}
                      <td className="py-4 px-4 whitespace-nowrap font-mono text-sm font-black text-brand-text">
                        {getCurrencySymbol(c.currency)}{Number(c.budget).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </td>

                      {/* Creators Count */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-md bg-brand-bg border border-brand-border font-bold text-xs text-brand-text">
                          {c.campaign_influencers?.length || 0} creators
                        </span>
                      </td>

                      {/* Progress / Projections */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        {isProposal ? (
                          <div className="flex flex-col">
                            <span className="text-xxs font-extrabold text-purple-400">Proposal Mode</span>
                            <span className="text-[11px] text-brand-muted font-medium">Pending client approval & PDF signoff</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-3 w-40">
                            <div className="flex-1 h-2 bg-brand-bg rounded-full overflow-hidden border border-brand-border">
                              <div 
                                className={`h-full rounded-full ${progress === 100 ? 'bg-emerald-400' : 'bg-gradient-to-r from-brand-primary to-purple-500'}`} 
                                style={{ width: `${progress}%` }} 
                              />
                            </div>
                            <span className="text-xs font-mono font-bold text-brand-muted">{progress}%</span>
                          </div>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-6 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        {isProposal ? (
                          <button
                            onClick={() => router.push(`/campaigns/${c.id}`)}
                            className="px-3.5 py-1.5 bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 rounded-xl text-xxs font-black tracking-wider uppercase transition-all inline-flex items-center gap-1.5 border border-purple-500/30 shadow-sm"
                          >
                            <FileText size={12} />
                            View Proposal & Approve
                          </button>
                        ) : isActive ? (
                          <button
                            onClick={(e) => handleToggleStatus(e, c)}
                            disabled={actionLoadingId === c.id}
                            className="px-3.5 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-xl text-xxs font-black uppercase tracking-wider transition-all inline-flex items-center gap-1.5 border border-rose-500/20 shadow-sm"
                          >
                            <Square size={12} className="fill-current" />
                            {actionLoadingId === c.id ? 'Stopping...' : 'Pause Tracking'}
                          </button>
                        ) : (
                          <button
                            onClick={(e) => handleToggleStatus(e, c)}
                            disabled={actionLoadingId === c.id}
                            className="px-3.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-xl text-xxs font-black uppercase tracking-wider transition-all inline-flex items-center gap-1.5 border border-emerald-500/20 shadow-sm"
                          >
                            <Play size={12} className="fill-current" />
                            {actionLoadingId === c.id ? 'Starting...' : 'Launch Execution'}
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

        {/* Server-Side Pagination Footer */}
        <div className="px-6 py-4 bg-brand-card border-t border-brand-border flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-bold text-brand-muted">
          <div>
            Showing <span className="text-brand-text">{totalCount === 0 ? 0 : (page - 1) * pageSize + 1}</span> to{' '}
            <span className="text-brand-text">{Math.min(page * pageSize, totalCount)}</span> of{' '}
            <span className="text-brand-text">{totalCount}</span> portfolios
          </div>

          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <span>Rows per page:</span>
              <select
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                className="bg-brand-bg border border-brand-border rounded-lg px-2 py-1 text-xs text-brand-text font-extrabold outline-none cursor-pointer"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1 || isLoading}
                className="p-1.5 rounded-lg text-brand-muted hover:text-brand-text hover:bg-brand-border disabled:opacity-40 transition-colors"
                title="Previous Page"
              >
                <ChevronLeft size={16} />
              </button>

              <span className="px-3 font-extrabold text-brand-text">
                {page} / {totalPages}
              </span>

              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || isLoading}
                className="p-1.5 rounded-lg text-brand-muted hover:text-brand-text hover:bg-brand-border disabled:opacity-40 transition-colors"
                title="Next Page"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* Stop Campaign Confirmation Modal */}
      <Modal
        isOpen={isStopModalOpen}
        onClose={() => { setIsStopModalOpen(false); setCampaignToStop(null); }}
        title="Pause Live Execution Tracking"
      >
        <div className="space-y-5 text-center p-2">
          <div className="w-14 h-14 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-400 shadow-sm">
            <AlertTriangle size={26} />
          </div>
          <div className="space-y-2">
            <h4 className="text-base font-black text-brand-text">Stop tracking for &quot;{campaignToStop?.name}&quot;?</h4>
            <p className="text-xs text-brand-muted leading-relaxed font-medium">
              Pausing execution will temporarily suspend scheduled Celery scrapers, Net Sentiment Lexicon checks, and comment health tracking alerts for this campaign.
            </p>
          </div>
          <div className="flex items-center gap-3 pt-4 border-t border-brand-border">
            <Button
              variant="secondary"
              onClick={() => { setIsStopModalOpen(false); setCampaignToStop(null); }}
              className="flex-1 py-2.5 text-xs font-bold"
            >
              Keep Running
            </Button>
            <Button
              onClick={executeStopCampaign}
              isLoading={actionLoadingId === campaignToStop?.id}
              className="flex-1 py-2.5 text-xs font-extrabold bg-rose-500 hover:bg-rose-600 text-white border-0 shadow-md"
            >
              Confirm Stop Tracking
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
