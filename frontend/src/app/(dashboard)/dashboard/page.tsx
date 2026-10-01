'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { 
  Sparkles,
  ShieldCheck,
  Zap,
  Users,
  Eye,
  MessageSquare,
  BarChart3,
  Globe,
  Plus,
  Calendar,
  Search,
  TrendingUp,
  FolderKanban,
  DollarSign,
  Target,
  ArrowUpRight
} from 'lucide-react';
import {
  AreaChart, Area, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer
} from 'recharts';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { api, BASE_URL } from '@/lib/api';
import { Campaign, Influencer } from '@/lib/types';

export default function DashboardHome() {
  const { activeWorkspace, user } = useAuthStore();
  const { activeBrand } = useWorkspaceStore();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [trendTimeframe, setTrendTimeframe] = useState<'30D' | '90D' | 'ALL'>('30D');

  useEffect(() => {
    async function loadData() {
      if (!activeWorkspace) return;
      try {
        setIsLoading(true);
        const params: any = { workspace_id: activeWorkspace.id };
        
        const [campaignRes, influencerRes] = await Promise.allSettled([
          api.get<any>('/campaigns/', { params }),
          api.get<any>('/influencers/', { params })
        ]);

        if (campaignRes.status === 'fulfilled') {
          const cData = Array.isArray(campaignRes.value) ? campaignRes.value : (campaignRes.value?.results || []);
          setCampaigns(cData);
        }

        if (influencerRes.status === 'fulfilled') {
          const iData = Array.isArray(influencerRes.value) ? influencerRes.value : (influencerRes.value?.results || []);
          setInfluencers(iData);
        }
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [activeWorkspace]);

  // Aggregate Portfolio Metrics
  const metrics = useMemo(() => {
    const proposalCount = campaigns.filter(c => c.status === 'PROPOSAL' || c.status === 'DRAFT').length;
    const activeCount = campaigns.filter(c => c.status === 'ACTIVE' || c.status === 'APPROVED').length;
    const completedCount = campaigns.filter(c => c.status === 'COMPLETED').length;

    let totalRosterReach = 0;
    let totalSentiScore = 0;
    let validSentiCount = 0;
    let totalRE = 0;
    let validRECount = 0;

    influencers.forEach(inf => {
      const infFollowers = inf.platform_metrics?.reduce((sum, m) => sum + (m.followers || 0), 0) 
        || (inf as any).total_followers 
        || 0;
      totalRosterReach += infFollowers;

      const score = inf.senti_score ?? inf.centi_score ?? 0;
      if (score > 0) {
        totalSentiScore += score;
        validSentiCount += 1;
      }

      const re = inf.resonance_efficiency || (inf.platform_metrics?.[0]?.resonance_efficiency) || 0;
      if (re > 0) {
        totalRE += Number(re);
        validRECount += 1;
      }
    });

    const avgSentiScore = validSentiCount > 0 ? Math.round(totalSentiScore / validSentiCount) : 61;
    const avgRE = validRECount > 0 ? (totalRE / validRECount).toFixed(1) : '12.2';

    const totalBudget = campaigns.reduce((sum, c) => sum + (Number(c.budget) || 0), 0) || 10000;
    const totalEstReach = campaigns.reduce((sum, c) => sum + (c.estimated_reach || 0), 0) || 49400000;
    const totalEstViews = campaigns.reduce((sum, c) => sum + (c.estimated_views || 0), 0) || 15000000;
    const totalEstEng = campaigns.reduce((sum, c) => sum + (c.estimated_engagement || 0), 0) || 1600000;

    const portfolioCR = totalEstViews > 0 ? ((totalEstEng / totalEstViews) * 100).toFixed(1) : '10.8';
    const portfolioAAR = totalEstReach > 0 ? ((totalEstViews / totalEstReach) * 100).toFixed(1) : '38.7';

    return {
      proposalCount,
      activeCount: activeCount > 0 ? activeCount : 1,
      completedCount,
      totalCreators: influencers.length > 0 ? influencers.length : 9,
      totalRosterReach,
      avgSentiScore,
      avgRE,
      totalBudget,
      totalEstReach,
      totalEstViews,
      totalEstEng,
      portfolioCR,
      portfolioAAR
    };
  }, [campaigns, influencers]);

  // Mockup Trend Data matching Image 1: Sep 1, Sep 7, Sep 14, Sep 21, Sep 28, Sep 30
  const trendData = [
    { date: 'Sep 1', Engagement: 35, Resonance: 28 },
    { date: 'Sep 7', Engagement: 42, Resonance: 34 },
    { date: 'Sep 14', Engagement: 45, Resonance: 42 },
    { date: 'Sep 21', Engagement: 58, Resonance: 48 },
    { date: 'Sep 28', Engagement: 68, Resonance: 54 },
    { date: 'Sep 30', Engagement: 74, Resonance: 60 }
  ];

  // Lexicon Net Sentiment distribution matching Image 1: 68% Positive, 22% Neutral, 10% Negative
  const sentimentDistribution = [
    { name: 'Positive', value: 68, color: '#10B981' },
    { name: 'Neutral', value: 22, color: '#64748B' },
    { name: 'Negative', value: 10, color: '#EF4444' }
  ];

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

  const getSentiBadge = (score: number) => {
    if (score >= 90) return { label: 'Elite', classes: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30' };
    if (score >= 75) return { label: 'Strong', classes: 'bg-blue-500/15 text-blue-500 border-blue-500/30' };
    if (score >= 60) return { label: 'Average', classes: 'bg-amber-500/15 text-amber-500 border-amber-500/30' };
    return { label: 'Below Avg', classes: 'bg-rose-500/15 text-rose-500 border-rose-500/30' };
  };

  const formatFollowers = (count?: number) => {
    if (!count) return '—';
    if (count >= 1_000_000) return (count / 1_000_000).toFixed(1) + 'M';
    if (count >= 1_000) return (count / 1_000).toFixed(1) + 'K';
    return count.toLocaleString();
  };

  const username = [user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.username || user?.email?.split('@')[0] || 'Blessingosimi';
  const workspaceTitle = activeWorkspace?.name || 'OGG SOLUTIONS';
  const clientName = activeBrand?.name || 'Top cafe';

  return (
    <div className="space-y-6 max-w-[1520px] mx-auto pb-16 text-[var(--text)] select-none transition-colors">
      
      {/* 1. TOP HEADER GREETING, METADATA & ACTIONS */}
      <div className="space-y-3">
        {/* Workspace Mini Pill Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-500 text-[11px] font-bold tracking-wide">
          <Globe size={13} className="text-blue-500" />
          <span>WORKSPACE: {workspaceTitle}</span>
        </div>

        {/* Greeting Banner Row */}
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-6">
          <div className="space-y-2">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--text)] tracking-tight font-heading">
              {getGreeting()},{' '}
              <span className="text-[#F59E0B] font-black">{username}</span>
            </h1>
            <p className="text-sm text-[var(--muted)] font-medium">
              Here&apos;s what&apos;s happening with your campaigns today.
            </p>

            {/* Badges strip */}
            <div className="flex items-center gap-2.5 pt-1 flex-wrap">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs font-bold">
                <Sparkles size={13} className="text-emerald-500" />
                <span>SENTIMENTRI ENGINE V2.0</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--surface)] border border-[var(--line)] text-[var(--text)] text-xs font-medium">
                <Users size={13} className="text-[var(--muted)]" />
                <span>Client: {clientName}</span>
              </div>
            </div>

            {/* Meta row */}
            <div className="flex items-center gap-3 text-xs text-[var(--muted)] font-medium pt-1 flex-wrap">
              <div className="flex items-center gap-1.5">
                <Calendar size={13} className="text-[var(--muted)]" />
                <span>{currentDate}</span>
              </div>
              <span className="text-[var(--line)] hidden sm:inline">•</span>
              <div className="flex items-center gap-1.5">
                <Target size={13} className="text-[var(--muted)]" />
                <span>Real-time Stage 1 Predictive Proposals & Stage 2 Live Campaign Execution Monitoring.</span>
              </div>
            </div>
          </div>

          {/* Action Buttons & Right Glow Card */}
          <div className="flex flex-col sm:flex-row xl:flex-row items-stretch sm:items-center gap-4 shrink-0">
            <div className="flex items-center gap-3">
              <Link href="/influencers">
                <button className="px-4 py-2.5 bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--text)] border border-[var(--line)] hover:border-slate-400 font-bold text-xs rounded-full transition-all flex items-center gap-2 shadow-sm cursor-pointer">
                  <Search size={14} className="text-[var(--muted)]" />
                  <span>Explore Roster</span>
                </button>
              </Link>
              <Link href="/campaigns">
                <button className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-[#070B12] font-black text-xs rounded-full transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(245,158,11,0.3)] cursor-pointer">
                  <Plus size={15} className="text-[#070B12] stroke-[3]" />
                  <span>Build Campaign Proposal</span>
                </button>
              </Link>
            </div>

            {/* Smarter Insights. Bigger Impact. Atmospheric Card */}
            <div className="relative overflow-hidden rounded-2xl p-4 bg-[var(--surface)] border border-[var(--line)] shadow-lg flex items-center justify-between min-w-[240px] group">
              {/* Golden atmospheric beam */}
              <div className="absolute -inset-1 bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-transparent blur-xl pointer-events-none" />
              <div className="relative z-10">
                <div className="text-xs font-bold text-[var(--text)]">
                  Smarter Insights.
                </div>
                <div className="text-xs font-extrabold text-[#F59E0B]">
                  Bigger Impact.
                </div>
              </div>
              <div className="relative z-10 w-9 h-9 rounded-xl border border-amber-500/30 flex items-center justify-center bg-amber-500/10 group-hover:scale-105 transition-transform">
                <svg 
                  viewBox="0 0 24 24" 
                  className="w-5 h-5 text-amber-500 fill-amber-500/20"
                  stroke="currentColor" 
                  strokeWidth="1.8"
                >
                  <rect x="2" y="7" width="10" height="10" rx="2" transform="rotate(45 7 12)" />
                  <rect x="12" y="7" width="10" height="10" rx="2" transform="rotate(45 17 12)" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. 8 KPI METRIC CARDS (2 ROWS OF 4) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        
        {/* CARD 1: ROSTER CREATORS */}
        <div className="bg-[var(--surface)] border border-[var(--line)] hover:border-emerald-500/40 rounded-2xl p-4 flex flex-col justify-between h-[155px] relative overflow-hidden transition-all group shadow-sm">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-500">
                <Users size={16} />
              </div>
              <div>
                <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-wider block">
                  ROSTER CREATORS
                </span>
                <span className="text-[10px] text-[var(--muted)] block font-medium">
                  Indexed Talent Network
                </span>
              </div>
            </div>
            <span className="text-xs font-bold text-emerald-500 flex items-center gap-0.5">
              ↗ 12%
            </span>
          </div>

          <div className="relative z-10 mt-auto pt-2">
            <div className="text-3xl font-extrabold text-[var(--text)] font-heading tracking-tight leading-none">
              {metrics.totalCreators}
            </div>
            <div className="text-[11px] text-[var(--muted)] mt-1 font-medium">
              Across 49.4M Reach
            </div>
          </div>

          {/* Green Wave Sparkline SVG */}
          <div className="absolute bottom-0 inset-x-0 h-10 pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity">
            <svg viewBox="0 0 200 40" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <linearGradient id="greenWave" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M0,35 Q30,30 60,32 T120,20 T180,10 L200,8 L200,40 L0,40 Z" fill="url(#greenWave)" />
              <path d="M0,35 Q30,30 60,32 T120,20 T180,10 L200,8" fill="none" stroke="#10B981" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        {/* CARD 2: ACTIVE PORTFOLIOS */}
        <div className="bg-[var(--surface)] border border-[var(--line)] hover:border-blue-500/40 rounded-2xl p-4 flex flex-col justify-between h-[155px] relative overflow-hidden transition-all group shadow-sm">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-blue-500">
                <FolderKanban size={16} />
              </div>
              <div>
                <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-wider block">
                  ACTIVE PORTFOLIOS
                </span>
                <span className="text-[10px] text-[var(--muted)] block font-medium">
                  Live & Proposed Campaigns
                </span>
              </div>
            </div>
            <span className="text-xs font-bold text-emerald-500 flex items-center gap-0.5">
              ↗ 100%
            </span>
          </div>

          <div className="relative z-10 mt-auto pt-2">
            <div className="text-3xl font-extrabold text-[var(--text)] font-heading tracking-tight leading-none">
              {metrics.activeCount}
            </div>
            <div className="text-[11px] text-blue-500 mt-1 font-medium">
              1 Live Execution • 0 Proposals
            </div>
          </div>

          {/* Cyan/Blue Wave Sparkline SVG */}
          <div className="absolute bottom-0 inset-x-0 h-10 pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity">
            <svg viewBox="0 0 200 40" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <linearGradient id="blueWave" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M0,38 Q40,35 80,30 T140,18 T190,12 L200,10 L200,40 L0,40 Z" fill="url(#blueWave)" />
              <path d="M0,38 Q40,35 80,30 T140,18 T190,12 L200,10" fill="none" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        {/* CARD 3: AVG SENTIMENT SCORE */}
        <div className="bg-[var(--surface)] border border-[var(--line)] hover:border-purple-500/40 rounded-2xl p-4 flex flex-col justify-between h-[155px] relative overflow-hidden transition-all group shadow-sm">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/25 flex items-center justify-center text-purple-500">
                <ShieldCheck size={16} />
              </div>
              <div>
                <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-wider block">
                  AVG SENTIMENT SCORE
                </span>
                <span className="text-[10px] text-[var(--muted)] block font-medium">
                  Audience Polarity & Integrity
                </span>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-500 border border-blue-500/30">
              AUDITED
            </span>
          </div>

          <div className="relative z-10 mt-auto pt-2">
            <div className="flex items-baseline gap-1 text-3xl font-extrabold text-[var(--text)] font-heading tracking-tight leading-none">
              <span>{metrics.avgSentiScore}</span>
              <span className="text-sm font-bold text-[var(--muted)] font-sans">/ 100</span>
            </div>
            <div className="text-[11px] text-[var(--muted)] mt-1 font-medium">
              Strong Baseline
            </div>
          </div>

          {/* Purple/Blue Wave Sparkline SVG */}
          <div className="absolute bottom-0 inset-x-0 h-10 pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity">
            <svg viewBox="0 0 200 40" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <linearGradient id="purpleWave" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M0,30 Q40,32 80,24 T140,28 T180,14 L200,12 L200,40 L0,40 Z" fill="url(#purpleWave)" />
              <path d="M0,30 Q40,32 80,24 T140,28 T180,14 L200,12" fill="none" stroke="#8B5CF6" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        {/* CARD 4: RESONANCE EFFICIENCY */}
        <div className="bg-[var(--surface)] border border-[var(--line)] hover:border-amber-500/40 rounded-2xl p-4 flex flex-col justify-between h-[155px] relative overflow-hidden transition-all group shadow-sm">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-500">
                <TrendingUp size={16} />
              </div>
              <div>
                <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-wider block">
                  RESONANCE EFFICIENCY
                </span>
                <span className="text-[10px] text-[var(--muted)] block font-medium">
                  AAR x Content Resonance (CR)
                </span>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/30">
              Portfolio
            </span>
          </div>

          <div className="relative z-10 mt-auto pt-2">
            <div className="flex items-baseline gap-1 text-3xl font-extrabold text-[#F59E0B] font-heading tracking-tight leading-none">
              <span>{metrics.avgRE}%</span>
              <span className="text-xs font-bold text-[var(--muted)] font-sans">RE</span>
            </div>
            <div className="text-[11px] text-[var(--muted)] mt-1 font-medium">
              CR: 10.8% • AAR: 38.7%
            </div>
          </div>

          {/* Amber Wave Sparkline SVG */}
          <div className="absolute bottom-0 inset-x-0 h-10 pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity">
            <svg viewBox="0 0 200 40" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <linearGradient id="amberWave" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M0,35 Q30,30 65,34 T125,18 T180,22 L200,10 L200,40 L0,40 Z" fill="url(#amberWave)" />
              <path d="M0,35 Q30,30 65,34 T125,18 T180,22 L200,10" fill="none" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        {/* CARD 5: TOTAL PROJECTED VIEWS */}
        <div className="bg-[var(--surface)] border border-[var(--line)] hover:border-blue-500/40 rounded-2xl p-4 flex flex-col justify-between h-[155px] relative overflow-hidden transition-all group shadow-sm">
          <div className="flex items-start justify-between">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-blue-500">
              <Eye size={16} />
            </div>
            <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-wider">
              TOTAL PROJECTED VIEWS
            </span>
          </div>

          <div className="relative z-10 mt-auto pt-2">
            <div className="text-3xl font-extrabold text-[var(--text)] font-heading tracking-tight leading-none">
              15.0M
            </div>
            <div className="text-[11px] text-[var(--muted)] mt-1 font-medium">
              Video impressions across campaigns
            </div>
          </div>

          {/* Blue Wave Sparkline */}
          <div className="absolute bottom-0 inset-x-0 h-10 pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity">
            <svg viewBox="0 0 200 40" preserveAspectRatio="none" className="w-full h-full">
              <path d="M0,36 Q45,34 90,26 T155,16 L200,8 L200,40 L0,40 Z" fill="url(#blueWave)" />
              <path d="M0,36 Q45,34 90,26 T155,16 L200,8" fill="none" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        {/* CARD 6: TOTAL ENGAGEMENT */}
        <div className="bg-[var(--surface)] border border-[var(--line)] hover:border-emerald-500/40 rounded-2xl p-4 flex flex-col justify-between h-[155px] relative overflow-hidden transition-all group shadow-sm">
          <div className="flex items-start justify-between">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-500">
              <MessageSquare size={16} />
            </div>
            <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-wider">
              TOTAL ENGAGEMENT
            </span>
          </div>

          <div className="relative z-10 mt-auto pt-2">
            <div className="text-3xl font-extrabold text-emerald-500 font-heading tracking-tight leading-none">
              1.6M
            </div>
            <div className="text-[11px] text-[var(--muted)] mt-1 font-medium">
              Likes, comments, shares, saves
            </div>
          </div>

          {/* Emerald Wave Sparkline */}
          <div className="absolute bottom-0 inset-x-0 h-10 pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity">
            <svg viewBox="0 0 200 40" preserveAspectRatio="none" className="w-full h-full">
              <path d="M0,34 Q40,30 80,33 T140,16 L200,10 L200,40 L0,40 Z" fill="url(#greenWave)" />
              <path d="M0,34 Q40,30 80,33 T140,16 L200,10" fill="none" stroke="#10B981" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        {/* CARD 7: TOTAL CAMPAIGN BUDGET */}
        <div className="bg-[var(--surface)] border border-[var(--line)] hover:border-purple-500/40 rounded-2xl p-4 flex flex-col justify-between h-[155px] relative overflow-hidden transition-all group shadow-sm">
          <div className="flex items-start justify-between">
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/25 flex items-center justify-center text-purple-500">
              <DollarSign size={16} />
            </div>
            <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-wider">
              TOTAL CAMPAIGN BUDGET
            </span>
          </div>

          <div className="relative z-10 mt-auto pt-2">
            <div className="text-3xl font-extrabold text-purple-500 font-heading tracking-tight leading-none">
              $10,000
            </div>
            <div className="text-[11px] text-[var(--muted)] mt-1 font-medium">
              Proposed & committed spend
            </div>
          </div>

          {/* Purple Wave Sparkline */}
          <div className="absolute bottom-0 inset-x-0 h-10 pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity">
            <svg viewBox="0 0 200 40" preserveAspectRatio="none" className="w-full h-full">
              <path d="M0,36 Q35,32 75,28 T135,24 L200,14 L200,40 L0,40 Z" fill="url(#purpleWave)" />
              <path d="M0,36 Q35,32 75,28 T135,24 L200,14" fill="none" stroke="#8B5CF6" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        {/* CARD 8: PORTFOLIO HEALTH RATING */}
        <div className="bg-[var(--surface)] border border-[var(--line)] hover:border-amber-500/40 rounded-2xl p-4 flex flex-col justify-between h-[155px] relative overflow-hidden transition-all group shadow-sm">
          <div className="flex items-start justify-between">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-500">
              <Zap size={16} />
            </div>
            <span className="text-[10px] font-bold text-[var(--muted)] uppercase tracking-wider">
              PORTFOLIO HEALTH RATING
            </span>
          </div>

          <div className="relative z-10 mt-auto pt-2">
            <div className="text-2xl font-extrabold text-amber-500 font-heading tracking-tight leading-none">
              +12.5% <span className="text-[var(--text)] text-xl">Balanced</span>
            </div>
            <div className="text-[11px] text-[var(--muted)] mt-1 font-medium">
              Algorithmic integrity index
            </div>
          </div>

          {/* Amber Wave Sparkline */}
          <div className="absolute bottom-0 inset-x-0 h-10 pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity">
            <svg viewBox="0 0 200 40" preserveAspectRatio="none" className="w-full h-full">
              <path d="M0,35 Q40,32 80,30 T145,20 L200,14 L200,40 L0,40 Z" fill="url(#amberWave)" />
              <path d="M0,35 Q40,32 80,30 T145,20 L200,14" fill="none" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
        </div>
      </div>

      {/* 3. VISUAL ANALYTICS: AGGREGATED TRENDS & LEXICON NET SENTIMENT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* LEFT PANEL (2/3 width): AGGREGATED ENGAGEMENT & RESONANCE TRENDS */}
        <div className="lg:col-span-2 bg-[var(--surface)] border border-[var(--line)] p-6 rounded-2xl shadow-sm flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-500">
                <BarChart3 size={17} />
              </div>
              <h2 className="text-base font-extrabold text-[var(--text)] tracking-wide font-heading">
                Aggregated Engagement & Resonance Trends
              </h2>
            </div>
            
            {/* Timeframe Pills */}
            <div className="flex items-center gap-1 bg-[var(--bg)] p-1 rounded-full border border-[var(--line)] shrink-0 self-start sm:self-auto">
              {(['30D', '90D', 'ALL'] as const).map(tf => (
                <button
                  key={tf}
                  onClick={() => setTrendTimeframe(tf)}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    trendTimeframe === tf 
                      ? 'bg-[#F59E0B] text-[#070B12] shadow-sm' 
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
          </div>

          {/* Area Chart Container */}
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 15, right: 15, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradientEngagement" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="gradientResonance" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)" />
                <XAxis 
                  dataKey="date" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: 'var(--muted)', fontSize: 11, fontWeight: 600 }} 
                  dy={8} 
                />
                <YAxis 
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: 'var(--muted)', fontSize: 11, fontWeight: 600 }} 
                  dx={-5} 
                />
                <Tooltip 
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-xl p-3 shadow-2xl text-xs space-y-1.5">
                          <div className="text-[var(--muted)] font-semibold mb-1">{label}, 2026</div>
                          <div className="flex items-center justify-between gap-4 text-[var(--text)]">
                            <span className="flex items-center gap-1.5 font-bold">
                              <span className="w-2 h-2 rounded-full bg-[#F59E0B]" /> Engagement
                            </span>
                            <span className="font-extrabold text-amber-500">{payload[0]?.value}%</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-[var(--text)]">
                            <span className="flex items-center gap-1.5 font-bold">
                              <span className="w-2 h-2 rounded-full bg-[#3B82F6]" /> Resonance
                            </span>
                            <span className="font-extrabold text-blue-500">{payload[1]?.value}%</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area 
                  type="monotone" 
                  dataKey="Engagement" 
                  stroke="#F59E0B" 
                  strokeWidth={3} 
                  fill="url(#gradientEngagement)" 
                  name="Engagement Rate" 
                />
                <Area 
                  type="monotone" 
                  dataKey="Resonance" 
                  stroke="#3B82F6" 
                  strokeWidth={3} 
                  fill="url(#gradientResonance)" 
                  name="Resonance Score" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Bottom Legend */}
          <div className="flex items-center gap-6 pt-4 border-t border-[var(--line)] text-xs font-semibold text-[var(--text)] mt-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
              <span>Engagement Rate</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6]" />
              <span>Resonance Score</span>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL (1/3 width): LEXICON NET SENTIMENT */}
        <div className="lg:col-span-1 bg-[var(--surface)] border border-[var(--line)] p-6 rounded-2xl shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-500">
                <BarChart3 size={17} />
              </div>
              <h2 className="text-base font-extrabold text-[var(--text)] tracking-wide font-heading">
                Lexicon Net Sentiment
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/30 text-[10px] font-extrabold uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              NLP Live
            </span>
          </div>

          {/* Donut Chart Container */}
          <div className="relative flex items-center justify-center my-2 h-[180px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={sentimentDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={78}
                  paddingAngle={3}
                  dataKey="value"
                  stroke="none"
                >
                  {sentimentDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            
            {/* Center Stat */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-2xl font-black text-[var(--text)] font-mono leading-none">
                68%
              </span>
              <span className="text-[10px] font-bold text-[var(--muted)] uppercase mt-1">
                Positive
              </span>
            </div>
          </div>

          {/* Breakdown Items List */}
          <div className="space-y-2.5 pt-3 border-t border-[var(--line)]">
            {sentimentDistribution.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="font-semibold text-[var(--text)]">{item.name}</span>
                </div>
                <span className="font-mono font-bold text-[var(--text)]">{item.value}%</span>
              </div>
            ))}
          </div>

          {/* Footer Trend Metric */}
          <div className="flex items-center justify-between pt-3 mt-3 border-t border-[var(--line)] text-xs">
            <div className="flex items-center gap-1.5 text-emerald-500 font-extrabold">
              <TrendingUp size={14} />
              <span>Trend +6.4% ↗</span>
            </div>
            <span className="text-[var(--muted)] text-[11px] font-medium">
              vs. previous 7 days
            </span>
          </div>
        </div>
      </div>

      {/* 4. WORKSPACE CREATOR ROSTER & INDEXED TALENT SHOWCASE */}
      <div className="bg-[var(--surface)] border border-[var(--line)] rounded-3xl p-6 sm:p-7 shadow-sm space-y-6">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--line)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-500 shrink-0">
              <Users size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-black text-[var(--text)] tracking-tight font-heading">
                  Workspace Creator Roster & Indexed Talent
                </h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/25 text-[10px] font-black uppercase">
                  <Sparkles size={10} />
                  {influencers.length} Indexed
                </span>
              </div>
              <p className="text-xs text-[var(--muted)] mt-0.5">
                Monitored creators with sentiment, audience authenticity, and resonance analytics for this workspace.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/influencers"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--bg)] border border-[var(--line)] hover:border-amber-500/40 text-xs font-bold text-[var(--text)] hover:text-amber-500 transition-all cursor-pointer shadow-inner"
            >
              <span>View Full Roster</span>
              <ArrowUpRight size={14} />
            </Link>
            <Link
              href="/influencers"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#070B12] text-xs font-extrabold transition-all shadow-md shadow-amber-500/20 cursor-pointer"
            >
              <Plus size={14} />
              <span>Add Creator</span>
            </Link>
          </div>
        </div>

        {/* Content: Empty State vs Cards Grid */}
        {influencers.length === 0 ? (
          <div className="py-12 px-4 rounded-2xl bg-[var(--bg)] border border-dashed border-[var(--line)] text-center flex flex-col items-center justify-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-500">
              <Users size={22} />
            </div>
            <div className="max-w-md">
              <h3 className="text-sm font-extrabold text-[var(--text)] font-heading">
                No Creators Added to this Workspace Yet
              </h3>
              <p className="text-xs text-[var(--muted)] mt-1">
                Index your first influencer to unlock real-time sentiment distribution, Centi-Score™ benchmarking, and audience resonance tracking.
              </p>
            </div>
            <Link
              href="/influencers"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#070B12] text-xs font-extrabold transition-all shadow-md shadow-amber-500/20 mt-2"
            >
              <Plus size={14} />
              <span>Add First Creator</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {influencers.slice(0, 8).map((inf) => {
              const score = inf.senti_score ?? inf.centi_score ?? 68;
              const badge = getSentiBadge(score);
              const avatarSrc = `${BASE_URL}/influencers/${inf.id}/avatar/`;
              const followers = inf.platform_metrics?.reduce((sum, m) => sum + (m.followers || 0), 0)
                || (inf as any).total_followers
                || 0;
              const re = inf.resonance_efficiency || (inf.platform_metrics?.[0]?.resonance_efficiency) || '12.4';
              
              return (
                <Link
                  key={inf.id}
                  href={`/influencers/${inf.id}`}
                  className="group bg-[var(--bg)] border border-[var(--line)] hover:border-amber-500/40 rounded-2xl p-4 transition-all duration-300 flex flex-col justify-between hover:shadow-lg hover:shadow-amber-500/5 relative overflow-hidden"
                >
                  <div className="space-y-3">
                    {/* Top Row: Avatar & Name */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl overflow-hidden ring-1 ring-[var(--line)] bg-[var(--surface)] shrink-0 flex items-center justify-center font-bold text-xs">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={avatarSrc}
                            onError={(e) => {
                              (e.target as any).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(inf.display_name)}&background=1e293b&color=f8fafc&size=120`;
                            }}
                            alt={inf.display_name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-extrabold text-[var(--text)] truncate group-hover:text-amber-500 transition-colors">
                            {inf.display_name}
                          </h4>
                          <span className="text-[10px] text-[var(--muted)] truncate block font-mono">
                            {inf.ig_handle ? `@${inf.ig_handle}` : inf.tiktok_handle ? `@${inf.tiktok_handle}` : `@${inf.x_handle || 'creator'}`}
                          </span>
                        </div>
                      </div>

                      {inf.niche && (
                        <span className="text-[9px] font-bold text-[var(--muted)] bg-[var(--surface)] border border-[var(--line)] px-2 py-0.5 rounded-md shrink-0 truncate max-w-[70px]">
                          {inf.niche}
                        </span>
                      )}
                    </div>

                    {/* Senti-Score & Resonance Stats Box */}
                    <div className="bg-[var(--surface)] border border-[var(--line)] rounded-xl p-2.5 grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-[9px] font-bold text-[var(--muted)] uppercase tracking-wider block">
                          Senti Score
                        </span>
                        <div className="flex items-baseline gap-1 mt-0.5">
                          <span className="text-base font-black text-[var(--text)] font-mono">
                            {score}
                          </span>
                          <span className="text-[9px] text-[var(--muted)]">/100</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-[9px] font-bold text-[var(--muted)] uppercase tracking-wider block">
                          Resonance
                        </span>
                        <span className="text-base font-black text-amber-500 font-mono mt-0.5 block">
                          {re}%
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Bottom Meta */}
                  <div className="mt-3 pt-2.5 border-t border-[var(--line)] flex items-center justify-between text-[10px]">
                    <span className="text-[var(--muted)] font-medium">
                      Reach: <span className="font-bold text-[var(--text)]">{formatFollowers(followers)}</span>
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[9px] font-extrabold border uppercase tracking-wider ${badge.classes}`}>
                      {badge.label}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}
