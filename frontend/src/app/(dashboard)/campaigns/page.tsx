'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
  PlusCircle, 
  Calendar, 
  DollarSign, 
  Search, 
  Filter, 
  X, 
  Play, 
  Square, 
  ChevronLeft, 
  ChevronRight,
  RefreshCw,
  Users,
  AlertTriangle
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { Campaign, PaginatedResponse } from '@/lib/types';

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

  // Reset page when filters change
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

  // Toggle Stop / Restart campaign action
  const handleToggleStatus = async (e: React.MouseEvent, campaign: Campaign) => {
    e.stopPropagation(); // prevent row navigation
    if (campaign.status === 'ACTIVE') {
      setCampaignToStop(campaign);
      setIsStopModalOpen(true);
    } else {
      try {
        setActionLoadingId(campaign.id);
        await api.post(`/campaigns/${campaign.id}/restart/`);
        await fetchCampaigns();
      } catch (err) {
        console.error('Failed to restart campaign:', err);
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
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-text mb-1">
            Active Campaigns
          </h1>
          <p className="text-sm text-brand-muted">
            Manage performance campaigns, track creator deliverables, and audit ROI sentiment.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/campaigns/new">
            <Button className="inline-flex items-center gap-2 font-semibold py-2.5">
              <PlusCircle size={16} />
              Create Campaign
            </Button>
          </Link>
        </div>
      </div>

      {/* Control Bar: Search & Filters */}
      <div className="flex flex-wrap items-center gap-4 py-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted" size={16} />
          <input
            type="text"
            value={search}
            onChange={handleSearchChange}
            placeholder="Search campaigns..."
            className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg pl-9 pr-4 py-2.5 focus:outline-none focus:border-brand-primary"
          />
        </div>

        <div className="flex items-center gap-2 bg-brand-bg border border-brand-border rounded-lg px-3 py-2.5 text-sm">
          <Calendar size={14} className="text-brand-muted" />
          <input
            type="date"
            value={startDate}
            onChange={handleStartDateChange}
            className="bg-transparent text-brand-text outline-none w-[110px]"
          />
          <span className="text-brand-muted">-</span>
          <input
            type="date"
            value={endDate}
            onChange={handleEndDateChange}
            className="bg-transparent text-brand-text outline-none w-[110px]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={handleStatusChange}
          className="bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2.5 outline-none focus:border-brand-primary appearance-none pr-8 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxNiIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IiM4RThBQTciIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cG9seWxpbmUgcG9pbnRzPSI2IDkgMTIgMTUgMTggOSI+PC9wb2x5bGluZT48L3N2Zz4=')] bg-no-repeat bg-[right_8px_center]"
        >
          <option value="ALL">Sort by</option>
          <option value="ACTIVE">Active</option>
          <option value="STOPPED">Stopped</option>
          <option value="COMPLETED">Completed</option>
        </select>
        
        {hasActiveFilters && (
          <button
            onClick={handleClearFilters}
            className="text-brand-primary hover:underline text-xs font-semibold inline-flex items-center gap-1 ml-auto"
          >
            <X size={12} /> Clear filters
          </button>
        )}
      </div>

      {/* Server-Side Paginated Table */}
      <Card className="p-0 overflow-hidden border-brand-border rounded-2xl">
        {isLoading ? (
          <div className="flex items-center justify-center py-16 text-brand-muted gap-2">
            <RefreshCw className="animate-spin text-brand-primary" size={18} />
            <span>Loading campaigns table...</span>
          </div>
        ) : campaigns.length === 0 ? (
          <div className="text-center py-16 px-4 space-y-3">
            <div className="text-sm font-semibold text-brand-text">No campaigns found</div>
            <p className="text-xs text-brand-muted max-w-md mx-auto">
              {hasActiveFilters ? 'Try adjusting your search query or date range filters.' : 'Create your first performance campaign to begin tracking deliverables.'}
            </p>
            {hasActiveFilters && (
              <button
                onClick={handleClearFilters}
                className="px-4 py-2 bg-brand-border text-brand-text rounded-lg text-xs font-bold hover:bg-brand-primary hover:text-white transition-colors"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-brand-border text-brand-muted uppercase tracking-wider text-[10px] font-bold bg-brand-bg/50">
                  <th className="py-4 px-6 font-medium">Name</th>
                  <th className="py-4 px-4 font-medium">Campaign ID</th>
                  <th className="py-4 px-4 font-medium">Brand</th>
                  <th className="py-4 px-4 font-medium">Amount</th>
                  <th className="py-4 px-4 font-medium">Creators</th>
                  <th className="py-4 px-4 font-medium">Status</th>
                  <th className="py-4 px-4 font-medium">Progress</th>
                  <th className="py-4 px-4 text-center font-medium">Next actions</th>
                  <th className="py-4 px-4 text-center font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {campaigns.map((c) => {
                  // Mock progress for now
                  const progress = c.status === 'COMPLETED' ? 100 : c.status === 'STOPPED' ? 45 : 78;
                  
                  return (
                  <tr
                    key={c.id}
                    onClick={() => router.push(`/campaigns/${c.id}`)}
                    className="hover:bg-brand-bg/60 transition-colors cursor-pointer group"
                  >
                    {/* Name */}
                    <td className="py-4 px-6 whitespace-nowrap">
                      <div className="font-semibold text-brand-text group-hover:text-brand-primary transition-colors">
                        {c.name}
                      </div>
                    </td>

                    {/* Campaign ID */}
                    <td className="py-4 px-4 whitespace-nowrap text-brand-muted font-mono">
                      #{c.id.toString().padStart(4, '0')}
                    </td>

                    {/* Brand */}
                    <td className="py-4 px-4 whitespace-nowrap text-brand-text font-medium">
                      {c.brand_name || 'Internal'}
                    </td>

                    {/* Amount */}
                    <td className="py-4 px-4 whitespace-nowrap font-bold text-brand-text">
                      ${Number(c.budget).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </td>

                    {/* Creators */}
                    <td className="py-4 px-4 whitespace-nowrap text-brand-text font-medium">
                      {c.campaign_influencers?.length || 0}
                    </td>

                    {/* Status Badge */}
                    <td className="py-4 px-4 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold ${
                        c.status === 'ACTIVE' ? 'bg-[#064E3B] text-[#34D399]' :
                        c.status === 'STOPPED' ? 'bg-red-500/20 text-red-400' :
                        c.status === 'COMPLETED' ? 'bg-blue-500/20 text-blue-400' :
                        c.status === 'DRAFT' ? 'bg-yellow-500/20 text-yellow-500' :
                        'bg-brand-border text-brand-muted'
                      }`}>
                        {c.status === 'ACTIVE' && <div className="w-1.5 h-1.5 rounded-full bg-[#34D399]" />}
                        {c.status}
                      </span>
                    </td>

                    {/* Progress */}
                    <td className="py-4 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-24 h-1.5 bg-brand-bg rounded-full overflow-hidden border border-brand-border">
                          <div 
                            className={`h-full rounded-full ${progress === 100 ? 'bg-[#34D399]' : 'bg-brand-primary'}`} 
                            style={{ width: `${progress}%` }} 
                          />
                        </div>
                        <span className="text-xs text-brand-muted">{progress}%</span>
                      </div>
                    </td>

                    {/* Next Actions */}
                    <td className="py-4 px-4 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      {c.status === 'ACTIVE' ? (
                        <button
                          onClick={(e) => handleToggleStatus(e, c)}
                          disabled={actionLoadingId === c.id}
                          className="px-3 py-1 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded text-xs font-semibold transition-all inline-flex items-center gap-1.5 border border-transparent hover:border-red-500/20"
                        >
                          <Square size={12} className="fill-current" />
                          {actionLoadingId === c.id ? 'Stopping...' : 'Stop'}
                        </button>
                      ) : (
                        <button
                          onClick={(e) => handleToggleStatus(e, c)}
                          disabled={actionLoadingId === c.id}
                          className="px-3 py-1 bg-brand-primary/10 hover:bg-brand-primary/20 text-brand-primary rounded text-xs font-semibold transition-all inline-flex items-center gap-1.5 border border-transparent hover:border-brand-primary/20"
                        >
                          <Play size={12} className="fill-current" />
                          {actionLoadingId === c.id ? 'Restarting...' : 'Restart'}
                        </button>
                      )}
                    </td>

                    {/* Details */}
                    <td className="py-4 px-4 text-center whitespace-nowrap">
                      <button className="text-brand-muted hover:text-brand-text p-1 transition-colors">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="1"></circle><circle cx="19" cy="12" r="1"></circle><circle cx="5" cy="12" r="1"></circle></svg>
                      </button>
                    </td>
                  </tr>
                );
              })}
              </tbody>
            </table>
          </div>
        )}

        {/* Server-Side Pagination Footer */}
        <div className="px-6 py-4 bg-brand-card border-t border-brand-border flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-brand-muted">
          <div>
            Showing <span className="font-bold text-brand-text">{totalCount === 0 ? 0 : (page - 1) * pageSize + 1}</span> to{' '}
            <span className="font-bold text-brand-text">{Math.min(page * pageSize, totalCount)}</span> of{' '}
            <span className="font-bold text-brand-text">{totalCount}</span> entries
          </div>

          <div className="flex items-center gap-6">
            {/* Page size selector */}
            <div className="flex items-center gap-2">
              <span>Rows per page:</span>
              <select
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                className="bg-brand-bg border border-brand-border rounded-md px-2 py-1 text-sm text-brand-text font-medium outline-none"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>

            {/* Pagination Controls */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1 || isLoading}
                className="p-1.5 rounded-lg text-brand-muted hover:text-brand-text hover:bg-brand-border disabled:opacity-40 transition-colors"
                title="Previous Page"
              >
                <ChevronLeft size={16} />
              </button>

              <span className="px-2 font-medium text-brand-text">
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
        title="Stop Campaign"
      >
        <div className="space-y-4 text-center">
          <div className="w-12 h-12 rounded-full bg-sentiment-neg/10 flex items-center justify-center mx-auto text-sentiment-neg">
            <AlertTriangle size={24} />
          </div>
          <div className="space-y-2">
            <h4 className="text-sm font-bold text-brand-text">Are you sure you want to stop this campaign?</h4>
            <p className="text-xs text-brand-muted leading-relaxed">
              Stopping the campaign <strong>&quot;{campaignToStop?.name}&quot;</strong> will pause all automated background scraper runs, sentiment audits, and comment health tracking alerts.
            </p>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <Button
              variant="secondary"
              onClick={() => { setIsStopModalOpen(false); setCampaignToStop(null); }}
              className="flex-1 py-2 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              onClick={executeStopCampaign}
              isLoading={actionLoadingId === campaignToStop?.id}
              className="flex-1 py-2 text-xs font-bold bg-sentiment-neg hover:bg-red-700 text-white border-0"
            >
              Stop Campaign
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
