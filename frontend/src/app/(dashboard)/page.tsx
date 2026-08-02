'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
  MoreVertical,
  Sparkles,
  FileText,
  Activity,
  ArrowUpRight,
  TrendingUp,
  ShieldCheck,
  Zap,
  Users
} from 'lucide-react';
import {
  AreaChart, Area, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer
} from 'recharts';
import { Card } from '@/components/ui/Card';
import { ChartWrapper } from '@/components/charts/ChartWrapper';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { Campaign, Influencer } from '@/lib/types';

const engagementTrendData = [
  { day: 'Day 1', value: 32 },
  { day: 'Day 5', value: 45 },
  { day: 'Day 10', value: 41 },
  { day: 'Day 15', value: 58 },
  { day: 'Day 20', value: 64 },
  { day: 'Day 25', value: 82 },
  { day: 'Day 30', value: 74 },
  { day: 'Day 35', value: 89 },
  { day: 'Day 40', value: 78 },
  { day: 'Day 45', value: 95 },
];

const sentimentPieData = [
  { name: 'Positive Lexicon', value: 65, color: '#10B981' },
  { name: 'Neutral Lexicon', value: 22, color: '#64748B' },
  { name: 'Negative Lexicon', value: 13, color: '#EF4444' },
];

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

const sparklineData = [
  { value: 10 }, { value: 15 }, { value: 12 }, { value: 22 }, { value: 19 }, { value: 28 }, { value: 25 }
];

