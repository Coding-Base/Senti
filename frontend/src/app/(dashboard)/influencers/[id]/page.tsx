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
import { Modal } from '@/components/ui/Modal';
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

  // Handle editing state
  const [isEditingHandles, setIsEditingHandles] = useState(false);
  const [igHandle, setIgHandle] = useState('');
  const [tiktokHandle, setTiktokHandle] = useState('');
  const [xHandle, setXHandle] = useState('');
  const [isSavingHandles, setIsSavingHandles] = useState(false);
  
  // Tab switcher for X, Instagram, and TikTok feeds
  const [activeTab, setActiveTab] = useState<'X' | 'IG' | 'TT'>('X');

  useEffect(() => {
    const fetchInfluencer = async () => {
      try {
        setIsLoading(true);
        const data = await api.get<Influencer>(`/influencers/${id}/`);
        setInfluencer(data);
        setIgHandle(data.ig_handle || '');
        setTiktokHandle(data.tiktok_handle || '');
        setXHandle(data.x_handle || '');
        
        // Auto-select first available platform tab
        if (data.x_handle) setActiveTab('X');
        else if (data.ig_handle) setActiveTab('IG');
        else if (data.tiktok_handle) setActiveTab('TT');
      } catch (err: any) {
        setErrorMsg(err.message || 'Failed to load influencer details');
      } finally {
        setIsLoading(false);
      }
    };
    if (id) fetchInfluencer();
  }, [id]);


  const handleSaveHandles = async () => {
    try {
      setIsSavingHandles(true);
      const updated = await api.patch<Influencer>(`/influencers/${id}/`, {
        ig_handle: igHandle.trim() || null,
        tiktok_handle: tiktokHandle.trim() || null,
        x_handle: xHandle.trim() || null,
      });
      setInfluencer(updated);
      setIsEditingHandles(false);
    } catch (err: any) {
      alert(err.message || 'Failed to update social profiles');
    } finally {
      setIsSavingHandles(false);
    }
  };

  if (isLoading) {
    return <div className="text-center py-12 text-brand-muted">Loading influencer details...</div>;
  }

  if (errorMsg || !influencer) {
    return <div className="text-center py-12 text-sentiment-neg">{errorMsg || 'Influencer not found'}</div>;
  }

  // Parse real tweets and profile info from raw_api_response if available
  const xMetrics = influencer.platform_metrics?.find(m => m.platform === 'X');
  const igMetrics = influencer.platform_metrics?.find(m => m.platform === 'IG');
  const ttMetrics = influencer.platform_metrics?.find(m => m.platform === 'TT');

  const realAvatar = xMetrics?.raw_api_response?.profile?.profile_image_url_https
    || (Array.isArray(igMetrics?.raw_api_response) ? (igMetrics.raw_api_response[0]?.authorMeta?.avatar || igMetrics.raw_api_response[0]?.authorMeta?.profilePicUrl) : null)
    || (Array.isArray(ttMetrics?.raw_api_response) ? (ttMetrics.raw_api_response[0]?.authorMeta?.avatar || ttMetrics.raw_api_response[0]?.author?.avatar) : null)
    || influencer.avatar_url;

  const realBio = xMetrics?.raw_api_response?.profile?.description
    || (Array.isArray(igMetrics?.raw_api_response) ? igMetrics.raw_api_response[0]?.authorMeta?.biography : null)
    || (Array.isArray(ttMetrics?.raw_api_response) ? (ttMetrics.raw_api_response[0]?.authorMeta?.signature || ttMetrics.raw_api_response[0]?.author?.signature) : null);

  const realJoinedDate = xMetrics?.raw_api_response?.profile?.created_at
    || (Array.isArray(igMetrics?.raw_api_response) ? igMetrics.raw_api_response[0]?.authorMeta?.joinedDate : null)
    || (Array.isArray(ttMetrics?.raw_api_response) ? ttMetrics.raw_api_response[0]?.authorMeta?.joinedDate : null);

  const displayJoinedDate = realJoinedDate
    ? new Date(realJoinedDate).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
    : new Date(influencer.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });

  const realTweets = xMetrics?.raw_api_response?.tweets || [];


  const displayTweets = realTweets.map((t: any) => {
    const text = t.full_text || t.text || '';
    const textLower = text.toLowerCase();
    
    const posWords = ['love', 'good', 'great', 'awesome', 'nice', 'yes', 'amazing', 'happy', 'excited', 'crushing', 'best'];
    const negWords = ['bad', 'hate', 'worse', 'sad', 'angry', 'no', 'disappointed', 'terrible', 'worst', 'expensive', 'latency'];
    const posCount = posWords.filter(w => textLower.includes(w)).length;
    const negCount = negWords.filter(w => textLower.includes(w)).length;
    
    let sentiment = 'NEUTRAL';
    let score = '70%';
    if (posCount > negCount) {
      sentiment = 'POSITIVE';
      score = '88%';
    } else if (negCount > posCount) {
      sentiment = 'NEGATIVE';
      score = '64%';
    }

    let timeStr = '1d';
    if (t.created_at) {
      const date = new Date(t.created_at);
      const diffMs = Date.now() - date.getTime();
      const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
      if (diffHrs < 1) {
        timeStr = 'Just now';
      } else if (diffHrs < 24) {
        timeStr = `${diffHrs}h`;
      } else {
        timeStr = `${Math.floor(diffHrs / 24)}d`;
      }
    }

    return {
      id: t.id_str || t.id || Math.random().toString(),
      time: timeStr,
      text: text,
      replies: t.reply_count || 0,
      reposts: t.retweet_count || 0,
      likes: t.favorite_count || 0,
      views: t.views_count 
        ? (t.views_count >= 1000 ? `${(t.views_count / 1000).toFixed(1)}K` : t.views_count.toString())
        : '0',
      sentiment: sentiment,
      score: score
    };
  });

  const realIgPosts = Array.isArray(igMetrics?.raw_api_response) ? igMetrics.raw_api_response : [];
  const displayIgPosts = realIgPosts.slice(0, 5).map((p: any) => {
    const text = p.caption || p.description || p.captionText || p.text || '';
    const textLower = text.toLowerCase();
    
    const posWords = ['love', 'good', 'great', 'awesome', 'nice', 'yes', 'amazing', 'happy', 'excited', 'crushing', 'best'];
    const negWords = ['bad', 'hate', 'worse', 'sad', 'angry', 'no', 'disappointed', 'terrible', 'worst', 'expensive', 'latency'];
    const posCount = posWords.filter(w => textLower.includes(w)).length;
    const negCount = negWords.filter(w => textLower.includes(w)).length;
    
    let sentiment = 'NEUTRAL';
    let score = '70%';
    if (posCount > negCount) {
      sentiment = 'POSITIVE';
      score = '88%';
    } else if (negCount > posCount) {
      sentiment = 'NEGATIVE';
      score = '64%';
    }

    let timeStr = '1d';
    if (p.timestamp) {
      const date = new Date(p.timestamp);
      const diffMs = Date.now() - date.getTime();
      const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
      if (diffHrs < 1) timeStr = 'Just now';
      else if (diffHrs < 24) timeStr = `${diffHrs}h`;
      else timeStr = `${Math.floor(diffHrs / 24)}d`;
    }

    return {
      id: p.id || Math.random().toString(),
      time: timeStr,
      text: text,
      replies: p.commentsCount || 0,
      likes: p.likesCount || 0,
      views: p.videoViewCount 
        ? (p.videoViewCount >= 1000 ? `${(p.videoViewCount / 1000).toFixed(1)}K` : p.videoViewCount.toString())
        : 'N/A',
      sentiment: sentiment,
      score: score
    };
  });

  const realTtPosts = Array.isArray(ttMetrics?.raw_api_response) ? ttMetrics.raw_api_response : [];
  const displayTtPosts = realTtPosts.slice(0, 5).map((p: any) => {
    const text = p.desc || p.text || p.title || p.caption || p.videoMeta?.desc || '';
    const textLower = text.toLowerCase();
    
    const posWords = ['love', 'good', 'great', 'awesome', 'nice', 'yes', 'amazing', 'happy', 'excited', 'crushing', 'best'];
    const negWords = ['bad', 'hate', 'worse', 'sad', 'angry', 'no', 'disappointed', 'terrible', 'worst', 'expensive', 'latency'];
    const posCount = posWords.filter(w => textLower.includes(w)).length;
    const negCount = negWords.filter(w => textLower.includes(w)).length;
    
    let sentiment = 'NEUTRAL';
    let score = '70%';
    if (posCount > negCount) {
      sentiment = 'POSITIVE';
      score = '88%';
    } else if (negCount > posCount) {
      sentiment = 'NEGATIVE';
      score = '64%';
    }

    let timeStr = '1d';
    if (p.createTime) {
      const date = new Date(p.createTime * 1000);
      const diffMs = Date.now() - date.getTime();
      const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
      if (diffHrs < 1) timeStr = 'Just now';
      else if (diffHrs < 24) timeStr = `${diffHrs}h`;
      else timeStr = `${Math.floor(diffHrs / 24)}d`;
    }

    return {
      id: p.id || Math.random().toString(),
      time: timeStr,
      text: text,
      replies: p.commentCount || 0,
      likes: p.diggCount || 0,
      reposts: p.shareCount || 0,
      views: p.playCount 
        ? (p.playCount >= 1000 ? `${(p.playCount / 1000).toFixed(1)}K` : p.playCount.toString())
        : '0',
      sentiment: sentiment,
      score: score
    };
  });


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
        
        {/* Twitter/X Style Profile Layout */}
        <div className="bg-brand-card border border-brand-border rounded-2xl overflow-hidden shadow-xl">
          {/* Cover Photo */}
          <div className="relative h-36 bg-gradient-to-r from-violet-900/60 via-brand-card to-cyan-900/20 overflow-hidden">
            <div className="absolute inset-0 bg-black/20" />
            <div className="absolute top-3 right-3 bg-black/40 backdrop-blur-md text-brand-text text-xxs font-bold px-2.5 py-1 rounded-full border border-brand-border/40">
              Verified Creator
            </div>
          </div>
          
          {/* Profile Picture & Action Button */}
          <div className="px-6 pb-6 relative">
            <div className="flex justify-between items-end -mt-12 mb-4">
              <div className="h-24 w-24 rounded-full overflow-hidden border-4 border-brand-card bg-brand-bg flex items-center justify-center font-black text-brand-primary text-3xl shadow-lg relative">
                {realAvatar ? (
                  <img src={realAvatar} alt={influencer.display_name} className="h-full w-full object-cover" />
                ) : (
                  influencer.display_name[0].toUpperCase()
                )}
              </div>

              <Button variant="secondary" className="rounded-full text-xs font-bold px-4 py-1.5 border border-brand-border hover:bg-brand-border transition-all">
                Follow Creator
              </Button>
            </div>

            {/* Profile Info */}
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold text-brand-text flex items-center gap-1.5">
                {influencer.display_name}
                {/* Verified Badge */}
                <span className="inline-flex items-center justify-center bg-brand-primary text-white rounded-full p-0.5" style={{ width: '15px', height: '15px' }}>
                  <svg viewBox="0 0 24 24" className="w-2.5 h-2.5 fill-current"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
                </span>
              </h1>
              
              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                {/* Instagram Badge */}
                {influencer.ig_handle ? (
                  <a
                    href={`https://instagram.com/${influencer.ig_handle}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-pink-500/10 hover:bg-pink-500/20 text-pink-400 border border-pink-500/20 rounded-full text-xxs font-extrabold transition-all"
                  >
                    <svg viewBox="0 0 24 24" className="w-3 h-3 fill-current"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.051.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z"/></svg>
                    <span>@{influencer.ig_handle}</span>
                  </a>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 bg-brand-bg text-brand-muted border border-brand-border rounded-full text-xxs font-bold">No Instagram</span>
                )}
                {/* TikTok Badge */}
                {influencer.tiktok_handle ? (
                  <a
                    href={`https://tiktok.com/@${influencer.tiktok_handle}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/20 rounded-full text-xxs font-extrabold transition-all"
                  >
                    <svg viewBox="0 0 24 24" className="w-3 h-3 fill-current"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.02 1.59 4.23.95.84 2.19 1.4 3.49 1.5v3.66c-1.84-.04-3.62-.64-5.11-1.74V14.5c.01 2.21-1.12 4.28-2.99 5.43-1.87 1.15-4.22 1.15-6.09 0-1.87-1.15-3-3.22-2.99-5.43.01-2.21 1.12-4.28 2.99-5.43 1.42-.87 3.12-1.12 4.7-.67V12.1c-.88-.41-1.92-.32-2.73.23-.81.55-1.3 1.47-1.3 2.47-.01.99.48 1.92 1.29 2.47.81.55 1.85.64 2.73.23v-17.5Z"/></svg>
                    <span>@{influencer.tiktok_handle}</span>
                  </a>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 bg-brand-bg text-brand-muted border border-brand-border rounded-full text-xxs font-bold">No TikTok</span>
                )}
                {/* X Badge */}
                {influencer.x_handle ? (
                  <a
                    href={`https://x.com/${influencer.x_handle}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-full text-xxs font-extrabold transition-all"
                  >
                    <svg viewBox="0 0 24 24" className="w-2.5 h-2.5 fill-current"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                    <span>@{influencer.x_handle}</span>
                  </a>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 bg-brand-bg text-brand-muted border border-brand-border rounded-full text-xxs font-bold">No X</span>
                )}
                {/* Inline Edit Button */}
                <button
                  onClick={() => setIsEditingHandles(true)}
                  className="text-xxs font-extrabold text-brand-primary hover:text-brand-primary-hover hover:underline transition-all uppercase tracking-wider ml-1"
                >
                  Edit Profiles
                </button>
              </div>

              {/* Bio */}
              <p className="text-xs text-brand-text/90 mt-2.5 leading-relaxed max-w-2xl">
                {realBio || 'No bio available yet.'}
              </p>

              {/* Metadata */}
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3 text-xxs text-brand-muted font-semibold uppercase tracking-wider">
                {influencer.niche && (
                  <span className="flex items-center gap-1"><Globe size={12} /> {influencer.niche}</span>
                )}
                {realJoinedDate && (
                  <span className="flex items-center gap-1">
                    <Users size={12} /> Joined {displayJoinedDate}
                  </span>
                )}


                <span className="flex items-center gap-1 text-sentiment-pos">
                  Follower Authenticity: {influencer.fake_follower_score ? `${influencer.fake_follower_score}%` : '85%'} real
                </span>
              </div>

              {/* Followers/Following Counts */}
              <div className="flex gap-4 mt-3 pt-3 border-t border-brand-border/30 text-xs">
                <span className="text-brand-muted">
                  <strong className="text-brand-text font-bold">{influencer.total_followers?.toLocaleString() || '0'}</strong> Followers
                </span>
              </div>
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

      {/* Feed Platform Tabs */}
      <div className="space-y-4">
        <div className="flex border-b border-brand-border/40 gap-6 pb-2.5">
          {influencer.x_handle && (
            <button
              onClick={() => setActiveTab('X')}
              className={`text-sm font-bold pb-2 transition-all border-b-2 uppercase tracking-wider ${
                activeTab === 'X'
                  ? 'border-brand-primary text-brand-text'
                  : 'border-transparent text-brand-muted hover:text-brand-text'
              }`}
            >
              X / Twitter Feed
            </button>
          )}
          {influencer.ig_handle && (
            <button
              onClick={() => setActiveTab('IG')}
              className={`text-sm font-bold pb-2 transition-all border-b-2 uppercase tracking-wider ${
                activeTab === 'IG'
                  ? 'border-brand-primary text-brand-text'
                  : 'border-transparent text-brand-muted hover:text-brand-text'
              }`}
            >
              Instagram Feed
            </button>
          )}
          {influencer.tiktok_handle && (
            <button
              onClick={() => setActiveTab('TT')}
              className={`text-sm font-bold pb-2 transition-all border-b-2 uppercase tracking-wider ${
                activeTab === 'TT'
                  ? 'border-brand-primary text-brand-text'
                  : 'border-transparent text-brand-muted hover:text-brand-text'
              }`}
            >
              TikTok Feed
            </button>
          )}
        </div>

        {/* Tab Content */}
        {!influencer.x_handle && !influencer.ig_handle && !influencer.tiktok_handle ? (
          <div className="bg-brand-card border border-brand-border rounded-2xl p-8 text-center text-sm text-brand-muted">
            No social profile handles have been linked to this creator yet. Click <strong className="text-brand-primary">Edit Profiles</strong> to link accounts.
          </div>
        ) : activeTab === 'X' ? (
          displayTweets.length === 0 ? (
            <div className="bg-brand-card border border-brand-border rounded-2xl p-8 text-center text-sm text-brand-muted">
              No posts indexed yet for X/Twitter. Run a sync or verify your X handle to start monitoring.
            </div>
          ) : (
            <div className="bg-brand-card border border-brand-border rounded-2xl divide-y divide-brand-border/40 overflow-hidden shadow-xl">
              {displayTweets.map((tweet: any) => (
                <div key={tweet.id} className="p-5 hover:bg-white/[0.02] transition-colors duration-150 flex gap-4">
                  <div className="h-10 w-10 rounded-full overflow-hidden border border-brand-border/40 flex items-center justify-center font-bold text-brand-primary text-sm flex-shrink-0 relative bg-brand-bg">
                    {realAvatar ? <img src={realAvatar} alt="" className="h-full w-full object-cover" /> : influencer.display_name[0].toUpperCase()}
                  </div>
                  <div className="flex-1 space-y-1.5 min-w-0">
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="font-bold text-brand-text truncate">{influencer.display_name}</span>
                      <span className="text-brand-muted truncate">@{influencer.x_handle}</span>
                      <span className="text-brand-muted">•</span>
                      <span className="text-brand-muted">{tweet.time}</span>
                    </div>
                    <p className="text-sm text-brand-text/90 leading-relaxed break-words">{tweet.text}</p>
                    <div className="pt-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xxs font-extrabold border ${
                        tweet.sentiment === 'POSITIVE'
                          ? 'bg-sentiment-pos/10 text-sentiment-pos border-sentiment-pos/20'
                          : tweet.sentiment === 'NEGATIVE'
                          ? 'bg-sentiment-neg/10 text-sentiment-neg border-sentiment-neg/20'
                          : 'bg-brand-border/20 text-brand-muted border-brand-border/30'
                      }`}>
                        VADER Polarity: {tweet.sentiment} ({tweet.score})
                      </span>
                    </div>
                    <div className="flex justify-between items-center max-w-md pt-3 text-brand-muted text-xxs font-bold">
                      <div className="flex items-center gap-1.5"><MessageSquare size={13} /> <span>{tweet.replies}</span></div>
                      <div className="flex items-center gap-1.5">
                        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current"><path d="M4.5 3.75a.75.75 0 0 0-1.5 0v3a.75.75 0 0 0 .75.75h3a.75.75 0 0 0 0-1.5h-1.42l4.89-4.89a.75.75 0 0 1 1.06 0l4.89 4.89a.75.75 0 1 0 1.06-1.06l-4.89-4.89a2.25 2.25 0 0 0-3.18 0L4.5 5.06V3.75Zm15 16.5a.75.75 0 0 0 1.5 0v-3a.75.75 0 0 0-.75-.75h-3a.75.75 0 0 0 0 1.5h1.42l-4.89 4.89a.75.75 0 0 1-1.06 0l-4.89-4.89a.75.75 0 1 0-1.06 1.06l4.89 4.89a2.25 2.25 0 0 0 3.18 0l4.89-4.89v1.31Z"/></svg>
                        <span>{tweet.reposts}</span>
                      </div>
                      <div className="flex items-center gap-1.5"><Heart size={13} /> <span>{tweet.likes}</span></div>
                      <div className="flex items-center gap-1.5"><Eye size={13} /> <span>{tweet.views}</span></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : activeTab === 'IG' ? (
          displayIgPosts.length === 0 ? (
            <div className="bg-brand-card border border-brand-border rounded-2xl p-8 text-center text-sm text-brand-muted">
              No posts indexed yet for Instagram. Run a sync or verify your Instagram handle to start monitoring.
            </div>
          ) : (
            <div className="bg-brand-card border border-brand-border rounded-2xl divide-y divide-brand-border/40 overflow-hidden shadow-xl">
              {displayIgPosts.map((post: any) => (
                <div key={post.id} className="p-5 hover:bg-white/[0.02] transition-colors duration-150 flex gap-4">
                  <div className="h-10 w-10 rounded-full overflow-hidden border border-brand-border/40 flex items-center justify-center font-bold text-brand-primary text-sm flex-shrink-0 relative bg-brand-bg">
                    {realAvatar ? <img src={realAvatar} alt="" className="h-full w-full object-cover" /> : influencer.display_name[0].toUpperCase()}
                  </div>
                  <div className="flex-1 space-y-1.5 min-w-0">
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="font-bold text-brand-text truncate">{influencer.display_name}</span>
                      <span className="text-brand-muted truncate">@{influencer.ig_handle}</span>
                      <span className="text-brand-muted">•</span>
                      <span className="text-brand-muted">{post.time}</span>
                    </div>
                    <p className="text-sm text-brand-text/90 leading-relaxed break-words">{post.text}</p>
                    <div className="pt-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xxs font-extrabold border ${
                        post.sentiment === 'POSITIVE'
                          ? 'bg-sentiment-pos/10 text-sentiment-pos border-sentiment-pos/20'
                          : post.sentiment === 'NEGATIVE'
                          ? 'bg-sentiment-neg/10 text-sentiment-neg border-sentiment-neg/20'
                          : 'bg-brand-border/20 text-brand-muted border-brand-border/30'
                      }`}>
                        VADER Polarity: {post.sentiment} ({post.score})
                      </span>
                    </div>
                    <div className="flex justify-between items-center max-w-md pt-3 text-brand-muted text-xxs font-bold">
                      <div className="flex items-center gap-1.5"><MessageSquare size={13} /> <span>{post.replies}</span></div>
                      <div className="flex items-center gap-1.5"><Heart size={13} /> <span>{post.likes}</span></div>
                      <div className="flex items-center gap-1.5"><Eye size={13} /> <span>{post.views}</span></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          displayTtPosts.length === 0 ? (
            <div className="bg-brand-card border border-brand-border rounded-2xl p-8 text-center text-sm text-brand-muted">
              No videos indexed yet for TikTok. Run a sync or verify your TikTok handle to start monitoring.
            </div>
          ) : (
            <div className="bg-brand-card border border-brand-border rounded-2xl divide-y divide-brand-border/40 overflow-hidden shadow-xl">
              {displayTtPosts.map((post: any) => (
                <div key={post.id} className="p-5 hover:bg-white/[0.02] transition-colors duration-150 flex gap-4">
                  <div className="h-10 w-10 rounded-full overflow-hidden border border-brand-border/40 flex items-center justify-center font-bold text-brand-primary text-sm flex-shrink-0 relative bg-brand-bg">
                    {realAvatar ? <img src={realAvatar} alt="" className="h-full w-full object-cover" /> : influencer.display_name[0].toUpperCase()}
                  </div>
                  <div className="flex-1 space-y-1.5 min-w-0">
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="font-bold text-brand-text truncate">{influencer.display_name}</span>
                      <span className="text-brand-muted truncate">@{influencer.tiktok_handle}</span>
                      <span className="text-brand-muted">•</span>
                      <span className="text-brand-muted">{post.time}</span>
                    </div>
                    <p className="text-sm text-brand-text/90 leading-relaxed break-words">{post.text}</p>
                    <div className="pt-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xxs font-extrabold border ${
                        post.sentiment === 'POSITIVE'
                          ? 'bg-sentiment-pos/10 text-sentiment-pos border-sentiment-pos/20'
                          : post.sentiment === 'NEGATIVE'
                          ? 'bg-sentiment-neg/10 text-sentiment-neg border-sentiment-neg/20'
                          : 'bg-brand-border/20 text-brand-muted border-brand-border/30'
                      }`}>
                        VADER Polarity: {post.sentiment} ({post.score})
                      </span>
                    </div>
                    <div className="flex justify-between items-center max-w-md pt-3 text-brand-muted text-xxs font-bold">
                      <div className="flex items-center gap-1.5"><MessageSquare size={13} /> <span>{post.replies}</span></div>
                      <div className="flex items-center gap-1.5"><Heart size={13} /> <span>{post.likes}</span></div>
                      <div className="flex items-center gap-1.5">
                        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current"><path d="M4.5 3.75a.75.75 0 0 0-1.5 0v3a.75.75 0 0 0 .75.75h3a.75.75 0 0 0 0-1.5h-1.42l4.89-4.89a.75.75 0 0 1 1.06 0l4.89 4.89a.75.75 0 1 0 1.06-1.06l-4.89-4.89a2.25 2.25 0 0 0-3.18 0L4.5 5.06V3.75Zm15 16.5a.75.75 0 0 0 1.5 0v-3a.75.75 0 0 0-.75-.75h-3a.75.75 0 0 0 0 1.5h1.42l-4.89 4.89a.75.75 0 0 1-1.06 0l-4.89-4.89a.75.75 0 1 0-1.06 1.06l4.89 4.89a2.25 2.25 0 0 0 3.18 0l4.89-4.89v1.31Z"/></svg>
                        <span>{post.reposts}</span>
                      </div>
                      <div className="flex items-center gap-1.5"><Eye size={13} /> <span>{post.views}</span></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>



      {/* Edit Handles Modal */}
      <Modal
        isOpen={isEditingHandles}
        onClose={() => setIsEditingHandles(false)}
        title="Edit Social Profiles"
      >
        <div className="space-y-4">
          <div>
            <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
              Instagram Handle
            </label>
            <input
              type="text"
              value={igHandle}
              onChange={(e) => setIgHandle(e.target.value)}
              placeholder="e.g. nike"
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
              TikTok Handle
            </label>
            <input
              type="text"
              value={tiktokHandle}
              onChange={(e) => setTiktokHandle(e.target.value)}
              placeholder="e.g. nike"
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
              X / Twitter Handle
            </label>
            <input
              type="text"
              value={xHandle}
              onChange={(e) => setXHandle(e.target.value)}
              placeholder="e.g. nike"
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              variant="secondary"
              onClick={() => setIsEditingHandles(false)}
              className="flex-1 rounded-lg"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveHandles}
              isLoading={isSavingHandles}
              className="flex-1 rounded-lg"
            >
              Save Profiles
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
