'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  ChevronLeft, 
  PlusCircle, 
  Calendar, 
  DollarSign, 
  ExternalLink as LinkIcon,
  TrendingUp, 
  Trash2,
  StopCircle,
  PlayCircle,
  Download,
  AlertTriangle,
  Play,
  Square,
  Activity,
  MessageSquare,
  CheckCircle,
  XCircle,
  Clock,
  Cpu,
  RefreshCw,
  MoreVertical,
  ChevronDown,
  Layers,
  BarChart3,
  Users
} from 'lucide-react';
import Image from 'next/image';
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { Card } from '@/components/ui/Card';
import { ChartWrapper } from '@/components/charts/ChartWrapper';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { api, BASE_URL } from '@/lib/api';
import { 
  Campaign, 
  TrackedPost, 
  Influencer, 
  CampaignInfluencer,
  CampaignComment,
  CampaignAnalyticsData 
} from '@/lib/types';
import { useAuthStore } from '@/stores/authStore';

const SENTIMENT_COLORS = ['#10B981', '#64748B', '#EF4444'];
const ENGAGEMENT_COLORS = ['#8B5CF6', '#A78BFA', '#10B981', '#3B82F6'];

const chartTooltipStyle = {
  contentStyle: {
    backgroundColor: '#0E0D1B',
    border: '1px solid #1B182F',
    borderRadius: '8px',
    fontSize: '12px',
    color: '#F5F3FF',
  },
  itemStyle: { color: '#F5F3FF' },
  labelStyle: { color: '#8E8AA7', fontWeight: 700 },
};

