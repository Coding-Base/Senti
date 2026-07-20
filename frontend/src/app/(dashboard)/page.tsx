'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
  TrendingUp, 
  TrendingDown, 
  Users, 
  DollarSign, 
  Eye, 
  AlertTriangle,
  ArrowRight,
  PlusCircle,
  Activity,
  Layers,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { Card } from '@/components/ui/Card';
import { ChartWrapper } from '@/components/charts/ChartWrapper';
import { SentimentGauge } from '@/components/sentiment/SentimentGauge';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { api } from '@/lib/api';
import { Campaign, Influencer } from '@/lib/types';

// Mock data for 7-day sentiment trend
const sentimentTrendData = [
  { day: 'Mon', positive: 72, neutral: 18, negative: 10 },
  { day: 'Tue', positive: 68, neutral: 20, negative: 12 },
  { day: 'Wed', positive: 75, neutral: 16, negative: 9 },
  { day: 'Thu', positive: 64, neutral: 22, negative: 14 },
  { day: 'Fri', positive: 80, neutral: 13, negative: 7 },
  { day: 'Sat', positive: 78, neutral: 15, negative: 7 },
  { day: 'Sun', positive: 82, neutral: 12, negative: 6 },
];

// Mock data for campaign performance
const campaignPerformanceData = [
  { name: 'Summer Launch', views: 45200, likes: 3800, comments: 920 },
  { name: 'Fall Collection', views: 32100, likes: 2600, comments: 540 },
  { name: 'Holiday Push', views: 58400, likes: 5100, comments: 1340 },
  { name: 'Brand Collab', views: 21800, likes: 1900, comments: 380 },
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

export default function DashboardHome() {
  const { activeWorkspace, user } = useAuthStore();
  const { activeBrand } = useWorkspaceStore();

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load Dashboard Data
  useEffect(() => {
    async function loadData() {
      if (!activeWorkspace) return;
      try {
        setIsLoading(true);
        const params: any = { workspace_id: activeWorkspace.id };
        const campaignRes = await api.get<any>('/campaigns/', { params });
        const campaignData = Array.isArray(campaignRes) ? campaignRes : (campaignRes.results || []);
        setCampaigns(campaignData);

        const influencerData = await api.get<Influencer[]>('/influencers/', { params });
        setInfluencers(influencerData);
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [activeWorkspace, activeBrand]);

  // Aggregate Metrics
  const activeCount = campaigns.filter(c => c.status === 'ACTIVE').length;
  const totalBudget = campaigns.reduce((acc, c) => acc + Number(c.budget), 0);
  const avgCentiScore = influencers.length > 0 
    ? Math.round(influencers.reduce((acc, i) => acc + i.centi_score, 0) / influencers.length)
    : 78;

  // Comments counts for gauge
  const sentimentStats = {
    positive: 1540,
    neutral: 420,
    negative: 140
  };

  // Modern Alert categories
  const alerts = [
    { type: 'danger', icon: AlertTriangle, text: 'Budget limit near: Campaign "Summer Launch 2026" has utilized 92% of allocation with 6 days left.' },
    { type: 'warning', icon: AlertCircle, text: 'Negative spike (+14%) detected in comments on TikTok Reel by @julie_creative.' },
    { type: 'success', icon: CheckCircle2, text: 'Scrape pipeline successfully indexed 10 latest organic posts for @sam_design.' },
  ];

  return (
    <div className="space-y-10">
      {/* Top Banner / Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-brand-border/40 pb-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-brand-text to-brand-muted bg-clip-text text-transparent">
            Workspace Dashboard
          </h1>
          <p className="text-xs text-brand-muted mt-1.5 font-medium">
            Real-time analytics, proprietary Centi Scores, and sentiment monitoring for{' '}
            <span className="text-brand-primary font-semibold">{activeWorkspace?.name || 'Workspace'}</span>.
          </p>
        </div>
        
        <Link href="/campaigns/new">
          <button className="relative group overflow-hidden rounded-xl bg-brand-primary p-px font-bold text-brand-bg transition-all duration-300 hover:shadow-[0_0_20px_rgba(139,92,246,0.3)]">
            <span className="relative flex items-center gap-2 px-5 py-2.5 bg-brand-primary text-brand-bg rounded-[11px] text-xs font-bold group-hover:bg-brand-primary-hover transition-colors">
              <PlusCircle size={14} />
              Create Campaign
            </span>
          </button>
        </Link>
      </div>

      {/* Primary Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Total Budget Card */}
        <Card hoverable className="relative overflow-hidden group flex flex-col justify-between min-h-[120px] bg-gradient-to-br from-brand-card to-brand-card/85">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <span className="text-xxs uppercase tracking-widest text-brand-muted font-bold block">
                Total Budget
              </span>
              <span className="text-2xl font-black text-brand-text">
                ${totalBudget.toLocaleString() || '120,000'}
              </span>
            </div>
            <div className="bg-brand-primary/10 p-2.5 rounded-xl text-brand-primary group-hover:scale-110 transition-transform duration-300">
              <DollarSign size={18} />
            </div>
          </div>
          <div className="text-xxs text-brand-muted font-medium pt-2 border-t border-brand-border/20 mt-3">
            Across {campaigns.length} campaigns
          </div>
        </Card>

        {/* Creators Rostered Card */}
        <Card hoverable className="relative overflow-hidden group flex flex-col justify-between min-h-[120px] bg-gradient-to-br from-brand-card to-brand-card/85">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <span className="text-xxs uppercase tracking-widest text-brand-muted font-bold block">
                Creators Rostered
              </span>
              <span className="text-2xl font-black text-brand-text">
                {influencers.length || '12'}
              </span>
            </div>
            <div className="bg-blue-500/10 p-2.5 rounded-xl text-blue-400 group-hover:scale-110 transition-transform duration-300">
              <Users size={18} />
            </div>
          </div>
          <div className="text-xxs text-brand-muted font-medium pt-2 border-t border-brand-border/20 mt-3">
            Monitoring profile baselines
          </div>
        </Card>

        {/* Active Campaigns Card */}
        <Card hoverable className="relative overflow-hidden group flex flex-col justify-between min-h-[120px] bg-gradient-to-br from-brand-card to-brand-card/85">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <span className="text-xxs uppercase tracking-widest text-brand-muted font-bold block">
                Active Campaigns
              </span>
              <span className="text-2xl font-black text-brand-text flex items-center gap-2">
                {activeCount || '3'}
                <span className="h-2 w-2 rounded-full bg-brand-primary animate-pulse inline-block" />
              </span>
            </div>
            <div className="bg-purple-500/10 p-2.5 rounded-xl text-purple-400 group-hover:scale-110 transition-transform duration-300">
              <Layers size={18} />
            </div>
          </div>
          <div className="text-xxs text-brand-muted font-medium pt-2 border-t border-brand-border/20 mt-3">
            In progress tracking
          </div>
        </Card>

        {/* Avg Centi Score Card */}
        <Card hoverable className="relative overflow-hidden group flex flex-col justify-between min-h-[120px] bg-gradient-to-br from-brand-card to-brand-card/85">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <span className="text-xxs uppercase tracking-widest text-brand-muted font-bold block">
                Avg Centi Score
              </span>
              <span className="text-2xl font-black text-brand-text flex items-center gap-2">
                {avgCentiScore}
                <span className="text-xxs text-brand-primary font-bold flex items-center gap-0.5 bg-brand-primary/10 px-1.5 py-0.5 rounded-md">
                  <TrendingUp size={10} /> +2.4%
                </span>
              </span>
            </div>
            <div className="bg-brand-primary/10 p-2.5 rounded-xl text-brand-primary group-hover:scale-110 transition-transform duration-300">
              <Activity size={18} />
            </div>
          </div>
          <div className="text-xxs text-brand-muted font-medium pt-2 border-t border-brand-border/20 mt-3">
            Weighted roster average
          </div>
        </Card>
      </div>

      {/* Middle Layout: Interactive Sentiment Gauge & Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Live Sentiment Card */}
        <Card className="lg:col-span-1 flex flex-col justify-between bg-brand-card/80 backdrop-blur-md">
          <div className="border-b border-brand-border/30 pb-3 mb-4 w-full">
            <h3 className="text-xs font-bold text-brand-text uppercase tracking-wider text-brand-muted">
              Live Sentiment Meter
            </h3>
          </div>
          <div className="py-4">
            <SentimentGauge 
              positive={sentimentStats.positive} 
              neutral={sentimentStats.neutral} 
              negative={sentimentStats.negative} 
            />
          </div>
        </Card>

        {/* System Notifications/Alerts */}
        <Card className="lg:col-span-2 flex flex-col justify-between bg-brand-card/80 backdrop-blur-md">
          <div className="border-b border-brand-border/30 pb-3 mb-4">
            <h3 className="text-xs font-bold text-brand-text uppercase tracking-wider text-brand-muted">
              Intelligent Campaign Alerts
            </h3>
          </div>
          
          <div className="space-y-4 flex-1">
            {alerts.map((alert, idx) => {
              const Icon = alert.icon;
              return (
                <div 
                  key={idx} 
                  className={`flex items-start gap-4 p-4 rounded-xl border transition-colors duration-200 ${
                    alert.type === 'danger' ? 'bg-sentiment-neg/5 border-sentiment-neg/20 hover:bg-sentiment-neg/10' :
                    alert.type === 'warning' ? 'bg-yellow-500/5 border-yellow-500/20 hover:bg-yellow-500/10' :
                    'bg-brand-primary/5 border-brand-primary/20 hover:bg-brand-primary/10'
                  }`}
                >
                  <div className={`p-2 rounded-lg ${
                    alert.type === 'danger' ? 'bg-sentiment-neg/10 text-sentiment-neg' :
                    alert.type === 'warning' ? 'bg-yellow-500/10 text-yellow-500' :
                    'bg-brand-primary/10 text-brand-primary'
                  }`}>
                    <Icon size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-brand-text leading-relaxed">
                      {alert.text}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Campaigns Listing Card */}
      <Card className="bg-brand-card/80 backdrop-blur-md">
        <div className="flex items-center justify-between border-b border-brand-border/30 pb-4 mb-4">
          <h3 className="text-xs font-bold text-brand-text uppercase tracking-wider text-brand-muted">
            Active Campaigns Overview
          </h3>
          <Link href="/campaigns" className="text-xs font-bold text-brand-primary hover:text-brand-primary-hover transition-colors flex items-center gap-1.5">
            View All Campaigns <ArrowRight size={12} />
          </Link>
        </div>

        {campaigns.length === 0 ? (
          <div className="text-center py-12 text-brand-muted text-xs">
            No active campaigns found. Get started by creating your first campaign!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-brand-border text-xxs uppercase tracking-wider text-brand-muted font-bold">
                  <th className="pb-3">Campaign Name</th>
                  <th className="pb-3">Brand</th>
                  <th className="pb-3">Budget</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Start Date</th>
                  <th className="pb-3">End Date</th>
                </tr>
              </thead>
              <tbody className="text-xs divide-y divide-brand-border/30">
                {campaigns.map((c) => (
                  <tr key={c.id} className="hover:bg-brand-card/40 transition-colors duration-150">
                    <td className="py-4 font-bold text-brand-text">{c.name}</td>
                    <td className="py-4 text-brand-muted font-medium">{c.brand_name || 'Generic'}</td>
                    <td className="py-4 font-bold text-brand-text">${Number(c.budget).toLocaleString()}</td>
                    <td className="py-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xxs font-extrabold ${
                        c.status === 'ACTIVE' ? 'bg-brand-primary/10 text-brand-primary' :
                        c.status === 'COMPLETED' ? 'bg-blue-500/10 text-blue-400' :
                        'bg-brand-border text-brand-muted'
                      }`}>
                        {c.status === 'ACTIVE' && <span className="h-1.5 w-1.5 rounded-full bg-brand-primary animate-pulse" />}
                        {c.status}
                      </span>
                    </td>
                    <td className="py-4 text-brand-muted font-medium">{c.start_date}</td>
                    <td className="py-4 text-brand-muted font-medium">{c.end_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Sentiment Trend & Campaign Performance Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 7-Day Sentiment Trend Area Chart */}
        <ChartWrapper
          title="7-Day Sentiment Trend"
          subtitle="Positive, neutral, and negative sentiment % over the past week"
          height={300}
        >
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={sentimentTrendData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="gradPos" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradNeu" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#64748B" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#64748B" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradNeg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#EF4444" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1B182F" />
              <XAxis dataKey="day" tick={{ fill: '#8E8AA7', fontSize: 11 }} axisLine={{ stroke: '#1B182F' }} />
              <YAxis tick={{ fill: '#8E8AA7', fontSize: 11 }} axisLine={{ stroke: '#1B182F' }} />
              <Tooltip {...chartTooltipStyle} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', color: '#8E8AA7' }} />
              <Area type="monotone" dataKey="positive" stroke="#10B981" fill="url(#gradPos)" strokeWidth={2} name="Positive" />
              <Area type="monotone" dataKey="neutral" stroke="#64748B" fill="url(#gradNeu)" strokeWidth={2} name="Neutral" />
              <Area type="monotone" dataKey="negative" stroke="#EF4444" fill="url(#gradNeg)" strokeWidth={2} name="Negative" />
            </AreaChart>
          </ResponsiveContainer>
        </ChartWrapper>

        {/* Campaign Performance Bar Chart */}
        <ChartWrapper
          title="Campaign Engagement"
          subtitle="Views, likes, and comments across campaigns"
          height={300}
        >
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={campaignPerformanceData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1B182F" />
              <XAxis dataKey="name" tick={{ fill: '#8E8AA7', fontSize: 10 }} axisLine={{ stroke: '#1B182F' }} />
              <YAxis tick={{ fill: '#8E8AA7', fontSize: 11 }} axisLine={{ stroke: '#1B182F' }} />
              <Tooltip {...chartTooltipStyle} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', color: '#8E8AA7' }} />
              <Bar dataKey="views" fill="#8B5CF6" radius={[4, 4, 0, 0]} name="Views" />
              <Bar dataKey="likes" fill="#A78BFA" radius={[4, 4, 0, 0]} name="Likes" />
              <Bar dataKey="comments" fill="#10B981" radius={[4, 4, 0, 0]} name="Comments" />
            </BarChart>
          </ResponsiveContainer>
        </ChartWrapper>
      </div>
    </div>
  );
}
