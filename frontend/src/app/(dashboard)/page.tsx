'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
  MoreVertical,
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

// Mock data for Engagement Trends
const engagementTrendData = [
  { day: '0', value: 25 },
  { day: '5', value: 40 },
  { day: '10', value: 35 },
  { day: '15', value: 50 },
  { day: '20', value: 52 },
  { day: '25', value: 75 },
  { day: '30', value: 58 },
  { day: '35', value: 65 },
  { day: '40', value: 55 },
  { day: '45', value: 78 },
];

const sentimentPieData = [
  { name: 'Positive', value: 60, color: '#10B981' }, // Green
  { name: 'Neutral', value: 25, color: '#64748B' }, // Grey
  { name: 'Negative', value: 15, color: '#EF4444' }, // Red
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

// Mini sparkline data for cards
const sparklineData = [
  { value: 10 }, { value: 15 }, { value: 12 }, { value: 20 }, { value: 18 }, { value: 25 }, { value: 22 }
];

export default function DashboardHome() {
  const { activeWorkspace, user } = useAuthStore();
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
  }, [activeWorkspace]);

  // Aggregate Metrics
  const activeCount = campaigns.filter(c => c.status === 'ACTIVE').length;
  const avgCentiScore = influencers.length > 0 
    ? Math.round(influencers.reduce((acc, i) => acc + i.centi_score, 0) / influencers.length)
    : 97; // Default to 97 to match mockup

  // Current Date Formatting
  const currentDate = new Date().toLocaleDateString('en-US', {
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

  const displayName = user?.email ? user.email.split('@')[0] : 'Admin';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-2">
        <h1 className="text-2xl font-bold text-brand-text mb-1">
          {getGreeting()}, {displayName.charAt(0).toUpperCase() + displayName.slice(1)}
        </h1>
        <p className="text-sm text-brand-muted">
          Current date, {currentDate}
        </p>
      </div>

      {/* Primary Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Total Creators Card */}
        <Card className="bg-brand-card border border-brand-border p-5 relative overflow-hidden flex flex-col justify-between h-[120px]">
          <div className="flex justify-between items-start">
            <span className="text-sm font-medium text-brand-text">Total Creators</span>
            <button className="text-brand-muted hover:text-brand-text transition-colors"><MoreVertical size={16} /></button>
          </div>
          <div className="flex items-end justify-between">
            <span className="text-3xl font-bold text-brand-text">
              {influencers.length > 0 ? influencers.length.toLocaleString() : '1,636'}
            </span>
            <div className="w-24 h-10">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={sparklineData}>
                  <defs>
                    <linearGradient id="sparklineGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="value" stroke="#8B5CF6" fill="url(#sparklineGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>

        {/* Active Campaigns Card */}
        <Card className="bg-brand-card border border-brand-border p-5 relative overflow-hidden flex flex-col justify-between h-[120px]">
          <div className="flex justify-between items-start">
            <span className="text-sm font-medium text-brand-text">Active Campaigns</span>
            <button className="text-brand-muted hover:text-brand-text transition-colors"><MoreVertical size={16} /></button>
          </div>
          <div className="flex items-end justify-between">
            <span className="text-3xl font-bold text-brand-text">
              {activeCount > 0 ? activeCount : '24'}
            </span>
          </div>
        </Card>

        {/* Avg CentiScore Card */}
        <Card className="bg-brand-card border border-brand-primary/30 p-5 relative overflow-hidden flex flex-col justify-between h-[120px] shadow-[0_0_30px_rgba(139,92,246,0.15)]">
          <div className="flex justify-between items-start z-10">
            <span className="text-sm font-medium text-brand-text">Avg CentiScore</span>
            <button className="text-brand-muted hover:text-brand-text transition-colors"><MoreVertical size={16} /></button>
          </div>
          <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 w-32 h-32">
            {/* Simple CSS gauge representation */}
            <div className="relative w-full h-full flex items-center justify-center">
              <div className="absolute w-full h-full rounded-full border-[6px] border-[#2A244D]" />
              <div 
                className="absolute w-full h-full rounded-full border-[6px] border-brand-primary border-b-transparent border-l-transparent rotate-45" 
                style={{ clipPath: 'polygon(0 0, 100% 0, 100% 50%, 0 50%)' }}
              />
              <span className="text-3xl font-bold text-brand-primary mt-2">{avgCentiScore}</span>
            </div>
          </div>
        </Card>

        {/* Sentiment Health Card */}
        <Card className="bg-brand-card border border-brand-border p-5 relative flex flex-col justify-between h-[120px]">
          <div className="flex justify-between items-start">
            <span className="text-sm font-medium text-brand-text">Sentiment Health</span>
            <button className="text-brand-muted hover:text-brand-text transition-colors"><MoreVertical size={16} /></button>
          </div>
          <div className="flex items-end">
            <div className="bg-[#064E3B] border border-[#047857]/50 text-[#34D399] px-3 py-1.5 rounded-full flex items-center gap-2 font-medium text-sm">
              <div className="w-2 h-2 rounded-full bg-[#34D399]" />
              Positive
            </div>
          </div>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Engagement Trends */}
        <Card className="lg:col-span-2 bg-brand-card border border-brand-border p-5 flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-sm font-medium text-brand-text">Engagement Trends</h3>
            <select className="bg-brand-bg border border-brand-border text-xs text-brand-muted rounded-md px-2 py-1 outline-none">
              <option>Past 30 days</option>
              <option>Past 7 days</option>
            </select>
          </div>
          <div className="flex-1 min-h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={engagementTrendData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.5}/>
                    <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2A244D" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#8E8AA7', fontSize: 11 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#8E8AA7', fontSize: 11 }} dx={-10} />
                <Tooltip {...chartTooltipStyle} />
                <Area type="monotone" dataKey="value" stroke="#8B5CF6" strokeWidth={3} fillOpacity={1} fill="url(#colorValue)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Sentiment Distribution */}
        <Card className="lg:col-span-1 bg-brand-card border border-brand-border p-5 flex flex-col items-center">
          <h3 className="text-sm font-medium text-brand-text w-full text-left mb-4">Sentiment Distribution</h3>
          <div className="flex-1 w-full flex items-center justify-center min-h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={sentimentPieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={0}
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
          {/* Legend */}
          <div className="flex items-center justify-center gap-4 mt-4 text-xs text-brand-muted">
            <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-[#10B981]" /> Positive</div>
            <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-[#64748B]" /> Neutral</div>
            <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-[#EF4444]" /> Negative</div>
          </div>
        </Card>
      </div>

      {/* Recent Activity */}
      <div className="pt-4">
        <h3 className="text-sm font-bold text-brand-text mb-4">Recent Activity</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-6 relative">
          {/* Vertical line connecting timeline */}
          <div className="absolute left-1.5 top-2 bottom-2 w-px bg-brand-border hidden md:block" />
          
          <div className="flex gap-4 relative">
            <div className="w-3 h-3 mt-1.5 rounded-full bg-brand-primary shadow-[0_0_10px_rgba(139,92,246,0.5)] z-10" />
            <div>
              <p className="text-sm text-brand-text">Recent scraping completed.</p>
              <p className="text-xs text-brand-muted mt-0.5">22 minutes ago</p>
            </div>
          </div>

          <div className="flex gap-4 relative">
            <div className="w-3 h-3 mt-1.5 rounded-full bg-brand-primary shadow-[0_0_10px_rgba(139,92,246,0.5)] z-10" />
            <div>
              <p className="text-sm text-brand-text">Campaign updates in new Sentimentri marketing.</p>
              <p className="text-xs text-brand-muted mt-0.5">19 minutes ago</p>
            </div>
          </div>

          <div className="flex gap-4 relative">
            <div className="w-3 h-3 mt-1.5 rounded-full bg-brand-primary shadow-[0_0_10px_rgba(139,92,246,0.5)] z-10" />
            <div>
              <p className="text-sm text-brand-text">Campaign updates in new Sentimentri.</p>
              <p className="text-xs text-brand-muted mt-0.5">10 minutes ago</p>
            </div>
          </div>

          <div className="flex gap-4 relative">
            <div className="w-3 h-3 mt-1.5 rounded-full bg-brand-primary shadow-[0_0_10px_rgba(139,92,246,0.5)] z-10" />
            <div>
              <p className="text-sm text-brand-text">Campaign updates in new Sentiment marketing.</p>
              <p className="text-xs text-brand-muted mt-0.5">13 minutes ago</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