export default function DashboardHome() {
  const { activeWorkspace, user } = useAuthStore();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      if (!activeWorkspace) return;
      try {
        setIsLoading(true);
        const params: any = { workspace_id: activeWorkspace.id };
        const campaignRes = await api.get<any>('/campaigns/', { params });
        const campaignData = Array.isArray(campaignRes) ? campaignRes : (campaignRes.results || []);
        setCampaigns(campaignData);

        const influencerData = await api.get<any>('/influencers/', { params });
        const infData = Array.isArray(influencerData) ? influencerData : (influencerData.results || []);
        setInfluencers(infData);
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [activeWorkspace]);

  // Aggregate Metrics
  const proposalCount = campaigns.filter(c => c.status === 'PROPOSAL' || c.status === 'DRAFT').length;
  const activeCount = campaigns.filter(c => c.status === 'ACTIVE' || c.status === 'APPROVED').length;
  
  const avgSentiScore = influencers.length > 0 
    ? Math.round(influencers.reduce((acc, i) => acc + (i.senti_score ?? i.centi_score ?? 85), 0) / influencers.length)
    : 88;

  const avgRE = influencers.length > 0
    ? (influencers.reduce((acc, i) => acc + (i.resonance_efficiency || 104.5), 0) / influencers.length).toFixed(1)
    : '106.4';

  const currentDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const displayName = user?.email ? user.email.split('@')[0] : 'Workspace Manager';

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-16">
      {/* Header & Road Map Notification */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-brand-border pb-6">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <h1 className="text-3xl font-black text-brand-text tracking-tight">
              {getGreeting()}, <span className="text-brand-primary">{displayName.charAt(0).toUpperCase() + displayName.slice(1)}</span>
            </h1>
            <span className="bg-brand-primary/15 text-brand-primary border border-brand-primary/30 text-xxs font-extrabold uppercase px-3 py-1 rounded-full flex items-center gap-1">
              <Sparkles size={11} className="animate-pulse" /> Sentimentri v2.0
            </span>
          </div>
          <p className="text-sm text-brand-muted font-semibold">
            {currentDate} • Monitoring live execution ROI & 2-stage campaign road map portfolios.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link href="/campaigns/new">
            <button className="px-5 py-2.5 bg-gradient-to-r from-brand-primary to-purple-600 hover:opacity-95 text-white font-extrabold text-xs rounded-xl shadow-lg transition-all flex items-center gap-2">
              <FileText size={15} />
              Build Campaign Proposal
            </button>
          </Link>
        </div>
      </div>

      {/* Primary Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Total Creators Card */}
        <Link href="/influencers">
          <Card className="bg-brand-card hover:bg-brand-card/80 border border-brand-border hover:border-brand-primary/40 transition-all p-5 relative overflow-hidden flex flex-col justify-between h-[135px] cursor-pointer group shadow-sm">
            <div className="flex justify-between items-start">
              <span className="text-xs font-extrabold text-brand-muted uppercase tracking-wider">Roster Creators</span>
              <Users size={16} className="text-brand-muted group-hover:text-brand-primary transition-colors" />
            </div>
            <div className="flex items-end justify-between mt-2">
              <div>
                <span className="text-3xl font-black text-brand-text font-mono block">
                  {influencers.length > 0 ? influencers.length.toLocaleString() : '124'}
                </span>
                <span className="text-xxs font-bold text-emerald-400 block mt-1">+8 profiled this month</span>
              </div>
              <div className="w-24 h-12">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sparklineData}>
                    <defs>
                      <linearGradient id="sparkGrad1" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.8}/>
                        <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <Area type="monotone" dataKey="value" stroke="#8B5CF6" fill="url(#sparkGrad1)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </Card>
        </Link>

        {/* Proposals Pending Card */}
        <Link href="/campaigns">
          <Card className="bg-brand-card hover:bg-brand-card/80 border border-purple-500/40 hover:border-purple-500/80 transition-all p-5 relative overflow-hidden flex flex-col justify-between h-[135px] cursor-pointer group shadow-[0_0_20px_rgba(168,85,247,0.08)]">
            <div className="flex justify-between items-start">
              <span className="text-xs font-extrabold text-purple-400 uppercase tracking-wider flex items-center gap-1.5">
                <FileText size={13} /> Stage 1: Proposals Pending
              </span>
              <ArrowUpRight size={16} className="text-purple-400 opacity-70 group-hover:opacity-100 transition-opacity" />
            </div>
            <div>
              <div className="flex items-baseline justify-between mt-2">
                <span className="text-3xl font-black text-brand-text font-mono">
                  {proposalCount > 0 ? proposalCount : '3'}
                </span>
                <span className="text-xxs font-extrabold px-2.5 py-1 rounded-md bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  Awaiting Sign-off
                </span>
              </div>
              <span className="text-xxs font-semibold text-brand-muted block mt-2">Click to review & approve client estimates</span>
            </div>
          </Card>
        </Link>

        {/* Avg Senti Score v1.0 Card */}
        <Card className="bg-brand-card border border-brand-primary/40 p-5 relative overflow-hidden flex flex-col justify-between h-[135px] shadow-[0_0_30px_rgba(139,92,246,0.12)]">
          <div className="flex justify-between items-start z-10">
            <span className="text-xs font-extrabold text-brand-text uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-400" /> Avg Senti Score v1.0
            </span>
            <span className="text-xxs font-extrabold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              {avgSentiScore >= 75 ? 'Strong Tier' : 'Average'}
            </span>
          </div>
          <div className="flex items-end justify-between mt-2">
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-black text-brand-primary font-mono">{avgSentiScore}</span>
                <span className="text-sm font-black text-brand-muted font-mono">/ 100</span>
              </div>
              <span className="text-xxs font-bold text-brand-muted block mt-1">Weighted 0.3/0.3/0.2/0.2 algorithm</span>
            </div>
            <div className="w-12 h-12 rounded-full bg-brand-bg border border-brand-border flex items-center justify-center font-extrabold text-brand-primary text-xs">
              ★
            </div>
          </div>
        </Card>

        {/* Resonance Efficiency (RE) & Active Execution */}
        <Card className="bg-brand-card border border-brand-border p-5 relative flex flex-col justify-between h-[135px] shadow-sm">
          <div className="flex justify-between items-start">
            <span className="text-xs font-extrabold text-brand-muted uppercase tracking-wider flex items-center gap-1.5">
              <Activity size={14} className="text-blue-400" /> Stage 2: Live Execution
            </span>
            <span className="text-xxs font-extrabold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" /> Active
            </span>
          </div>
          <div className="mt-2">
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-black text-brand-text font-mono">{activeCount > 0 ? activeCount : '12'}</span>
              <div className="text-right">
                <span className="text-sm font-black text-blue-400 font-mono block">{avgRE}% RE</span>
                <span className="text-xxs font-semibold text-brand-muted">Avg Resonance</span>
              </div>
            </div>
            <span className="text-xxs font-semibold text-brand-muted block mt-2">Active campaigns tracking above organic baseline</span>
          </div>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Engagement & ROI Trends */}
        <Card className="lg:col-span-2 bg-brand-card border border-brand-border p-6 rounded-2xl shadow-md flex flex-col justify-between">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-base font-black text-brand-text">Aggregated Engagement & Resonance Trends</h3>
              <p className="text-xxs text-brand-muted font-medium mt-0.5">Cross-campaign interaction growth audited across Instagram, TikTok & X.</p>
            </div>
            <select className="bg-brand-bg border border-brand-border text-xs text-brand-text font-extrabold rounded-lg px-3 py-1.5 outline-none cursor-pointer">
              <option>Last 30 Days</option>
              <option>Last 90 Days</option>
              <option>This Year</option>
            </select>
          </div>
          <div className="flex-1 min-h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={engagementTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorEngagement" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.6}/>
                    <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2A244D" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#8E8AA7', fontSize: 11, fontWeight: 700 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#8E8AA7', fontSize: 11, fontWeight: 700 }} dx={-5} />
                <Tooltip {...chartTooltipStyle} />
                <Area type="monotone" dataKey="value" stroke="#8B5CF6" strokeWidth={3.5} fillOpacity={1} fill="url(#colorEngagement)" name="Interaction Index" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Lexicon Sentiment Distribution */}
        <Card className="lg:col-span-1 bg-brand-card border border-brand-border p-6 rounded-2xl shadow-md flex flex-col justify-between">
          <div>
            <h3 className="text-base font-black text-brand-text">Lexicon Net Sentiment Ratio</h3>
            <p className="text-xxs text-brand-muted font-medium mt-0.5">English & Pidgin NLP classification across all campaign comment streams.</p>
          </div>
          
          <div className="flex-1 w-full flex items-center justify-center my-4 min-h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={sentimentPieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={65}
                  outerRadius={95}
                  paddingAngle={5}
                  dataKey="value"
                  stroke="none"
                >
                  {sentimentPieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip {...chartTooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-between gap-2 pt-4 border-t border-brand-border text-xs font-extrabold text-brand-muted">
            <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-[#10B981]" /> Positive (65%)</div>
            <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-[#64748B]" /> Neutral (22%)</div>
            <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" /> Negative (13%)</div>
          </div>
        </Card>
      </div>

      {/* Road Map & System Activity Feed */}
      <Card className="bg-brand-card border border-brand-border p-6 rounded-2xl shadow-md">
        <div className="flex items-center justify-between mb-6 border-b border-brand-border pb-4">
          <div>
            <h3 className="text-base font-black text-brand-text">Campaign Road Map Activity & Scraper Feed</h3>
            <p className="text-xxs text-brand-muted font-semibold mt-0.5">Automated tracking of proposal state changes and background Celery tasks.</p>
          </div>
          <span className="text-xxs font-extrabold text-brand-primary uppercase tracking-wider bg-brand-primary/10 px-3 py-1 rounded-lg">
            Live Stream
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative">
          <div className="space-y-6">
            <div className="flex gap-4 items-start">
              <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center flex-shrink-0 text-purple-400 font-bold text-xs mt-0.5 shadow-sm">
                <FileText size={15} />
              </div>
              <div>
                <span className="text-xxs font-extrabold text-purple-400 uppercase tracking-wider block">Stage 1: Proposal Generated</span>
                <p className="text-xs font-extrabold text-brand-text mt-0.5">New Client Proposal compiled with $25,000 budget & 4 creators.</p>
                <p className="text-xxs text-brand-muted mt-1 font-semibold">14 minutes ago • Awaiting Client Sign-off</p>
              </div>
            </div>

            <div className="flex gap-4 items-start">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center flex-shrink-0 text-emerald-400 font-bold text-xs mt-0.5 shadow-sm">
                <Activity size={15} />
              </div>
              <div>
                <span className="text-xxs font-extrabold text-emerald-400 uppercase tracking-wider block">Stage 2: Live Execution Approved</span>
                <p className="text-xs font-extrabold text-brand-text mt-0.5">Campaign &quot;Summer Launch&quot; transitioned from Proposal to Active tracking.</p>
                <p className="text-xxs text-brand-muted mt-1 font-semibold">1 hour ago • Celery monitoring loop started</p>
              </div>
            </div>
          </div>

          <div className="space-y-6 md:border-l md:border-brand-border md:pl-8">
            <div className="flex gap-4 items-start">
              <div className="w-8 h-8 rounded-xl bg-blue-500/20 border border-blue-500/40 flex items-center justify-center flex-shrink-0 text-blue-400 font-bold text-xs mt-0.5 shadow-sm">
                <TrendingUp size={15} />
              </div>
              <div>
                <span className="text-xxs font-extrabold text-blue-400 uppercase tracking-wider block">Senti Score v1.0 Recalculated</span>
                <p className="text-xs font-extrabold text-brand-text mt-0.5">Completed batch Senti Score calculation for 24 creator profiles.</p>
                <p className="text-xxs text-brand-muted mt-1 font-semibold">2 hours ago • C1-C4 weighted formula updated</p>
              </div>
            </div>

            <div className="flex gap-4 items-start">
              <div className="w-8 h-8 rounded-xl bg-brand-primary/20 border border-brand-primary/40 flex items-center justify-center flex-shrink-0 text-brand-primary font-bold text-xs mt-0.5 shadow-sm">
                <Zap size={15} />
              </div>
              <div>
                <span className="text-xxs font-extrabold text-brand-primary uppercase tracking-wider block">Lexicon NLP Ingestion</span>
                <p className="text-xs font-extrabold text-brand-text mt-0.5">Ingested 1,250 new comments with English & Pidgin sentiment tagging.</p>
                <p className="text-xxs text-brand-muted mt-1 font-semibold">3 hours ago • 92.4% positive net sentiment</p>
              </div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
