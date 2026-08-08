'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { 
  PlusCircle, 
  Search,
  RefreshCw,
  SlidersHorizontal,
  Layers,
  Sparkles,
  UserCheck,
  Zap
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/stores/authStore';
import { api, BASE_URL } from '@/lib/api';
import { Influencer } from '@/lib/types';

export default function InfluencersRoster() {
  const { activeWorkspace } = useAuthStore();
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshingAll, setIsRefreshingAll] = useState(false);
  const [search, setSearch] = useState('');

  // Filter state
  const [platformFilters, setPlatformFilters] = useState<{ ig: boolean; tiktok: boolean; x: boolean }>({
    ig: false, tiktok: false, x: false
  });
  const [sentiRange, setSentiRange] = useState<[number, number]>([0, 100]);
  const [selectedBadge, setSelectedBadge] = useState<string>('ALL');
  const [sortOption, setSortOption] = useState('senti_desc');
  
  // Add modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [igUrl, setIgUrl] = useState('');
  const [tiktokUrl, setTiktokUrl] = useState('');
  const [xUrl, setXUrl] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [niche, setNiche] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Audience Authenticity toggle
  const [showAuthScores, setShowAuthScores] = useState(false);

  // Fetch influencers
  const loadInfluencers = async () => {
    if (!activeWorkspace) return;
    try {
      setIsLoading(true);
      const data = await api.get<any>('/influencers/', {
        params: { workspace_id: activeWorkspace.id }
      });
      setInfluencers(Array.isArray(data) ? data : (data.results || []));
    } catch (err) {
      console.error('Failed to load influencers:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const loadWorkspaceSettings = async () => {
    if (!activeWorkspace) return;
    try {
      const data = await api.get<any>(`/influencers/workspace-settings/?workspace_id=${activeWorkspace.id}`);
      setShowAuthScores(data.show_authenticity_scores);
    } catch (err) {
      console.error('Failed to load workspace settings:', err);
    }
  };

  useEffect(() => {
    loadInfluencers();
    loadWorkspaceSettings();
  }, [activeWorkspace]);

  // Handle batch refresh / recalculate scores
  const handleRefreshAll = async () => {
    if (influencers.length === 0) return;
    setIsRefreshingAll(true);
    try {
      // Trigger refresh on all visible influencers
      await Promise.allSettled(
        influencers.map(inf => api.post(`/influencers/${inf.id}/refresh/`, {}))
      );
      // Wait 1 second before reloading list to reflect newly initiated syncs
      setTimeout(() => {
        loadInfluencers();
        setIsRefreshingAll(false);
      }, 1200);
    } catch (err) {
      console.error('Failed to trigger bulk recalculate:', err);
      setIsRefreshingAll(false);
    }
  };

  // Form submit handler
  const handleAddInfluencer = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!activeWorkspace) {
      setErrorMsg("Active workspace is not loaded or selected. Please select a workspace first.");
      return;
    }

    if (!igUrl.trim() && !tiktokUrl.trim() && !xUrl.trim()) {
      setErrorMsg("Please provide at least one platform profile link (Instagram, TikTok, or X).");
      return;
    }

    const validateUrl = (url: string, domain: string) => {
      const lower = url.trim().toLowerCase();
      if (!lower) return true;
      if (lower.startsWith('http') || lower.startsWith('www') || lower.includes('.com')) {
        return lower.includes(domain);
      }
      return true;
    };

    if (!validateUrl(igUrl, 'instagram.com')) {
      setErrorMsg("Instagram profile link must be a valid instagram.com URL.");
      return;
    }
    if (!validateUrl(tiktokUrl, 'tiktok.com')) {
      setErrorMsg("TikTok profile link must be a valid tiktok.com URL.");
      return;
    }
    if (!validateUrl(xUrl, 'x.com') && !validateUrl(xUrl, 'twitter.com')) {
      setErrorMsg("X profile link must be a valid x.com or twitter.com URL.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      await api.post('/influencers/', {
        workspace_id: activeWorkspace.id,
        display_name: displayName,
        niche: niche,
        ig_url: igUrl.trim(),
        tiktok_url: tiktokUrl.trim(),
        x_url: xUrl.trim()
      });

      setIgUrl('');
      setTiktokUrl('');
      setXUrl('');
      setDisplayName('');
      setNiche('');
      setIsModalOpen(false);
      
      await loadInfluencers();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to add influencer. Please check your inputs.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper to determine Senti Score tier label & styling
  const getSentiBadge = (score: number) => {
    if (score >= 90) return { label: 'Elite', classes: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' };
    if (score >= 75) return { label: 'Strong', classes: 'bg-blue-500/20 text-blue-400 border-blue-500/30' };
    if (score >= 60) return { label: 'Average', classes: 'bg-amber-500/20 text-amber-400 border-amber-500/30' };
    return { label: 'Below Average', classes: 'bg-rose-500/20 text-rose-400 border-rose-500/30' };
  };

  // Filter + sort logic
  const filtered = useMemo(() => {
    let result = influencers.filter((i) =>
      i.display_name.toLowerCase().includes(search.toLowerCase()) ||
      (i.niche && i.niche.toLowerCase().includes(search.toLowerCase())) ||
      (i.ig_handle && i.ig_handle.toLowerCase().includes(search.toLowerCase())) ||
      (i.tiktok_handle && i.tiktok_handle.toLowerCase().includes(search.toLowerCase())) ||
      (i.x_handle && i.x_handle.toLowerCase().includes(search.toLowerCase()))
    );

    // Platform filters
    if (platformFilters.ig) result = result.filter((i) => !!i.ig_handle);
    if (platformFilters.tiktok) result = result.filter((i) => !!i.tiktok_handle);
    if (platformFilters.x) result = result.filter((i) => !!i.x_handle);

    // Senti score range
    result = result.filter((i) => {
      const s = i.senti_score ?? i.centi_score ?? 0;
      return s >= sentiRange[0] && s <= sentiRange[1];
    });

    // Badge filter
    if (selectedBadge !== 'ALL') {
      result = result.filter((i) => {
        const s = i.senti_score ?? i.centi_score ?? 0;
        const badge = getSentiBadge(s).label;
        return badge.toUpperCase() === selectedBadge;
      });
    }

    // Sort
    switch (sortOption) {
      case 'senti_desc':
        result.sort((a, b) => (b.senti_score ?? b.centi_score ?? 0) - (a.senti_score ?? a.centi_score ?? 0));
        break;
      case 'senti_asc':
        result.sort((a, b) => (a.senti_score ?? a.centi_score ?? 0) - (b.senti_score ?? b.centi_score ?? 0));
        break;
      case 'name_az':
        result.sort((a, b) => a.display_name.localeCompare(b.display_name));
        break;
      case 'followers':
        result.sort((a, b) => (b.total_followers || 0) - (a.total_followers || 0));
        break;
    }

    return result;
  }, [influencers, search, platformFilters, sentiRange, selectedBadge, sortOption]);

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Header & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-brand-border pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-extrabold text-brand-text tracking-tight">
              Creator Roster
            </h1>
            <span className="bg-brand-primary/15 text-brand-primary border border-brand-primary/30 text-xxs font-extrabold uppercase px-2.5 py-0.5 rounded-full flex items-center gap-1">
              <Sparkles size={11} className="animate-pulse" /> Senti Score v1.0 Enabled
            </span>
          </div>
          <p className="text-sm text-brand-muted mt-1">
            {filtered.length} creators verified and scored across Instagram, TikTok, and X.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-64">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search creator, handle, niche..."
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-xs rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:border-brand-primary transition-colors"
            />
            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-brand-muted">
              <Search size={16} />
            </div>
          </div>

          <Button 
            variant="secondary"
            onClick={handleRefreshAll}
            disabled={isRefreshingAll}
            className="inline-flex items-center gap-2 text-xs py-2.5 px-3.5 border border-brand-border"
            title="Trigger profile re-scrape and recalculate 4-component Senti Scores"
          >
            <RefreshCw size={14} className={isRefreshingAll ? 'animate-spin text-brand-primary' : ''} />
            {isRefreshingAll ? 'Recalculating...' : 'Recalculate All'}
          </Button>

          <Button 
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 bg-gradient-to-r from-brand-primary to-purple-600 hover:from-brand-primary/90 hover:to-purple-600/90 text-white border-0 py-2.5 px-4 text-xs font-extrabold shadow-md"
          >
            <PlusCircle size={15} />
            Add Creator Profile
          </Button>
        </div>
      </div>

      {/* Filter Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-brand-card/60 border border-brand-border p-3.5 rounded-2xl shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setPlatformFilters({ ig: false, tiktok: false, x: false })}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-colors flex items-center gap-1.5 ${
              !platformFilters.ig && !platformFilters.tiktok && !platformFilters.x
                ? 'bg-brand-primary text-white shadow-sm'
                : 'bg-brand-bg text-brand-muted border border-brand-border hover:text-brand-text'
            }`}
          >
            <Layers size={13} />
            All Platforms
          </button>
          
          <button
            onClick={() => setPlatformFilters(p => ({ ...p, ig: !p.ig }))}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors flex items-center gap-1.5 border ${
              platformFilters.ig ? 'bg-pink-500 text-white border-pink-500 shadow-sm' : 'bg-pink-500/10 text-pink-400 border-pink-500/20 hover:bg-pink-500/20'
            }`}
          >
            <Image src="/instagram.png" alt="IG" width={14} height={14} /> Instagram
          </button>

          <button
            onClick={() => setPlatformFilters(p => ({ ...p, tiktok: !p.tiktok }))}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors flex items-center gap-1.5 border ${
              platformFilters.tiktok ? 'bg-cyan-400 text-black border-cyan-400 shadow-sm' : 'bg-cyan-400/10 text-cyan-300 border-cyan-400/20 hover:bg-cyan-400/20'
            }`}
          >
            <Image src="/tiktok.png" alt="TT" width={14} height={14} /> TikTok
          </button>

          <button
            onClick={() => setPlatformFilters(p => ({ ...p, x: !p.x }))}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors flex items-center gap-1.5 border ${
              platformFilters.x ? 'bg-white text-black border-white shadow-sm' : 'bg-white/10 text-slate-200 border-white/20 hover:bg-white/20'
            }`}
          >
            <Image src="/twitter.png" alt="X" width={14} height={14} /> X (Twitter)
          </button>

          <div className="h-5 w-[1px] bg-brand-border hidden md:block mx-1" />

          {/* Senti Score Badges Filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {['ALL', 'ELITE', 'STRONG', 'AVERAGE'].map((badge) => (
              <button
                key={badge}
                type="button"
                onClick={() => setSelectedBadge(badge)}
                className={`text-[11px] font-black uppercase px-2.5 py-1 rounded-lg border transition-all ${
                  selectedBadge === badge
                    ? 'bg-purple-600/30 text-purple-300 border-purple-500 shadow'
                    : 'bg-brand-bg text-brand-muted border-brand-border hover:text-brand-text'
                }`}
              >
                {badge === 'ALL' ? 'Any Tier' : badge}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-4">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold text-brand-muted">Senti Score ≥ {sentiRange[0]}</span>
            <input
              type="range"
              min={0}
              max={100}
              value={sentiRange[0]}
              onChange={(e) => setSentiRange([Math.min(Number(e.target.value), sentiRange[1]), sentiRange[1]])}
              className="w-24 accent-brand-primary h-1.5 bg-brand-border rounded-full appearance-none cursor-pointer"
            />
          </div>

          <select
            value={sortOption}
            onChange={(e) => setSortOption(e.target.value)}
            className="bg-brand-bg border border-brand-border text-brand-text text-xs font-bold rounded-xl px-3 py-2 focus:outline-none focus:border-brand-primary appearance-none cursor-pointer pr-8 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxNiIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IiM4RThBQTciIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cG9seWxpbmUgcG9pbnRzPSI2IDkgMTIgMTUgMTggOSI+PC9wb2x5bGluZT48L3N2Zz4=')] bg-no-repeat bg-[right_10px_center]"
          >
            <option value="senti_desc">Sort: Senti Score (High → Low)</option>
            <option value="senti_asc">Sort: Senti Score (Low → High)</option>
            <option value="name_az">Sort: Name (A → Z)</option>
            <option value="followers">Sort: Audience Pool Size</option>
          </select>
        </div>
      </div>

      {/* Influencer Grid */}
      {isLoading ? (
        <div className="text-center py-16 text-brand-muted font-bold text-sm">
          Loading creator roster & calculating Senti Scores...
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 bg-brand-card border border-brand-border rounded-2xl text-brand-muted space-y-2">
          <p className="text-base font-bold text-brand-text">No matching influencers found in active filters</p>
          <p className="text-xs">Try adjusting your platform or Senti Score threshold filters above.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filtered.map((inf) => {
            const authScore = inf.fake_follower_score || 0;
            const score = inf.senti_score ?? inf.centi_score ?? 0;
            const badge = getSentiBadge(score);
            const avatarSrc = `${BASE_URL}/influencers/${inf.id}/avatar/`;
            
            return (
              <Link href={`/influencers/${inf.id}`} key={inf.id} className="block group">
                <Card className="p-5 bg-brand-card border border-brand-border rounded-2xl relative flex flex-col justify-between h-full group-hover:border-brand-primary/60 group-hover:shadow-[0_0_25px_rgba(139,92,246,0.15)] transition-all duration-300">
                  
                  {/* Profile Top Row */}
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="relative h-12 w-12 rounded-full overflow-hidden bg-brand-bg border border-brand-border flex-shrink-0 flex items-center justify-center font-bold text-brand-text text-lg shadow-inner">
                        {/* Try serving via our proxy avatar endpoint to prevent broken referrers */}
                        <img 
                          src={avatarSrc} 
                          onError={(e) => {
                            (e.target as any).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(inf.display_name)}&background=1e1e2d&color=fff&size=150`;
                          }}
                          alt={inf.display_name} 
                          className="w-full h-full object-cover" 
                        />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-extrabold text-brand-text truncate group-hover:text-brand-primary transition-colors">
                          {inf.display_name}
                        </h3>
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {inf.ig_handle && (
                            <span className="flex items-center justify-center w-4.5 h-4.5 rounded-full overflow-hidden bg-pink-500 p-0.5" title={`IG: ${inf.ig_handle}`}>
                              <Image src="/instagram.png" alt="IG" width={14} height={14} className="w-full h-full object-cover" />
                            </span>
                          )}
                          {inf.tiktok_handle && (
                            <span className="flex items-center justify-center w-4.5 h-4.5 rounded-full overflow-hidden bg-cyan-400 p-0.5" title={`TT: ${inf.tiktok_handle}`}>
                              <Image src="/tiktok.png" alt="TT" width={14} height={14} className="w-full h-full object-cover" />
                            </span>
                          )}
                          {inf.x_handle && (
                            <span className="flex items-center justify-center w-4.5 h-4.5 rounded-full overflow-hidden bg-white p-0.5" title={`X: ${inf.x_handle}`}>
                              <Image src="/twitter.png" alt="X" width={14} height={14} className="w-full h-full object-cover" />
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    {inf.niche && (
                      <span className="text-[10px] font-extrabold text-brand-text bg-brand-bg border border-brand-border px-2.5 py-1 rounded-lg truncate max-w-[90px]">
                        {inf.niche}
                      </span>
                    )}
                  </div>

                  {/* Senti Score & Rating Row */}
                  <div className="p-3.5 rounded-xl bg-brand-bg/80 border border-brand-border grid grid-cols-2 gap-3 my-2">
                    <div className="flex flex-col">
                      <span className="text-[10px] font-black uppercase tracking-wider text-brand-muted mb-0.5 flex items-center gap-1">
                        Senti Score <Zap size={10} className="text-brand-primary" />
                      </span>
                      <span className="text-3xl font-black text-brand-text font-mono tracking-tight">
                        {score} <span className="text-xs font-normal text-brand-muted">/100</span>
                      </span>
                    </div>

                    <div className="flex flex-col items-end justify-center">
                      <span className="text-[10px] font-black uppercase tracking-wider text-brand-muted mb-1">Impact Tier</span>
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xxs font-extrabold border uppercase tracking-wider shadow-sm ${badge.classes}`}>
                        {badge.label}
                      </span>
                    </div>
                  </div>

                  {/* Authenticity & Sync Footer */}
                  <div className="mt-4 pt-3 border-t border-brand-border/60 space-y-2">
                    <div className="flex justify-between text-[11px] font-extrabold">
                      <span className="text-brand-muted">Audience Authenticity</span>
                      {!showAuthScores ? (
                        <span className="text-brand-muted font-mono">Score Hidden 🔒</span>
                      ) : (
                        <span className={`font-mono flex items-center gap-1 ${
                          authScore >= 80 ? 'text-emerald-400' :
                          authScore >= 60 ? 'text-blue-400' :
                          authScore >= 40 ? 'text-amber-400' :
                          'text-rose-400'
                        }`}>
                          {authScore}% Genuine
                          {inf.authenticity_risk_flags?.some((f: any) => f.severity === 'CRITICAL') && (
                            <span title="Critical risk detected">⚠️</span>
                          )}
                        </span>
                      )}
                    </div>
                    <div className="w-full h-1.5 bg-brand-bg rounded-full overflow-hidden border border-brand-border">
                      {!showAuthScores ? (
                        <div className="h-full bg-brand-muted rounded-full w-full opacity-30" />
                      ) : (
                        <div className={`h-full rounded-full ${
                          authScore >= 80 ? 'bg-gradient-to-r from-emerald-500 to-teal-400' :
                          authScore >= 60 ? 'bg-blue-400' :
                          authScore >= 40 ? 'bg-amber-400' :
                          'bg-rose-400'
                        }`} style={{ width: `${authScore}%` }} />
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-bold text-brand-muted pt-1">
                      <span className="flex items-center gap-1 text-emerald-400">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block animate-ping mr-0.5" />
                        Live Monitored
                      </span>
                      <span>Updated: {inf.updated_at ? new Date(inf.updated_at).toLocaleDateString() : 'Just now'}</span>
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {/* Add Influencer Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Add Creator to Roster"
      >
        {errorMsg && (
          <div className="bg-sentiment-neg/10 border border-sentiment-neg/30 text-sentiment-neg text-xs font-semibold px-4 py-3 rounded-xl mb-4">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleAddInfluencer} className="space-y-4">
          <div>
            <label className="text-xs font-extrabold text-brand-muted uppercase block mb-1">
              Creator Display Name *
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Nike Official"
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-brand-primary"
            />
          </div>

          <div>
            <label className="text-xs font-extrabold text-brand-muted uppercase block mb-1">
              Primary Content Niche
            </label>
            <input
              type="text"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              placeholder="e.g. Tech, Lifestyle, Fashion, Gaming"
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-brand-primary"
            />
          </div>

          <div className="pt-3 border-t border-brand-border/40">
            <p className="text-xs text-brand-muted mb-3 leading-relaxed font-medium">
              Provide at least one profile URL. Sentimentri AI will ingest recent posts to compute the 4-component Senti Score.
            </p>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-brand-muted uppercase mb-1 flex items-center gap-1.5">
                  <span className="text-pink-500">◉</span> Instagram Profile URL
                </label>
                <input
                  type="text"
                  value={igUrl}
                  onChange={(e) => setIgUrl(e.target.value)}
                  placeholder="e.g. https://instagram.com/handle or @handle"
                  className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2 focus:outline-none focus:border-pink-500/60"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-brand-muted uppercase mb-1 flex items-center gap-1.5">
                  <span className="text-cyan-400">◉</span> TikTok Profile URL
                </label>
                <input
                  type="text"
                  value={tiktokUrl}
                  onChange={(e) => setTiktokUrl(e.target.value)}
                  placeholder="e.g. https://tiktok.com/@handle or @handle"
                  className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2 focus:outline-none focus:border-cyan-400/60"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-brand-muted uppercase mb-1 flex items-center gap-1.5">
                  <span className="text-white">◉</span> X (Twitter) Profile URL
                </label>
                <input
                  type="text"
                  value={xUrl}
                  onChange={(e) => setXUrl(e.target.value)}
                  placeholder="e.g. https://x.com/handle or @handle"
                  className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2 focus:outline-none focus:border-white/60"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-brand-border flex justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsModalOpen(false)}
              className="py-2.5 px-5 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={isSubmitting}
              className="py-2.5 px-6 text-xs font-extrabold bg-brand-primary hover:bg-brand-primary/90 text-white shadow-md"
            >
              Add & Calculate Senti Score
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
