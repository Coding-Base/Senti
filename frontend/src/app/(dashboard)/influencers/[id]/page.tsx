'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { 
  ChevronLeft, 
  Globe, 
  Users, 
  TrendingUp, 
  Eye, 
  MessageSquare, 
  Heart
} from 'lucide-react';
import {
  LineChart, Line, RadarChart, Radar, PolarGrid, PolarAngleAxis,
  PolarRadiusAxis, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer
} from 'recharts';
import { Card } from '@/components/ui/Card';
import { ChartWrapper } from '@/components/charts/ChartWrapper';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/api';
import { Influencer } from '@/lib/types';

// Mock data for Centi Score history (last 6 months)
const centiScoreHistory = [
  { month: 'Feb', score: 68 },
  { month: 'Mar', score: 71 },
  { month: 'Apr', score: 69 },
  { month: 'May', score: 74 },
  { month: 'Jun', score: 76 },
  { month: 'Jul', score: 78 },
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

const RADAR_COLORS = ['#8B5CF6', '#10B981', '#3B82F6'];

export default function InfluencerDetail() {
  const { id } = useParams();
  const [influencer, setInfluencer] = useState<Influencer | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const fetchInfluencer = async () => {
      try {
        setIsLoading(true);
        const data = await api.get<Influencer>(`/influencers/${id}/`);
        setInfluencer(data);
      } catch (err: any) {
        setErrorMsg(err.message || 'Failed to load influencer details');
      } finally {
        setIsLoading(false);
      }
    };
    if (id) fetchInfluencer();
  }, [id]);

  if (isLoading) {
    return <div className="text-center py-12 text-brand-muted">Loading influencer details...</div>;
  }

  if (errorMsg || !influencer) {
    return <div className="text-center py-12 text-sentiment-neg">{errorMsg || 'Influencer not found'}</div>;
  }

  return (
    <div className="space-y-8">
      {/* Back Link & Header */}
      <div>
        <Link 
          href="/influencers" 
          className="text-xs font-bold text-brand-muted hover:text-brand-text inline-flex items-center gap-1 mb-4"
        >
          <ChevronLeft size={16} /> Back to Roster
        </Link>
        <div className="flex items-start gap-4">
          <div className="h-16 w-16 rounded-full overflow-hidden bg-brand-border flex items-center justify-center font-bold text-brand-primary text-2xl">
            {influencer.display_name[0].toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-brand-text">{influencer.display_name}</h1>
            <p className="text-sm font-bold text-brand-primary uppercase tracking-wider mt-1">
              {influencer.niche || 'Niche unspecified'}
            </p>
            <div className="flex gap-4 mt-2 text-xs text-brand-muted">
              {influencer.ig_handle && <span>@{influencer.ig_handle} (IG)</span>}
              {influencer.tiktok_handle && <span>@{influencer.tiktok_handle} (TT)</span>}
              {influencer.x_handle && <span>@{influencer.x_handle} (X)</span>}
            </div>
          </div>
        </div>
      </div>

      {/* Top Cards: Centi Score & Authenticity */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="flex items-center justify-between">
          <div>
            <div className="text-xxs uppercase tracking-wider text-brand-muted font-bold">Centi Score</div>
            <div className="text-3xl font-extrabold text-brand-primary mt-1">{influencer.centi_score || 'N/A'}</div>
          </div>
          <div className="text-right">
            <div className="text-xxs uppercase tracking-wider text-brand-muted font-bold">Sentiment Rating</div>
            <span className={`inline-block text-xs font-bold px-3 py-1 rounded-full mt-2 ${
              influencer.sentiment_rating === 'POSITIVE' ? 'bg-sentiment-pos/10 text-sentiment-pos' :
              influencer.sentiment_rating === 'NEGATIVE' ? 'bg-sentiment-neg/10 text-sentiment-neg' :
              'bg-brand-border text-brand-muted'
            }`}>
              {influencer.sentiment_rating}
            </span>
          </div>
        </Card>

        <Card className="flex items-center justify-between">
          <div>
            <div className="text-xxs uppercase tracking-wider text-brand-muted font-bold">Follower Authenticity</div>
            <div className="text-3xl font-extrabold text-brand-text mt-1">
              {influencer.fake_follower_score ? `${influencer.fake_follower_score}%` : 'N/A'} <span className="text-sm text-brand-muted font-normal">Real</span>
            </div>
          </div>
          <div className="text-right">
             <div className="text-xxs uppercase tracking-wider text-brand-muted font-bold">Total Reach</div>
             <div className="text-xl font-bold text-brand-text mt-2">{influencer.total_followers?.toLocaleString() || '0'}</div>
          </div>
        </Card>
      </div>

      {/* Platform Metrics */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider text-brand-muted">
          Platform Metrics Breakdown
        </h3>
        {influencer.platform_metrics && influencer.platform_metrics.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {influencer.platform_metrics.map(pm => (
              <Card key={pm.id} className="space-y-4">
                <div className="flex items-center gap-2 border-b border-brand-border pb-3">
                  <Globe size={18} className="text-brand-primary" />
                  <span className="font-bold text-brand-text text-sm">
                    {pm.platform === 'IG' ? 'Instagram' : pm.platform === 'TT' ? 'TikTok' : pm.platform === 'X' ? 'X (Twitter)' : pm.platform}
                  </span>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center gap-1 text-xxs uppercase tracking-wider text-brand-muted font-bold">
                      <Users size={12} /> Followers
                    </div>
                    <div className="font-bold text-brand-text mt-1">{pm.followers?.toLocaleString() || 0}</div>
                  </div>
                  <div>
                    <div className="flex items-center gap-1 text-xxs uppercase tracking-wider text-brand-muted font-bold">
                      <TrendingUp size={12} /> Engagement Rate
                    </div>
                    <div className="font-bold text-brand-primary mt-1">{pm.engagement_rate}%</div>
                  </div>
                  <div>
                    <div className="flex items-center gap-1 text-xxs uppercase tracking-wider text-brand-muted font-bold">
                      <Eye size={12} /> Avg Views
                    </div>
                    <div className="font-bold text-brand-text mt-1">{pm.avg_views?.toLocaleString() || 0}</div>
                  </div>
                  <div>
                    <div className="flex items-center gap-1 text-xxs uppercase tracking-wider text-brand-muted font-bold">
                      <Heart size={12} /> Avg Likes
                    </div>
                    <div className="font-bold text-brand-text mt-1">{pm.avg_likes?.toLocaleString() || 0}</div>
                  </div>
                  <div className="col-span-2">
                    <div className="flex items-center gap-1 text-xxs uppercase tracking-wider text-brand-muted font-bold">
                      <MessageSquare size={12} /> Avg Comments
                    </div>
                    <div className="font-bold text-brand-text mt-1">{pm.avg_comments?.toLocaleString() || 0}</div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <div className="text-center py-6 text-brand-muted text-xs">
              No platform metrics available for this creator yet.
            </div>
          </Card>
        )}
      </div>

      {/* Centi Score History & Platform Engagement Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Centi Score History Line Chart */}
        <ChartWrapper
          title="Centi Score History"
          subtitle="Score progression over the last 6 months"
          height={300}
        >
          <ResponsiveContainer width="100%" height={300}>
            <LineChart
              data={centiScoreHistory.map((d, i) => ({
                ...d,
                // Adjust final point to real score if available
                score: i === centiScoreHistory.length - 1 && influencer.centi_score
                  ? influencer.centi_score
                  : d.score,
              }))}
              margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
            >
              <defs>
                <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1B182F" />
              <XAxis dataKey="month" tick={{ fill: '#8E8AA7', fontSize: 11 }} axisLine={{ stroke: '#1B182F' }} />
              <YAxis domain={[50, 100]} tick={{ fill: '#8E8AA7', fontSize: 11 }} axisLine={{ stroke: '#1B182F' }} />
              <Tooltip {...chartTooltipStyle} />
              <Line
                type="monotone"
                dataKey="score"
                stroke="#8B5CF6"
                strokeWidth={3}
                dot={{ fill: '#8B5CF6', strokeWidth: 2, r: 5 }}
                activeDot={{ r: 7, fill: '#A78BFA' }}
                name="Centi Score"
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartWrapper>

        {/* Platform Engagement Radar Chart */}
        <ChartWrapper
          title="Platform Engagement Radar"
          subtitle="Engagement metrics comparison across platforms"
          height={300}
        >
          <ResponsiveContainer width="100%" height={300}>
            {(() => {
              const metrics = influencer.platform_metrics && influencer.platform_metrics.length > 0
                ? influencer.platform_metrics
                : null;

              // Normalize metrics to 0–100 scale for radar comparison
              const radarMetrics = ['Followers', 'Eng. Rate', 'Avg Views', 'Avg Likes', 'Avg Comments'];

              if (!metrics) {
                // Fallback mock data
                const mockRadarData = radarMetrics.map((metric) => ({
                  metric,
                  Instagram: Math.floor(Math.random() * 40 + 50),
                  TikTok: Math.floor(Math.random() * 40 + 40),
                  X: Math.floor(Math.random() * 40 + 30),
                }));
                return (
                  <RadarChart data={mockRadarData} cx="50%" cy="50%" outerRadius={100}>
                    <PolarGrid stroke="#1B182F" />
                    <PolarAngleAxis dataKey="metric" tick={{ fill: '#8E8AA7', fontSize: 10 }} />
                    <PolarRadiusAxis tick={{ fill: '#8E8AA7', fontSize: 9 }} domain={[0, 100]} />
                    <Radar name="Instagram" dataKey="Instagram" stroke="#8B5CF6" fill="#8B5CF6" fillOpacity={0.2} strokeWidth={2} />
                    <Radar name="TikTok" dataKey="TikTok" stroke="#10B981" fill="#10B981" fillOpacity={0.2} strokeWidth={2} />
                    <Radar name="X" dataKey="X" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.2} strokeWidth={2} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', color: '#8E8AA7' }} />
                    <Tooltip {...chartTooltipStyle} />
                  </RadarChart>
                );
              }

              // Find max values for normalization
              const maxFollowers = Math.max(...metrics.map(m => m.followers || 1));
              const maxViews = Math.max(...metrics.map(m => m.avg_views || 1));
              const maxLikes = Math.max(...metrics.map(m => m.avg_likes || 1));
              const maxComments = Math.max(...metrics.map(m => m.avg_comments || 1));

              const platformNames: Record<string, string> = { IG: 'Instagram', TT: 'TikTok', X: 'X' };

              const radarData = radarMetrics.map((metric) => {
                const entry: Record<string, string | number> = { metric };
                metrics.forEach((pm) => {
                  const name = platformNames[pm.platform] || pm.platform;
                  switch (metric) {
                    case 'Followers':
                      entry[name] = Math.round(((pm.followers || 0) / maxFollowers) * 100);
                      break;
                    case 'Eng. Rate':
                      entry[name] = Math.min(Math.round((pm.engagement_rate || 0) * 10), 100);
                      break;
                    case 'Avg Views':
                      entry[name] = Math.round(((pm.avg_views || 0) / maxViews) * 100);
                      break;
                    case 'Avg Likes':
                      entry[name] = Math.round(((pm.avg_likes || 0) / maxLikes) * 100);
                      break;
                    case 'Avg Comments':
                      entry[name] = Math.round(((pm.avg_comments || 0) / maxComments) * 100);
                      break;
                  }
                });
                return entry;
              });

              const platformList = metrics.map(pm => platformNames[pm.platform] || pm.platform);

              return (
                <RadarChart data={radarData} cx="50%" cy="50%" outerRadius={100}>
                  <PolarGrid stroke="#1B182F" />
                  <PolarAngleAxis dataKey="metric" tick={{ fill: '#8E8AA7', fontSize: 10 }} />
                  <PolarRadiusAxis tick={{ fill: '#8E8AA7', fontSize: 9 }} domain={[0, 100]} />
                  {platformList.map((name, i) => (
                    <Radar
                      key={name}
                      name={name}
                      dataKey={name}
                      stroke={RADAR_COLORS[i % RADAR_COLORS.length]}
                      fill={RADAR_COLORS[i % RADAR_COLORS.length]}
                      fillOpacity={0.15}
                      strokeWidth={2}
                    />
                  ))}
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', color: '#8E8AA7' }} />
                  <Tooltip {...chartTooltipStyle} />
                </RadarChart>
              );
            })()}
          </ResponsiveContainer>
        </ChartWrapper>
      </div>
    </div>
  );
}
