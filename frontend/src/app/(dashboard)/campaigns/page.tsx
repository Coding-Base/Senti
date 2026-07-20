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
  Users
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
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
    try {
      setActionLoadingId(campaign.id);
      if (campaign.status === 'ACTIVE') {
        await api.post(`/campaigns/${campaign.id}/stop/`);
      } else {
        await api.post(`/campaigns/${campaign.id}/restart/`);
      }
      await fetchCampaigns();
    } catch (err) {
      console.error('Failed to toggle campaign status:', err);
    } finally {
      setActionLoadingId(null);
    }
  };

  const hasActiveFilters = search || statusFilter !== 'ALL' || startDate || endDate;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-text">
            Campaigns
          </h1>
          <p className="text-sm text-brand-muted mt-1">
            Manage performance campaigns, track creator deliverables, and audit ROI sentiment.
          </p>
        </div>
        <Link href="/campaigns/new">
          <Button className="inline-flex items-center gap-2 font-bold py-2.5">
            <PlusCircle size={16} />
            Create Campaign
          </Button>
        </Link>
      </div>

      {/* Control Bar: Search & Filters */}
      <Card className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search Field (5 cols) */}
          <div className="md:col-span-5 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted" size={16} />
            <input
              type="text"
              value={search}
              onChange={handleSearchChange}
              placeholder="Search campaigns, brands, or goals..."
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl pl-9 pr-4 py-2 focus:outline-none focus:border-brand-primary"
            />
            {search && (
              <button 
                onClick={() => { setSearch(''); setPage(1); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-muted hover:text-brand-text"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Status Filter (3 cols) */}
          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={handleStatusChange}
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-brand-primary font-medium"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="STOPPED">Stopped</option>
              <option value="DRAFT">Draft</option>
              <option value="COMPLETED">Completed</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>

          {/* Start Date (2 cols) */}
          <div className="md:col-span-2">
            <input
              type="date"
              value={startDate}
              onChange={handleStartDateChange}
              title="Start Date filter"
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-brand-primary font-medium"
            />
          </div>

          {/* End Date (2 cols) */}
          <div className="md:col-span-2">
            <input
              type="date"
              value={endDate}
              onChange={handleEndDateChange}
              title="End Date filter"
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-brand-primary font-medium"
            />
          </div>
        </div>

        {/* Active Filters bar */}
        {hasActiveFilters && (
          <div className="flex items-center justify-between pt-2 border-t border-brand-border/40 text-xs">
            <div className="flex items-center gap-2 text-brand-muted">
              <Filter size={12} className="text-brand-primary" />
              <span>Filtering active results</span>
            </div>
            <button
              onClick={handleClearFilters}
              className="text-brand-primary hover:underline text-xs font-bold inline-flex items-center gap-1"
            >
              <X size={12} /> Clear all filters
            </button>
          </div>
        )}
      </Card>

      {/* Server-Side Paginated Table */}
      <Card className="p-0 overflow-hidden border-brand-border">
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
                className="px-3 py-1.5 bg-brand-border text-brand-text rounded-lg text-xs font-bold hover:bg-brand-primary hover:text-black transition-colors"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-brand-bg/80 border-b border-brand-border text-brand-muted uppercase tracking-wider text-[10px] font-bold">
                  <th className="py-3 px-4">Campaign & Brand</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Timeline</th>
                  <th className="py-3 px-4 text-right">Budget</th>
                  <th className="py-3 px-4 text-center">Creators</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border/40">
                {campaigns.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => router.push(`/campaigns/${c.id}`)}
                    className="hover:bg-brand-card/60 transition-colors cursor-pointer group"
                  >
                    {/* Campaign & Brand */}
                    <td className="py-3.5 px-4 min-w-[200px]">
                      <div className="font-bold text-brand-text text-sm group-hover:text-brand-primary transition-colors">
                        {c.name}
                      </div>
                      <div className="text-xxs text-brand-muted font-medium mt-0.5">
                        Client: <span className="text-brand-text font-semibold">{c.brand_name || 'Generic'}</span>
                      </div>
                    </td>

                    {/* Status Badge */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        c.status === 'ACTIVE' ? 'bg-brand-primary/10 text-brand-primary border border-brand-primary/20' :
                        c.status === 'STOPPED' ? 'bg-sentiment-neg/10 text-sentiment-neg border border-sentiment-neg/20' :
                        c.status === 'COMPLETED' ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20' :
                        c.status === 'DRAFT' ? 'bg-yellow-500/10 text-yellow-500 border border-yellow-500/20' :
                        'bg-brand-border text-brand-muted'
                      }`}>
                        {c.status}
                      </span>
                    </td>

                    {/* Timeline */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-brand-muted font-medium">
                      <div className="flex items-center gap-1.5">
                        <Calendar size={13} className="text-brand-primary" />
                        <span>{c.start_date} to {c.end_date}</span>
                      </div>
                    </td>

                    {/* Budget */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono font-bold text-brand-text">
                      ${Number(c.budget).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>

                    {/* Creators count */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 bg-brand-bg px-2 py-1 rounded-lg border border-brand-border font-bold text-brand-text text-xxs">
                        <Users size={11} className="text-brand-primary" />
                        {c.campaign_influencers?.length || 0} assigned
                      </span>
                    </td>

                    {/* Quick Stop/Restart Actions */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      {c.status === 'ACTIVE' ? (
                        <button
                          onClick={(e) => handleToggleStatus(e, c)}
                          disabled={actionLoadingId === c.id}
                          className="px-2.5 py-1 bg-sentiment-neg/10 text-sentiment-neg hover:bg-sentiment-neg hover:text-white border border-sentiment-neg/30 rounded-lg text-xxs font-bold transition-all inline-flex items-center gap-1"
                          title="Stop campaign & pause Celery pollers"
                        >
                          <Square size={10} className="fill-current" />
                          {actionLoadingId === c.id ? 'Stopping...' : 'Stop'}
                        </button>
                      ) : (
                        <button
                          onClick={(e) => handleToggleStatus(e, c)}
                          disabled={actionLoadingId === c.id}
                          className="px-2.5 py-1 bg-brand-primary/10 text-brand-primary hover:bg-brand-primary hover:text-black border border-brand-primary/30 rounded-lg text-xxs font-bold transition-all inline-flex items-center gap-1"
                          title="Restart campaign & queue pollers"
                        >
                          <Play size={10} className="fill-current" />
                          {actionLoadingId === c.id ? 'Restarting...' : 'Restart'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Server-Side Pagination Footer */}
        <div className="px-4 py-3 bg-brand-bg/50 border-t border-brand-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-brand-muted">
          <div>
            Showing <span className="font-bold text-brand-text">{totalCount === 0 ? 0 : (page - 1) * pageSize + 1}</span> to{' '}
            <span className="font-bold text-brand-text">{Math.min(page * pageSize, totalCount)}</span> of{' '}
            <span className="font-bold text-brand-text">{totalCount}</span> campaigns
          </div>

          <div className="flex items-center gap-4">
            {/* Page size selector */}
            <div className="flex items-center gap-1.5">
              <span>Per page:</span>
              <select
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                className="bg-brand-card border border-brand-border rounded px-2 py-0.5 text-xs text-brand-text font-bold"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>

            {/* Pagination Controls */}
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1 || isLoading}
                className="p-1.5 bg-brand-card border border-brand-border rounded-lg text-brand-text hover:bg-brand-border disabled:opacity-40 transition-colors"
                title="Previous Page"
              >
                <ChevronLeft size={14} />
              </button>

              <span className="px-2 font-bold text-brand-text">
                Page {page} of {totalPages}
              </span>

              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || isLoading}
                className="p-1.5 bg-brand-card border border-brand-border rounded-lg text-brand-text hover:bg-brand-border disabled:opacity-40 transition-colors"
                title="Next Page"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
