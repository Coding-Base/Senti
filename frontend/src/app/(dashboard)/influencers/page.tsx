'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { 
  PlusCircle, 
  Search,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { Influencer } from '@/lib/types';

export default function InfluencersRoster() {
  const { activeWorkspace } = useAuthStore();
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Filter state
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [platformFilters, setPlatformFilters] = useState<{ ig: boolean; tiktok: boolean; x: boolean }>({
    ig: false, tiktok: false, x: false
  });
  const [centiRange, setCentiRange] = useState<[number, number]>([0, 100]);
  const [selectedNiches, setSelectedNiches] = useState<Set<string>>(new Set());
  const [selectedSentiments, setSelectedSentiments] = useState<Set<string>>(new Set());
  const [sortOption, setSortOption] = useState('centi_desc');

  // Derived unique niches
  const uniqueNiches = useMemo(() => {
    const niches = new Set<string>();
    influencers.forEach((i) => {
      if (i.niche) niches.add(i.niche);
    });
    return Array.from(niches).sort();
  }, [influencers]);

  const toggleNiche = (n: string) => {
    setSelectedNiches((prev) => {
      const next = new Set(prev);
      next.has(n) ? next.delete(n) : next.add(n);
      return next;
    });
  };

  const toggleSentiment = (s: string) => {
    setSelectedSentiments((prev) => {
      const next = new Set(prev);
      next.has(s) ? next.delete(s) : next.add(s);
      return next;
    });
  };

  const clearAllFilters = () => {
    setPlatformFilters({ ig: false, tiktok: false, x: false });
    setCentiRange([0, 100]);
    setSelectedNiches(new Set());
    setSelectedSentiments(new Set());
    setSortOption('centi_desc');
  };
  
  // Add modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [igUrl, setIgUrl] = useState('');
  const [tiktokUrl, setTiktokUrl] = useState('');
  const [xUrl, setXUrl] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [niche, setNiche] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Fetch influencers
  const loadInfluencers = async () => {
    if (!activeWorkspace) return;
    try {
      setIsLoading(true);
      const data = await api.get<Influencer[]>('/influencers/', {
        params: { workspace_id: activeWorkspace.id }
      });
      setInfluencers(data);
    } catch (err) {
      console.error('Failed to load influencers:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadInfluencers();
  }, [activeWorkspace]);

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

      // Reset & Reload
      setIgUrl('');
      setTiktokUrl('');
      setXUrl('');
      setDisplayName('');
      setNiche('');
      setIsModalOpen(false);
      
      // Reload list immediately
      await loadInfluencers();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to add influencer. Please check your inputs.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter + sort logic
  const filtered = useMemo(() => {
    let result = influencers.filter((i) =>
      i.display_name.toLowerCase().includes(search.toLowerCase()) ||
      (i.ig_handle && i.ig_handle.toLowerCase().includes(search.toLowerCase())) ||
      (i.tiktok_handle && i.tiktok_handle.toLowerCase().includes(search.toLowerCase())) ||
      (i.x_handle && i.x_handle.toLowerCase().includes(search.toLowerCase()))
    );

    // Platform filters
    if (platformFilters.ig) result = result.filter((i) => !!i.ig_handle);
    if (platformFilters.tiktok) result = result.filter((i) => !!i.tiktok_handle);
    if (platformFilters.x) result = result.filter((i) => !!i.x_handle);

    // Centi score range
    result = result.filter((i) => i.centi_score >= centiRange[0] && i.centi_score <= centiRange[1]);

    // Niche filter
    if (selectedNiches.size > 0) {
      result = result.filter((i) => i.niche && selectedNiches.has(i.niche));
    }

    // Sentiment filter
    if (selectedSentiments.size > 0) {
      result = result.filter((i) => selectedSentiments.has(i.sentiment_rating));
    }

    // Sort
    switch (sortOption) {
      case 'centi_desc':
        result.sort((a, b) => b.centi_score - a.centi_score);
        break;
      case 'centi_asc':
        result.sort((a, b) => a.centi_score - b.centi_score);
        break;
      case 'name_az':
        result.sort((a, b) => a.display_name.localeCompare(b.display_name));
        break;
      case 'followers':
        result.sort((a, b) => b.total_followers - a.total_followers);
        break;
    }

    return result;
  }, [influencers, search, platformFilters, centiRange, selectedNiches, selectedSentiments, sortOption]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-text">
            Influencer Roster
          </h1>
          <p className="text-sm text-brand-muted mt-1">
            Discover, add, and analyze creators. Profiles update dynamically.
          </p>
        </div>
        <Button 
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2"
        >
          <PlusCircle size={16} />
          Add Influencer
        </Button>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by display name or social handles..."
          className="w-full bg-brand-card border border-brand-border text-brand-text text-sm rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:border-brand-primary"
        />
        <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-brand-muted">
          <Search size={18} />
        </div>
      </div>

      {/* Filter Panel */}
      <div>
        <button
          onClick={() => setFiltersOpen((v) => !v)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-brand-muted hover:text-brand-text transition-colors"
        >
          <SlidersHorizontal size={16} />
          Filters
          {filtersOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {filtersOpen && (
          <div className="mt-3 bg-brand-card border border-brand-border rounded-xl p-5 space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-brand-text uppercase tracking-wider">Filter &amp; Sort</span>
              <button
                onClick={clearAllFilters}
                className="text-xxs text-brand-primary hover:text-brand-primary-hover font-semibold transition-colors"
              >
                Clear All
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-5">
              {/* Platform Filters */}
              <div className="space-y-2">
                <span className="text-xxs font-bold text-brand-muted uppercase tracking-wider block">Platform</span>
                {[
                  { key: 'ig' as const, label: 'Instagram' },
                  { key: 'tiktok' as const, label: 'TikTok' },
                  { key: 'x' as const, label: 'X (Twitter)' },
                ].map(({ key, label }) => (
                  <label key={key} className="flex items-center gap-2 cursor-pointer group">
                    <input
                      type="checkbox"
                      checked={platformFilters[key]}
                      onChange={() => setPlatformFilters((p) => ({ ...p, [key]: !p[key] }))}
                      className="h-3.5 w-3.5 rounded border-brand-border bg-brand-bg text-brand-primary focus:ring-brand-primary accent-brand-primary"
                    />
                    <span className="text-xs text-brand-muted group-hover:text-brand-text transition-colors">{label}</span>
                  </label>
                ))}
              </div>

              {/* Centi Score Range */}
              <div className="space-y-2">
                <span className="text-xxs font-bold text-brand-muted uppercase tracking-wider block">Centi Score</span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={centiRange[1]}
                    value={centiRange[0]}
                    onChange={(e) => setCentiRange([Math.min(Number(e.target.value), centiRange[1]), centiRange[1]])}
                    className="w-16 bg-brand-bg border border-brand-border text-brand-text text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:border-brand-primary text-center"
                  />
                  <span className="text-xxs text-brand-muted">to</span>
                  <input
                    type="number"
                    min={centiRange[0]}
                    max={100}
                    value={centiRange[1]}
                    onChange={(e) => setCentiRange([centiRange[0], Math.max(Number(e.target.value), centiRange[0])])}
                    className="w-16 bg-brand-bg border border-brand-border text-brand-text text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:border-brand-primary text-center"
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={centiRange[0]}
                  onChange={(e) => setCentiRange([Math.min(Number(e.target.value), centiRange[1]), centiRange[1]])}
                  className="w-full accent-brand-primary h-1"
                />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={centiRange[1]}
                  onChange={(e) => setCentiRange([centiRange[0], Math.max(Number(e.target.value), centiRange[0])])}
                  className="w-full accent-brand-primary h-1 -mt-2"
                />
              </div>

              {/* Niche Filter */}
              <div className="space-y-2">
                <span className="text-xxs font-bold text-brand-muted uppercase tracking-wider block">Niche</span>
                {uniqueNiches.length === 0 ? (
                  <span className="text-xxs text-brand-muted italic">No niches yet</span>
                ) : (
                  <div className="max-h-28 overflow-y-auto space-y-1.5 pr-1">
                    {uniqueNiches.map((n) => (
                      <label key={n} className="flex items-center gap-2 cursor-pointer group">
                        <input
                          type="checkbox"
                          checked={selectedNiches.has(n)}
                          onChange={() => toggleNiche(n)}
                          className="h-3.5 w-3.5 rounded border-brand-border bg-brand-bg text-brand-primary focus:ring-brand-primary accent-brand-primary"
                        />
                        <span className="text-xs text-brand-muted group-hover:text-brand-text transition-colors truncate">{n}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Sentiment Filter */}
              <div className="space-y-2">
                <span className="text-xxs font-bold text-brand-muted uppercase tracking-wider block">Sentiment</span>
                {[
                  { value: 'POSITIVE', label: 'Positive', color: 'text-sentiment-pos' },
                  { value: 'NEUTRAL', label: 'Neutral', color: 'text-sentiment-neu' },
                  { value: 'NEGATIVE', label: 'Negative', color: 'text-sentiment-neg' },
                ].map(({ value, label, color }) => (
                  <label key={value} className="flex items-center gap-2 cursor-pointer group">
                    <input
                      type="checkbox"
                      checked={selectedSentiments.has(value)}
                      onChange={() => toggleSentiment(value)}
                      className="h-3.5 w-3.5 rounded border-brand-border bg-brand-bg text-brand-primary focus:ring-brand-primary accent-brand-primary"
                    />
                    <span className={`text-xs ${color} group-hover:brightness-125 transition-all`}>{label}</span>
                  </label>
                ))}
              </div>

              {/* Sort Options */}
              <div className="space-y-2">
                <span className="text-xxs font-bold text-brand-muted uppercase tracking-wider block">Sort By</span>
                <select
                  value={sortOption}
                  onChange={(e) => setSortOption(e.target.value)}
                  className="w-full bg-brand-bg border border-brand-border text-brand-text text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-brand-primary appearance-none cursor-pointer"
                >
                  <option value="centi_desc">Centi Score (High → Low)</option>
                  <option value="centi_asc">Centi Score (Low → High)</option>
                  <option value="name_az">Name (A → Z)</option>
                  <option value="followers">Follower Count</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Influencer grid */}
      {isLoading ? (
        <div className="text-center py-12 text-brand-muted">
          Loading roster...
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 bg-brand-card border border-brand-border rounded-xl text-brand-muted">
          No influencers found. Ingest one to build your roster!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filtered.map((inf) => (
            <Link href={`/influencers/${inf.id}`} key={inf.id} className="block group">
              <Card hoverable className="p-4 relative flex flex-col justify-between h-full group-hover:border-brand-primary/50 transition-all duration-300">
                {/* Profile Top Row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full overflow-hidden bg-brand-border flex items-center justify-center font-bold text-brand-primary text-sm shadow-inner">
                      {inf.display_name[0].toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold text-brand-text truncate group-hover:text-brand-primary transition-colors">
                        {inf.display_name}
                      </h3>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {inf.ig_handle && (
                          <span className="text-[9px] font-semibold text-pink-400 bg-pink-500/5 px-1 py-0.5 rounded border border-pink-500/10">IG</span>
                        )}
                        {inf.tiktok_handle && (
                          <span className="text-[9px] font-semibold text-cyan-400 bg-cyan-500/5 px-1 py-0.5 rounded border border-cyan-500/10">TT</span>
                        )}
                        {inf.x_handle && (
                          <span className="text-[9px] font-semibold text-brand-text bg-white/5 px-1 py-0.5 rounded border border-white/10">X</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {inf.niche && (
                    <span className="text-[9px] font-bold text-brand-primary bg-brand-primary/10 border border-brand-primary/20 px-2 py-0.5 rounded-full uppercase tracking-wider">
                      {inf.niche}
                    </span>
                  )}
                </div>

                {/* Score & Sentiment row */}
                <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-brand-border/40">
                  <div className="bg-brand-bg/40 border border-brand-border/50 rounded-lg p-2 flex flex-col">
                    <span className="text-[9px] font-bold text-brand-muted uppercase tracking-wider">Centi Score</span>
                    <span className="text-sm font-extrabold text-brand-primary mt-0.5">{inf.centi_score || '78'}</span>
                  </div>
                  <div className="bg-brand-bg/40 border border-brand-border/50 rounded-lg p-2 flex flex-col justify-between">
                    <span className="text-[9px] font-bold text-brand-muted uppercase tracking-wider">Sentiment</span>
                    <span className={`inline-block text-[9px] font-extrabold px-1.5 py-0.5 rounded mt-1.5 w-fit ${
                      inf.sentiment_rating === 'POSITIVE' ? 'bg-sentiment-pos/10 text-sentiment-pos border border-sentiment-pos/15' :
                      inf.sentiment_rating === 'NEGATIVE' ? 'bg-sentiment-neg/10 text-sentiment-neg border border-sentiment-neg/15' :
                      'bg-brand-border text-brand-muted border border-brand-border/20'
                    }`}>
                      {inf.sentiment_rating}
                    </span>
                  </div>
                </div>

                {/* Bottom Row - Authenticity */}
                <div className="flex items-center justify-between text-[10px] pt-3 mt-3 border-t border-brand-border/30">
                  <span className="text-brand-muted font-medium">Authenticity:</span>
                  <span className="font-bold text-brand-text">
                    {inf.fake_follower_score ? `${inf.fake_follower_score}%` : '85%'} real
                  </span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {/* Add Influencer Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Add Creator to Roster"
      >
        {errorMsg && (
          <div className="bg-sentiment-neg/10 border border-sentiment-neg/30 text-sentiment-neg text-xs font-semibold px-4 py-3 rounded-lg mb-4">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleAddInfluencer} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
              Creator Display Name
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Nike Official"
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
              Creator Niche
            </label>
            <input
              type="text"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              placeholder="e.g. Tech, Beauty, Gaming"
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary"
            />
          </div>

          <div className="pt-2 border-t border-brand-border/30">
            <p className="text-xxs text-brand-muted mb-3 leading-normal">
              Provide at least one platform profile link or handle below. The system will scrape metrics from each platform provided.
            </p>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-brand-muted uppercase block mb-1 flex items-center gap-1.5">
                  <span className="text-pink-500">◉</span> Instagram Profile
                </label>
                <input
                  type="text"
                  value={igUrl}
                  onChange={(e) => setIgUrl(e.target.value)}
                  placeholder="e.g. https://instagram.com/nike or @nike"
                  className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-pink-500/50"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-brand-muted uppercase block mb-1 flex items-center gap-1.5">
                  <span>◉</span> TikTok Profile
                </label>
                <input
                  type="text"
                  value={tiktokUrl}
                  onChange={(e) => setTiktokUrl(e.target.value)}
                  placeholder="e.g. https://tiktok.com/@nike or @nike"
                  className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-border"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-brand-muted uppercase block mb-1 flex items-center gap-1.5">
                  <span className="text-blue-500">◉</span> X (Twitter) Profile
                </label>
                <input
                  type="text"
                  value={xUrl}
                  onChange={(e) => setXUrl(e.target.value)}
                  placeholder="e.g. https://x.com/nike or @nike"
                  className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-blue-500/50"
                />
              </div>
            </div>
          </div>

          <Button
            type="submit"
            isLoading={isSubmitting}
            className="w-full py-2.5 text-sm font-bold mt-2"
          >
            Add Creator & Run Scraper
          </Button>
        </form>
      </Modal>
    </div>
  );
}