export default function CampaignDetail() {
  const { id } = useParams();
  const router = useRouter();
  const { token, activeWorkspace } = useAuthStore();

  const [activeTab, setActiveTab] = useState<'overview' | 'analytics'>('overview');

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [workspaceInfluencers, setWorkspaceInfluencers] = useState<Influencer[]>([]);
  const [recentComments, setRecentComments] = useState<CampaignComment[]>([]);
  const [analyticsData, setAnalyticsData] = useState<CampaignAnalyticsData | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  // Link capture modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isStopConfirmOpen, setIsStopConfirmOpen] = useState(false);
  const [campaignInfId, setCampaignInfId] = useState('');
  const [postUrl, setPostUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Comparison benchmark data
  const [selectedPostIdForCompare, setSelectedPostIdForCompare] = useState<number | null>(null);
  const [comparisonData, setComparisonData] = useState<any | null>(null);
  const [isLoadingCompare, setIsLoadingCompare] = useState(false);
  const [isCompilingReport, setIsCompilingReport] = useState(false);

  // Fetch campaign details, recent comments, and workspace roster
  const loadCampaign = async () => {
    try {
      setIsLoading(true);
      const data = await api.get<Campaign>(`/campaigns/${id}/`);
      setCampaign(data);

      const wsId = data.workspace || activeWorkspace?.id;
      if (wsId) {
        try {
          const infs = await api.get<any>('/influencers/', {
            params: { workspace_id: wsId }
          });
          setWorkspaceInfluencers(Array.isArray(infs) ? infs : (infs.results || []));
        } catch (e) {
          console.error('Failed to load workspace influencers:', e);
        }
      }

      // Load recent comments
      try {
        const comments = await api.get<CampaignComment[]>(`/campaigns/${id}/recent_comments/`);
        setRecentComments(comments);
      } catch (e) {
        console.error('Failed to load recent comments:', e);
      }

    } catch (err) {
      console.error('Failed to load campaign:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch campaign analytics
  const loadCampaignAnalytics = async () => {
    try {
      setIsLoadingAnalytics(true);
      const data = await api.get<CampaignAnalyticsData>(`/campaigns/${id}/analytics/`);
      setAnalyticsData(data);
    } catch (err) {
      console.error('Failed to load campaign analytics:', err);
    } finally {
      setIsLoadingAnalytics(false);
    }
  };

  useEffect(() => {
    loadCampaign();
  }, [id, activeWorkspace?.id]);

  useEffect(() => {
    if (activeTab === 'analytics') {
      loadCampaignAnalytics();
    }
  }, [activeTab, id]);

  // Compute available creator options (assigned campaign influencers + roster influencers)
  const creatorOptions = useMemo(() => {
    const assignedIds = new Set<number>();
    const options: { 
      id: string; 
      name: string; 
      isAssigned: boolean; 
      campaignInfId?: number; 
      influencerId?: number 
    }[] = [];

    if (campaign && campaign.campaign_influencers) {
      campaign.campaign_influencers.forEach(ci => {
        if (ci && ci.influencer) {
          assignedIds.add(ci.influencer.id);
          options.push({
            id: `ci_${ci.id}`,
            name: `${ci.influencer.display_name} (Assigned - fee: $${ci.fee})`,
            isAssigned: true,
            campaignInfId: ci.id
          });
        }
      });
    }

    workspaceInfluencers.forEach(inf => {
      if (!assignedIds.has(inf.id)) {
        options.push({
          id: `inf_${inf.id}`,
          name: `${inf.display_name} (Roster - Assign & capture)`,
          isAssigned: false,
          influencerId: inf.id
        });
      }
    });

    return options;
  }, [campaign, workspaceInfluencers]);

  // Auto-select first creator option when modal opens if none selected
  useEffect(() => {
    if (isModalOpen && !campaignInfId && creatorOptions.length > 0) {
      setCampaignInfId(creatorOptions[0].id);
    }
  }, [isModalOpen, creatorOptions]);

  // Load comparison data when selected post changes
  useEffect(() => {
    async function loadComparison() {
      if (!selectedPostIdForCompare) return;
      try {
        setIsLoadingCompare(true);
        const data = await api.get<any>(`/campaigns/compare-post/${selectedPostIdForCompare}/`);
        setComparisonData(data);
      } catch (err) {
        console.error('Failed to load comparison benchmarks:', err);
        setComparisonData(null);
      } finally {
        setIsLoadingCompare(false);
      }
    }
    loadComparison();
  }, [selectedPostIdForCompare]);

  // Toggle Stop / Restart campaign
  const handleToggleCampaignStatus = async () => {
    if (!campaign) return;
    if (campaign.status === 'ACTIVE') {
      setIsStopConfirmOpen(true);
    } else {
      try {
        setIsTogglingStatus(true);
        await api.post(`/campaigns/${id}/restart/`);
        await loadCampaign();
        if (activeTab === 'analytics') {
          await loadCampaignAnalytics();
        }
      } catch (err) {
        console.error('Failed restarting campaign:', err);
      } finally {
        setIsTogglingStatus(false);
      }
    }
  };

  const executeStopCampaign = async () => {
    if (!campaign) return;
    try {
      setIsTogglingStatus(true);
      setIsStopConfirmOpen(false);
      await api.post(`/campaigns/${id}/stop/`);
      await loadCampaign();
      if (activeTab === 'analytics') {
        await loadCampaignAnalytics();
      }
    } catch (err) {
      console.error('Failed stopping campaign:', err);
    } finally {
      setIsTogglingStatus(false);
    }
  };

  // Link capture handler
  const handleCaptureLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignInfId) {
      setErrorMsg('Please select a creator.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      let targetCampaignInfId: number;

      const selected = creatorOptions.find(o => o.id === campaignInfId);
      if (!selected) {
        throw new Error('Please select a valid creator.');
      }

      if (selected.isAssigned && selected.campaignInfId) {
        targetCampaignInfId = selected.campaignInfId;
      } else if (selected.influencerId) {
        // Automatically assign influencer to campaign first
        const added = await api.post<CampaignInfluencer>(`/campaigns/${id}/add_influencer/`, {
          influencer_id: selected.influencerId,
          fee: 0.0
        });
        targetCampaignInfId = added.id;
      } else {
        throw new Error('Invalid creator selected.');
      }

      await api.post(`/campaigns/${id}/capture_link/`, {
        campaign_influencer_id: targetCampaignInfId,
        post_url: postUrl
      });

      setPostUrl('');
      setCampaignInfId('');
      setIsModalOpen(false);
      
      // Reload campaign data
      await loadCampaign();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to capture post URL.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Trigger PDF Report Download
  const handleDownloadPDF = async () => {
    try {
      setIsCompilingReport(true);
      const report = await api.post<{id: number}>('/reports/', {
        campaign_id: Number(id)
      });
      
      if (report && report.id) {
        let attempts = 0;
        const maxAttempts = 30;
        const pollInterval = setInterval(async () => {
          attempts++;
          try {
            const statusRes = await api.get<{status: string}>(`/reports/${report.id}/status/`);
            if (statusRes.status === 'COMPLETED') {
              clearInterval(pollInterval);
              setIsCompilingReport(false);
              window.open(`${BASE_URL}/reports/${report.id}/download/?token=${token || ''}`, '_blank');
            } else if (statusRes.status === 'FAILED' || attempts >= maxAttempts) {
              clearInterval(pollInterval);
              setIsCompilingReport(false);
              alert('PDF compilation failed. System-wide HTML backup of report is available on the Reports page.');
            }
          } catch (e) {
            clearInterval(pollInterval);
            setIsCompilingReport(false);
            alert('Failed checking report compile status.');
          }
        }, 1000);
      }
    } catch (err) {
      console.error('Failed to compile PDF report:', err);
      setIsCompilingReport(false);
      alert('PDF compilation failed. Report HTML backup remains available in server logs.');
    }
  };

  if (isLoading && !campaign) {
    return (
      <div className="flex items-center justify-center py-20 text-brand-muted gap-2">
        <RefreshCw className="animate-spin text-brand-primary" size={18} />
        <span>Loading campaign details...</span>
      </div>
    );
  }

  if (!campaign) return null;

  // Compile all tracked posts across influencers
  const allPosts: (TrackedPost & { creator_name: string })[] = [];
  campaign.campaign_influencers.forEach(ci => {
    if (ci && ci.tracked_posts) {
      ci.tracked_posts.forEach(p => {
        allPosts.push({
          ...p,
          creator_name: ci.influencer.display_name
        });
      });
    }
  });

  // Calculate sentiment totals
  let totalPos = 0;
  let totalNeu = 0;
  let totalNeg = 0;
  allPosts.forEach(p => {
    totalPos += p.sentiment_positive;
    totalNeu += p.sentiment_neutral;
    totalNeg += p.sentiment_negative;
  });

  const totalSentiment = totalPos + totalNeu + totalNeg;
  const sentimentPieData = [
    { name: 'Positive', value: totalPos },
    { name: 'Neutral', value: totalNeu },
    { name: 'Negative', value: totalNeg },
  ];

  // Calculate engagement totals
  let totalViews = 0;
  let totalLikes = 0;
  let totalComments = 0;
  let totalShares = 0;
  allPosts.forEach(p => {
    totalViews += p.views;
    totalLikes += p.likes;
    totalComments += p.comments_count;
    totalShares += p.shares;
  });

  const engagementBarData = [
    { name: 'Views', value: totalViews },
    { name: 'Likes', value: totalLikes },
    { name: 'Comments', value: totalComments },
    { name: 'Shares', value: totalShares },
  ];

  const hasSentiment = totalSentiment > 0;
  const hasEngagement = totalViews > 0 || totalLikes > 0 || totalComments > 0;

  return (
    <div className="space-y-8">
      {/* Back button */}
      <div>
        <Link 
          href="/campaigns" 
          className="text-xs font-bold text-brand-muted hover:text-brand-text inline-flex items-center gap-1 transition-colors"
        >
          <ChevronLeft size={14} /> Back to Campaigns
        </Link>
      </div>

      {/* Header bar with controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-brand-text">{campaign.name}</h1>
            <span className={`px-2.5 py-0.5 rounded-full text-xxs font-black uppercase tracking-wider flex items-center gap-1.5 ${
              campaign.status === 'ACTIVE' ? 'bg-[#064E3B] text-[#34D399]' :
              campaign.status === 'STOPPED' ? 'bg-red-500/20 text-red-400' :
              campaign.status === 'COMPLETED' ? 'bg-blue-500/20 text-blue-400' :
              'bg-[#334155] text-slate-300'
            }`}>
              {campaign.status === 'ACTIVE' && <div className="w-1.5 h-1.5 rounded-full bg-[#34D399]" />}
              {campaign.status}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-brand-muted">
            <span className="flex items-center gap-1"><Calendar size={14} className="text-brand-muted" /> {campaign.start_date} to {campaign.end_date}</span>
            <span className="flex items-center gap-1"><DollarSign size={14} className="text-brand-muted" /> Budget: ${Number(campaign.budget).toLocaleString()}</span>
            <span className="flex items-center gap-1"><Users size={14} className="text-brand-muted" /> Client: {campaign.brand_name || 'Generic'}</span>
          </div>
        </div>

        {/* Campaign Control Buttons */}
        <div className="flex flex-wrap gap-2.5">
          {/* Stop / Restart Button */}
          {campaign.status === 'ACTIVE' ? (
            <Button
              variant="secondary"
              onClick={handleToggleCampaignStatus}
              isLoading={isTogglingStatus}
              className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border-red-500/20 hover:border-red-500/30 font-semibold inline-flex items-center gap-2"
            >
              <Square size={14} className="fill-current" /> Stop Campaign
            </Button>
          ) : (
            <Button
              variant="secondary"
              onClick={handleToggleCampaignStatus}
              isLoading={isTogglingStatus}
              className="bg-brand-primary/10 hover:bg-brand-primary/20 text-brand-primary border-brand-primary/20 hover:border-brand-primary/30 font-semibold inline-flex items-center gap-2"
            >
              <Play size={14} className="fill-current" /> Restart Campaign
            </Button>
          )}

          <Button 
            variant="secondary"
            onClick={handleDownloadPDF}
            isLoading={isCompilingReport}
            disabled={isCompilingReport}
            className="bg-brand-bg hover:bg-brand-border text-brand-text border-brand-border font-semibold inline-flex items-center gap-2"
          >
            <Download size={14} /> {isCompilingReport ? 'Compiling...' : 'Download Report'}
          </Button>

          <Button 
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 font-semibold bg-brand-primary hover:bg-[#7c3aed] text-white border-0"
          >
            <PlusCircle size={16} /> Capture Post Link
          </Button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-brand-border flex gap-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('overview')}
          className={`pb-3 border-b-2 transition-colors relative cursor-pointer ${
            activeTab === 'overview'
            ? 'border-brand-primary text-brand-text'
            : 'border-transparent text-brand-muted hover:text-brand-text hover:border-brand-primary/30'
          }`}
        >
          Overview & Deliverables
        </button>

        <button
          onClick={() => setActiveTab('analytics')}
          className={`pb-3 border-b-2 transition-colors relative cursor-pointer ${
            activeTab === 'analytics'
            ? 'border-brand-primary text-brand-text'
            : 'border-transparent text-brand-muted hover:text-brand-text hover:border-brand-primary/30'
          }`}
        >
          Campaign Analytics
        </button>
      </div>

      {/* TAB 1: OVERVIEW & DELIVERABLES */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          {/* Executive Summary stats grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="bg-brand-card border border-brand-border p-5 space-y-2">
              <span className="text-xs font-bold text-brand-muted uppercase tracking-wider">Total Budget</span>
              <span className="text-3xl font-bold text-brand-text block">
                ${Number(campaign.budget).toLocaleString()}
              </span>
              <span className="text-xs text-brand-muted block">Client budget cap</span>
            </Card>

            <Card className="bg-brand-card border border-brand-border p-5 space-y-2">
              <span className="text-sm text-brand-muted font-medium block">
                Tracked Deliverables
              </span>
              <span className="text-3xl font-bold text-white block">
                {allPosts.length}
              </span>
              <span className="text-xs text-brand-muted block">Live posts audited</span>
            </Card>

            <Card className="bg-brand-card border border-brand-border p-5 space-y-2">
              <span className="text-sm text-brand-muted font-medium block">
                Audited Impressions
              </span>
              <span className="text-3xl font-bold text-white block">
                {totalViews.toLocaleString()}
              </span>
              <span className="text-xs text-brand-muted block">Total views across platforms</span>
            </Card>

            <Card className="bg-brand-card border border-brand-border p-5 space-y-2">
              <span className="text-sm text-brand-muted font-medium block">
                Positive Sentiment Ratio
              </span>
              <span className="text-3xl font-bold text-[#34D399] block">
                {totalSentiment > 0 ? Math.round((totalPos / totalSentiment) * 100) : 0}%
              </span>
              <span className="text-xs text-brand-muted block">{totalPos.toLocaleString()} positive comments</span>
            </Card>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Sentiment Distribution Pie */}
            <ChartWrapper
              title="Audited Comments Sentiment"
              subtitle={hasSentiment ? 'NLP Breakdown across all campaign posts' : 'Sample data — capture posts to populate'}
              height={300}
            >
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={sentimentPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={65}
                    outerRadius={110}
                    paddingAngle={4}
                    dataKey="value"
                    stroke="#0E0D1B"
                    strokeWidth={2}
                  >
                    {sentimentPieData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={SENTIMENT_COLORS[index % SENTIMENT_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip {...chartTooltipStyle} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', color: '#8E8AA7' }} />
                </PieChart>
              </ResponsiveContainer>
            </ChartWrapper>

            {/* Engagement Overview Bar Chart */}
            <ChartWrapper
              title="Engagement Breakdown"
              subtitle={hasEngagement ? 'Totals across all tracked posts' : 'Sample data — capture posts to populate'}
              height={300}
            >
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={engagementBarData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1B182F" />
                  <XAxis dataKey="name" tick={{ fill: '#8E8AA7', fontSize: 11 }} axisLine={{ stroke: '#1B182F' }} />
                  <YAxis tick={{ fill: '#8E8AA7', fontSize: 11 }} axisLine={{ stroke: '#1B182F' }} />
                  <Tooltip {...chartTooltipStyle} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} name="Total">
                    {engagementBarData.map((_, index) => (
                      <Cell key={`bar-${index}`} fill={ENGAGEMENT_COLORS[index % ENGAGEMENT_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartWrapper>
          </div>

          {/* Deliverables grid table */}
          <Card className="p-0 overflow-hidden bg-brand-card border border-brand-border rounded-2xl">
            <div className="p-5 border-b border-brand-border">
              <h3 className="text-sm font-bold text-brand-text">
                Tracked Sponsored Posts
              </h3>
            </div>

            {allPosts.length === 0 ? (
              <div className="text-center py-8 text-brand-muted text-sm">
                No sponsored posts tracked yet. Click &quot;Capture Post Link&quot; to start auditing views and comments sentiment!
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-brand-border text-brand-muted uppercase tracking-wider text-[10px] font-bold bg-brand-bg/50">
                      <th className="py-4 px-6 font-medium">Creator</th>
                      <th className="py-4 px-4 font-medium">Platform</th>
                      <th className="py-4 px-4 font-medium">Post Link</th>
                      <th className="py-4 px-4 font-medium text-right">Views</th>
                      <th className="py-4 px-4 font-medium text-right">Likes</th>
                      <th className="py-4 px-4 font-medium text-right">Comments</th>
                      <th className="py-4 px-4 font-medium text-right">Sentiment (Pos/Neg)</th>
                      <th className="py-4 px-6 font-medium text-center">Benchmarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {allPosts.map((p) => {
                      const totalSent = p.sentiment_positive + p.sentiment_negative;
                      const posPct = totalSent > 0 ? Math.round((p.sentiment_positive / totalSent) * 100) : 0;
                      
                      return (
                        <tr key={p.id} className="hover:bg-white/[0.02] transition-colors">
                          <td className="py-4 px-6 font-semibold text-brand-text whitespace-nowrap">{p.creator_name}</td>
                          <td className="py-4 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold uppercase bg-brand-bg border border-brand-border">
                              {p.platform === 'IG' ? (
                                <><Image src="/instagram.png" alt="IG" width={14} height={14} /> Instagram</>
                              ) : p.platform === 'TT' ? (
                                <><Image src="/tiktok.png" alt="TT" width={14} height={14} /> TikTok</>
                              ) : (
                                <><Image src="/twitter.png" alt="X" width={14} height={14} /> {p.platform}</>
                              )}
                            </span>
                          </td>
                          <td className="py-4 px-4 whitespace-nowrap">
                            <a 
                              href={p.post_url} 
                              target="_blank" 
                              rel="noreferrer" 
                              className="px-3 py-1.5 bg-brand-bg hover:bg-brand-border text-brand-text border border-brand-border rounded font-semibold text-xs transition-colors"
                            >
                              View Post <LinkIcon size={14} />
                            </a>
                          </td>
                          <td className="py-4 px-4 text-right font-bold text-brand-text whitespace-nowrap">{p.views.toLocaleString()}</td>
                          <td className="py-4 px-4 text-right text-brand-muted whitespace-nowrap">{p.likes.toLocaleString()}</td>
                          <td className="py-4 px-4 text-right text-brand-muted whitespace-nowrap">{p.comments_count.toLocaleString()}</td>
                          <td className="py-4 px-4 text-right font-bold whitespace-nowrap">
                            <span className="text-[#34D399]">{posPct}% Pos</span> /{' '}
                            <span className="text-red-400">{totalSent > 0 ? 100 - posPct : 0}% Neg</span>
                          </td>
                          <td className="py-4 px-6 text-center whitespace-nowrap">
                            <button
                              onClick={() => setSelectedPostIdForCompare(p.id)}
                              className="px-3 py-1.5 bg-brand-bg hover:bg-brand-border text-brand-text border border-brand-border rounded font-semibold text-xs transition-colors"
                            >
                              Compare
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Benchmark comparison drawer */}
          {selectedPostIdForCompare && (
            <Card className="bg-brand-card border border-brand-primary/30 p-5 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-bold text-brand-text flex items-center gap-2">
                   Sponsored post vs. Organic baseline benchmarks
                </h3>
                <button 
                  onClick={() => setSelectedPostIdForCompare(null)}
                  className="text-sm font-medium text-red-400 hover:text-red-300 transition-colors"
                >
                  Close Comparison
                </button>
              </div>

              {isLoadingCompare ? (
                <div className="text-center py-6 text-brand-muted text-sm">Loading baseline data...</div>
              ) : comparisonData ? (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                    <div className="p-4 bg-brand-bg rounded-xl border border-brand-border">
                      <div className="text-xs text-brand-muted font-medium mb-1">Views comparison</div>
                      <div className="text-2xl font-bold text-brand-text">
                        {comparisonData.benchmarks.avg_views ? comparisonData.benchmarks.avg_views.toLocaleString() : '0'} <span className="text-sm text-brand-muted font-normal">(avg)</span>
                      </div>
                      <div className={`text-sm font-semibold mt-2 ${comparisonData.views_diff_pct >= 0 ? 'text-sentiment-pos' : 'text-sentiment-neg'}`}>
                        {comparisonData.views_diff_pct >= 0 ? '+' : ''}{comparisonData.views_diff_pct}% vs baseline
                      </div>
                    </div>

                    <div className="p-4 bg-[#1A1625] rounded-xl border border-white/5">
                      <div className="text-xs text-brand-muted font-medium mb-1">Likes comparison</div>
                      <div className="text-2xl font-bold text-white">
                        {comparisonData.benchmarks.avg_likes ? comparisonData.benchmarks.avg_likes.toLocaleString() : '0'} <span className="text-sm text-brand-muted font-normal">(avg)</span>
                      </div>
                      <div className={`text-sm font-semibold mt-2 ${comparisonData.likes_diff_pct >= 0 ? 'text-[#34D399]' : 'text-red-400'}`}>
                        {comparisonData.likes_diff_pct >= 0 ? '+' : ''}{comparisonData.likes_diff_pct}% vs baseline
                      </div>
                    </div>

                    <div className="p-4 bg-brand-bg rounded-xl border border-brand-border">
                      <div className="text-xs text-brand-muted font-medium mb-1">Engagement comparison</div>
                      <div className="text-2xl font-bold text-brand-text">
                        {comparisonData.benchmarks.avg_engagement_total ? comparisonData.benchmarks.avg_engagement_total.toLocaleString() : '0.00'} <span className="text-sm text-brand-muted font-normal">(avg)</span>
                      </div>
                      <div className={`text-sm font-semibold mt-2 ${comparisonData.engagement_diff_pct >= 0 ? 'text-[#34D399]' : 'text-red-400'}`}>
                        {comparisonData.engagement_diff_pct >= 0 ? '+' : ''}{comparisonData.engagement_diff_pct}% vs baseline
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-sm text-brand-muted text-center py-4">No organic benchmark baseline available for comparison.</div>
              )}
            </Card>
          )}

          {/* RECENT COMMENTS & INFLUENCER SENTIMENT SECTION */}
          <Card className="bg-brand-card border border-brand-border p-5 space-y-5">
            <div className="flex justify-between items-center border-b border-brand-border pb-4">
              <div>
                <h3 className="text-sm font-bold text-brand-text flex items-center gap-2">
                  <MessageSquare size={18} className="text-brand-primary" /> Audited Recent Comments &amp; Influencer Activity
                </h3>
                <p className="text-sm text-brand-muted mt-1">
                  Real-time sentiment and emotion analysis of comments captured on this campaign&apos;s posts.
                </p>
              </div>
            </div>

            {recentComments.length === 0 ? (
              <div className="text-center py-8 text-brand-muted text-sm">
                No recent comments parsed for this campaign yet. Captured post comments will automatically show up here.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {recentComments.map((comment) => (
                  <div key={comment.id} className="p-4 bg-brand-bg rounded-xl border border-brand-border space-y-3">
                    {/* Creator Context */}
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-3">
                        {comment.influencer_avatar ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img 
                            src={comment.influencer_avatar} 
                            alt={comment.influencer_name} 
                            className="w-10 h-10 rounded-full object-cover border border-[#2A244D]"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-brand-border flex items-center justify-center font-bold text-brand-text text-xs">
                            {comment.influencer_name.substring(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="text-sm font-bold text-brand-text">{comment.influencer_name}</div>
                          <div className="text-xs text-brand-muted">
                            Author: <span className="text-brand-text font-medium">@{comment.author_handle}</span>
                          </div>
                        </div>
                      </div>

                      {/* Sentiment Badge */}
                      <span className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase ${
                        comment.sentiment === 'POS' ? 'bg-[#064E3B] text-[#34D399]' :
                        comment.sentiment === 'NEG' ? 'bg-red-500/20 text-red-400' :
                        'bg-brand-border text-brand-text'
                      }`}>
                        {comment.sentiment === 'POS' ? 'Positive' : comment.sentiment === 'NEG' ? 'Negative' : 'Neutral'}
                      </span>
                    </div>

                    {/* Comment text */}
                    <p className="text-sm text-brand-text italic leading-relaxed bg-brand-card p-3 rounded-lg border border-brand-border">
                      &quot;{comment.text}&quot;
                    </p>

                    {/* Bottom Metadata */}
                    <div className="flex items-center justify-between text-xs text-brand-muted pt-2 border-t border-brand-border">
                      <span className="flex items-center gap-1 font-semibold text-brand-primary">
                        Emotion: {comment.emotion_category}
                      </span>
                      <a 
                        href={comment.post_url} 
                        target="_blank" 
                        rel="noreferrer"
                        className="text-brand-muted hover:text-brand-text transition-colors truncate max-w-[180px] inline-flex items-center gap-1.5"
                      >
                        View Post <LinkIcon size={12} />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 2: CAMPAIGN ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="space-y-8">
          {isLoadingAnalytics && !analyticsData ? (
            <div className="flex items-center justify-center py-16 text-brand-muted gap-2">
              <RefreshCw className="animate-spin text-brand-primary" size={18} />
              <span>Loading campaign performance &amp; scraper logs...</span>
            </div>
          ) : !analyticsData ? (
            <div className="text-center py-12 text-brand-muted">Failed loading campaign analytics.</div>
          ) : (
            <>
              {/* Campaign Budget & Performance Top Row */}
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                {/* Credit Consumption Tracker */}
                <Card className="lg:col-span-2 space-y-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-xs font-bold text-brand-muted uppercase tracking-wider">
                        Campaign Scraper Credit Spend
                      </h3>
                      <p className="text-2xl font-black text-brand-text mt-1">
                        ${analyticsData.budget_used_24h.toFixed(4)}{' '}
                        <span className="text-sm font-normal text-brand-muted">/ ${analyticsData.budget_cap.toFixed(2)} budget</span>
                      </p>
                    </div>
                    <div className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                      analyticsData.budget_pct > 80 ? 'bg-sentiment-neg/20 text-sentiment-neg' : 
                      analyticsData.budget_pct > 50 ? 'bg-yellow-500/20 text-yellow-500' : 'bg-brand-primary/20 text-brand-primary'
                    }`}>
                      {analyticsData.budget_pct}% Spend Used
                    </div>
                  </div>
                  
                  {/* Progress bar */}
                  <div className="w-full bg-brand-bg rounded-full h-3.5 border border-brand-border overflow-hidden p-0.5">
                    <div 
                      style={{ width: `${Math.min(analyticsData.budget_pct, 100)}%` }}
                      className={`h-full rounded-full transition-all duration-500 ${
                        analyticsData.budget_pct > 80 ? 'bg-sentiment-neg' : 
                        analyticsData.budget_pct > 50 ? 'bg-yellow-500' : 'bg-brand-primary'
                      }`}
                    />
                  </div>
                  <p className="text-xxs text-brand-muted">
                    Tracks Apify &amp; SocialData credit consumption specifically for this campaign.
                  </p>
                </Card>

                {/* Total Active Post Pollers */}
                <Card className="space-y-2">
                  <div className="text-xxs uppercase tracking-wider text-brand-muted font-bold flex items-center gap-1">
                    <Cpu size={12} className="text-brand-primary" /> Active Post Pollers
                  </div>
                  <div className="text-3xl font-black text-brand-text pt-1">
                    {analyticsData.overall_stats.total_monitoring_posts}
                  </div>
                  <p className="text-xxs text-brand-muted">
                    Posts currently scheduled for decaying sentiment polling checks.
                  </p>
                </Card>

                {/* Scraper Jobs Stats */}
                <Card className="space-y-3">
                  <h3 className="text-xxs uppercase tracking-wider text-brand-muted font-bold">
                    Scraper Run Success Ratio
                  </h3>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="p-2 bg-brand-bg rounded-lg border border-brand-border flex items-center gap-2">
                      <CheckCircle className="text-brand-primary" size={14} />
                      <div>
                        <div className="text-xs font-bold text-brand-text">{analyticsData.overall_stats.total_completed_jobs}</div>
                        <div className="text-[9px] text-brand-muted uppercase font-bold">Success</div>
                      </div>
                    </div>
                    <div className="p-2 bg-brand-bg rounded-lg border border-brand-border flex items-center gap-2">
                      <XCircle className="text-sentiment-neg" size={14} />
                      <div>
                        <div className="text-xs font-bold text-brand-text">{analyticsData.overall_stats.total_failed_jobs}</div>
                        <div className="text-[9px] text-brand-muted uppercase font-bold">Failed</div>
                      </div>
                    </div>
                  </div>
                </Card>
              </div>

              {/* Creator Performance Breakdown Table */}
              <Card className="space-y-4 border-brand-border">
                <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider text-brand-muted">
                  Creator Performance Comparison in Campaign
                </h3>

                {analyticsData.creators_stats.length === 0 ? (
                  <div className="text-center py-6 text-brand-muted text-xs">No creators assigned to this campaign yet.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-brand-border text-xs uppercase tracking-wider text-brand-muted font-bold">
                          <th className="pb-3">Creator</th>
                          <th className="pb-3 text-right">Fee</th>
                          <th className="pb-3 text-right">Posts</th>
                          <th className="pb-3 text-right">Total Views</th>
                          <th className="pb-3 text-right">Total Likes</th>
                          <th className="pb-3 text-right">Comments</th>
                          <th className="pb-3 text-right">Positive Sentiment</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-brand-border/40">
                        {analyticsData.creators_stats.map((creator) => (
                          <tr key={creator.id} className="hover:bg-brand-card/50 transition-colors">
                            <td className="py-3 font-semibold text-brand-text flex items-center gap-2">
                              {creator.avatar_url ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img src={creator.avatar_url} alt={creator.display_name} className="w-6 h-6 rounded-full object-cover" />
                              ) : (
                                <div className="w-6 h-6 rounded-full bg-brand-border flex items-center justify-center font-bold text-xxs">
                                  {creator.display_name.substring(0, 2).toUpperCase()}
                                </div>
                              )}
                              <span>{creator.display_name}</span>
                            </td>
                            <td className="py-3 text-right font-mono font-semibold text-brand-text">${creator.fee.toLocaleString()}</td>
                            <td className="py-3 text-right text-brand-muted">{creator.posts_count}</td>
                            <td className="py-3 text-right font-bold text-brand-text">{creator.total_views.toLocaleString()}</td>
                            <td className="py-3 text-right text-brand-muted">{creator.total_likes.toLocaleString()}</td>
                            <td className="py-3 text-right text-brand-muted">{creator.total_comments.toLocaleString()}</td>
                            <td className="py-3 text-right font-bold text-sentiment-pos">{creator.positive_sentiment_count} pos</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              {/* Active Schedules vs Scraper Run Logs */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Active Schedules (1/3) */}
                <Card className="lg:col-span-1 space-y-4 flex flex-col max-h-[500px]">
                  <div>
                    <h3 className="text-base font-bold text-brand-text uppercase tracking-wider flex items-center gap-2">
                      <Clock size={18} className="text-brand-primary" /> Active Polling Schedules
                    </h3>
                    <p className="text-xs text-brand-muted mt-1">
                      Monitored posts next automated scraper query schedules.
                    </p>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-3 pr-1 divide-y divide-brand-border/40">
                    {analyticsData.active_schedules.length === 0 ? (
                      <div className="text-xs text-brand-muted text-center py-10">
                        No active monitoring schedules for this campaign.
                      </div>
                    ) : (
                      analyticsData.active_schedules.map((sched, idx) => (
                        <div key={sched.id} className={`pt-4 ${idx === 0 ? 'pt-0' : ''} space-y-2`}>
                          <div className="flex justify-between items-center text-sm font-bold text-brand-text">
                            <span className="truncate max-w-[200px]">{sched.creator}</span>
                            <span className="bg-brand-border px-2 py-1 rounded text-xs flex items-center gap-1">
                              {sched.platform === 'IG' ? (
                                <><Image src="/instagram.png" alt="IG" width={12} height={12} /> IG</>
                              ) : sched.platform === 'TT' ? (
                                <><Image src="/tiktok.png" alt="TT" width={12} height={12} /> TT</>
                              ) : (
                                <><Image src="/twitter.png" alt="X" width={12} height={12} /> {sched.platform}</>
                              )}
                            </span>
                          </div>
                          <a 
                            href={sched.post_url}
                            target="_blank" 
                            rel="noreferrer"
                            className="text-xs text-brand-primary hover:underline truncate block"
                          >
                            {sched.post_url}
                          </a>
                          <div className="flex justify-between text-xs text-brand-muted pt-1">
                            <span>
                              Last: {sched.last_fetched_at ? new Date(sched.last_fetched_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Never'}
                            </span>
                            <span className="text-brand-text font-semibold flex items-center gap-1.5">
                              <Clock size={12} /> Next: {sched.next_poll_at ? new Date(sched.next_poll_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Pending'}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </Card>

                {/* Scraper Logs List (2/3) */}
                <Card className="lg:col-span-2 space-y-4 flex flex-col max-h-[500px]">
                  <div>
                    <h3 className="text-base font-bold text-brand-text uppercase tracking-wider">
                      Campaign Scraper Run Logs
                    </h3>
                    <p className="text-xs text-brand-muted mt-1">
                      Audit trail of recent API scraper requests for this campaign.
                    </p>
                  </div>

                  <div className="flex-1 overflow-auto border border-brand-border/40 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-brand-bg/50 border-b border-brand-border text-brand-muted font-bold">
                          <th className="py-2.5 px-3">Time</th>
                          <th className="py-2.5 px-3">Target</th>
                          <th className="py-2.5 px-3">Provider</th>
                          <th className="py-2.5 px-3 text-right">Cost</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-brand-border/20">
                        {analyticsData.jobs_logs.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-brand-muted">
                              No scraper job logs recorded for this campaign yet.
                            </td>
                          </tr>
                        ) : (
                          analyticsData.jobs_logs.map((job) => (
                            <tr key={job.id} className="hover:bg-white/[0.01] transition-colors">
                              <td className="py-2.5 px-3 text-brand-muted text-xxs whitespace-nowrap">
                                {new Date(job.created_at).toLocaleString([], {month: 'short', day: 'numeric', hour: '2-digit', minute:'2-digit'})}
                              </td>
                              <td className="py-2.5 px-3 font-semibold text-brand-text max-w-[160px] truncate" title={job.entity_name}>
                                {job.entity_name}
                              </td>
                              <td className="py-2.5 px-3 text-brand-muted text-xxs">
                                {job.provider}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono text-brand-muted text-xxs">
                                ${job.cost_credits.toFixed(4)}
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <span className={`inline-flex px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                                  job.status === 'DONE' ? 'bg-brand-primary/10 text-brand-primary' :
                                  job.status === 'FAIL' ? 'bg-sentiment-neg/10 text-sentiment-neg' :
                                  'bg-brand-border/20 text-brand-muted animate-pulse'
                                }`}>
                                  {job.status}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            </>
          )}
        </div>
      )}

      {/* Link capture modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Capture Sponsored Post"
      >
        {errorMsg && (
          <div className="bg-sentiment-neg/10 border border-sentiment-neg/30 text-sentiment-neg text-xs font-semibold px-4 py-3 rounded-lg mb-4">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleCaptureLink} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
              Select Assigned Creator
            </label>
            {creatorOptions.length === 0 ? (
              <div className="bg-brand-card border border-brand-border rounded-lg p-3 text-xs text-brand-muted">
                No creators found in your roster. <Link href="/influencers" className="text-brand-primary underline font-semibold">Add a creator to your roster first</Link>.
              </div>
            ) : (
              <select
                required
                value={campaignInfId}
                onChange={(e) => setCampaignInfId(e.target.value)}
                className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary font-medium"
              >
                <option value="">Choose creator...</option>
                {creatorOptions.map(opt => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
              Post Link / URL
            </label>
            <input
              type="text"
              required
              value={postUrl}
              onChange={(e) => setPostUrl(e.target.value)}
              placeholder="e.g. https://www.instagram.com/p/C123xyz/"
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary"
            />
            <p className="text-xxs text-brand-muted mt-1 leading-normal">
              Provide a direct link to the live deliverable. Runs comment analysis and pulls metrics.
            </p>
          </div>

          <Button
            type="submit"
            isLoading={isSubmitting}
            className="w-full py-2.5 text-sm font-bold mt-2"
          >
            Capture Link &amp; Start Audit
          </Button>
        </form>
      </Modal>
      {/* Stop Campaign Confirmation Modal */}
      <Modal
        isOpen={isStopConfirmOpen}
        onClose={() => setIsStopConfirmOpen(false)}
        title="Stop Campaign"
      >
        <div className="space-y-4 text-center">
          <div className="w-12 h-12 rounded-full bg-sentiment-neg/10 flex items-center justify-center mx-auto text-sentiment-neg">
            <AlertTriangle size={24} />
          </div>
          <div className="space-y-2">
            <h4 className="text-sm font-bold text-brand-text">Are you sure you want to stop this campaign?</h4>
            <p className="text-xs text-brand-muted leading-relaxed">
              Stopping the campaign <strong>&quot;{campaign?.name}&quot;</strong> will pause all automated background scraper runs, sentiment audits, and comment health tracking alerts.
            </p>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <Button
              variant="secondary"
              onClick={() => setIsStopConfirmOpen(false)}
              className="flex-1 py-2 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              onClick={executeStopCampaign}
              isLoading={isTogglingStatus}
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
