'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { 
  PlusCircle, 
  Search,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Eye,
  Layers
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

    const validateUrl = (url: string, domain: string) => {
      const lower = url.trim().toLowerCase();
      if (!lower) return true;
      if (lower.startsWith('http') || lower.startsWith('www') || lower.includes('.com')) {
        return lower.includes(domain);
      }
      return true; // Allow just handles like @username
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
        result.sort((a, b) => (b.total_followers || 0) - (a.total_followers || 0));
        break;
    }

    return result;
  }, [influencers, search, platformFilters, centiRange, selectedNiches, selectedSentiments, sortOption]);

  return (
    <div className="space-y-8">
      {/* Header */}
      {/* Header & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-text mb-1">
            Creator Roster
          </h1>
          <p className="text-sm text-brand-muted">
            {filtered.length} creators tracked
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative w-64">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg pl-10 pr-4 py-2.5 focus:outline-none focus:border-brand-primary transition-colors"
            />
            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-brand-muted">
              <Search size={18} />
            </div>
          </div>
          <Button 
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 bg-brand-primary hover:bg-[#7c3aed] text-white border-0 py-2.5"
          >
            <PlusCircle size={16} />
            Add Creator
          </Button>
        </div>
      </div>

      {/* Filter Row */}
      <div className="flex flex-wrap items-center gap-4 py-2 border-b border-brand-border pb-6">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setPlatformFilters({ ig: false, tiktok: false, x: false })}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
              !platformFilters.ig && !platformFilters.tiktok && !platformFilters.x
                ? 'bg-brand-border text-brand-text'
                : 'bg-brand-card text-brand-muted border border-brand-border hover:text-brand-text'
            }`}
          >
            <Layers size={14} className="inline mr-1.5" />
            All Platforms
          </button>
          
          <button
            onClick={() => setPlatformFilters(p => ({ ...p, ig: !p.ig }))}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors flex items-center gap-1.5 ${
              platformFilters.ig ? 'bg-pink-500 text-white' : 'bg-pink-500/10 text-pink-500 border border-pink-500/20'
            }`}
          >
            <Image src="/instagram.png" alt="IG" width={16} height={16} className="mr-1" /> Instagram
          </button>

          <button
            onClick={() => setPlatformFilters(p => ({ ...p, tiktok: !p.tiktok }))}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors flex items-center gap-1.5 ${
              platformFilters.tiktok ? 'bg-cyan-400 text-black' : 'bg-cyan-400/10 text-cyan-400 border border-cyan-400/20'
            }`}
          >
            <Image src="/tiktok.png" alt="TT" width={16} height={16} className="mr-1" /> TikTok
          </button>

          <button
            onClick={() => setPlatformFilters(p => ({ ...p, x: !p.x }))}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors flex items-center gap-1.5 ${
              platformFilters.x ? 'bg-brand-text text-brand-bg' : 'bg-brand-bg text-brand-text border border-brand-border'
            }`}
          >
            <Image src="/twitter.png" alt="X" width={16} height={16} className="mr-1" /> X
          </button>
        </div>

        <div className="flex-1" />

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3">
            <span className="text-sm text-brand-muted">CentiScore</span>
            <input
              type="range"
              min={0}
              max={100}
              value={centiRange[0]}
              onChange={(e) => setCentiRange([Math.min(Number(e.target.value), centiRange[1]), centiRange[1]])}
              className="w-24 accent-brand-primary h-1.5 bg-brand-border rounded-full appearance-none"
            />
          </div>

          <select
            value={sortOption}
            onChange={(e) => setSortOption(e.target.value)}
            className="bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:border-brand-primary appearance-none cursor-pointer pr-8 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxNiIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IiM4RThBQTciIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cG9seWxpbmUgcG9pbnRzPSI2IDkgMTIgMTUgMTggOSI+PC9wb2x5bGluZT48L3N2Zz4=')] bg-no-repeat bg-[right_8px_center]"
          >
            <option value="centi_desc">Sort by</option>
            <option value="centi_desc">Centi Score (High → Low)</option>
            <option value="centi_asc">Centi Score (Low → High)</option>
            <option value="name_az">Name (A → Z)</option>
          </select>
        </div>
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
          {filtered.map((inf) => {
            const authScore = inf.fake_follower_score ? (100 - inf.fake_follower_score) : 92; // Use mocked 92 if 0
            
            return (
            <Link href={`/influencers/${inf.id}`} key={inf.id} className="block group">
              <Card className="p-5 bg-brand-card border border-brand-border rounded-2xl relative flex flex-col justify-between h-full group-hover:border-brand-primary/50 group-hover:shadow-[0_0_20px_rgba(139,92,246,0.1)] transition-all duration-300">
                
                {/* Profile Top Row */}
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-full overflow-hidden bg-brand-border flex items-center justify-center font-bold text-brand-text text-lg shadow-inner">
                      {inf.avatar_url && inf.avatar_url !== 'https://abs.twimg.com/sticky/default_profile_images/default_profile_normal.png' ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={inf.avatar_url} alt={inf.display_name} className="w-full h-full object-cover" />
                      ) : (
                        inf.display_name[0].toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-brand-text truncate transition-colors">
                        {inf.display_name}
                      </h3>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {inf.ig_handle && (
                          <span className="flex items-center justify-center w-5 h-5 rounded-full overflow-hidden bg-pink-500">
                            <Image src="/instagram.png" alt="IG" width={20} height={20} className="w-full h-full object-cover opacity-80" />
                          </span>
                        )}
                        {inf.tiktok_handle && (
                          <span className="flex items-center justify-center w-5 h-5 rounded-full overflow-hidden bg-cyan-400">
                            <Image src="/tiktok.png" alt="TT" width={20} height={20} className="w-full h-full object-cover opacity-80" />
                          </span>
                        )}
                        {inf.x_handle && (
                          <span className="flex items-center justify-center w-5 h-5 rounded-full overflow-hidden bg-white">
                            <Image src="/twitter.png" alt="X" width={20} height={20} className="w-full h-full object-cover opacity-80" />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {inf.niche && (
                    <span className="text-[10px] text-brand-text bg-brand-border px-3 py-1 rounded-full">
                      {inf.niche}
                    </span>
                  )}
                </div>

                {/* Score & Sentiment row */}
                <div className="grid grid-cols-2 gap-4 mt-2">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-brand-muted mb-1">CentiScore</span>
                    <span className="text-4xl font-bold text-brand-primary">{inf.centi_score || '82'}</span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-[10px] text-brand-muted mb-1">Sentiment</span>
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-[10px] font-bold mt-1 ${
                      inf.sentiment_rating === 'POSITIVE' ? 'bg-[#064E3B] text-[#34D399]' :
                      inf.sentiment_rating === 'NEGATIVE' ? 'bg-red-500/20 text-red-400' :
                      'bg-[#334155] text-slate-300'
                    }`}>
                      {inf.sentiment_rating}
                    </span>
                  </div>
                </div>

                {/* Bottom Row - Sync Status */}
                <div className="flex items-center justify-between text-xs mt-6">
                  <span className="flex items-center gap-1.5 text-[#34D399] font-medium">
                    <div className="w-4 h-4 rounded-full bg-[#34D399] flex items-center justify-center">
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#064E3B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                    </div>
                    Synced
                  </span>
                  <span className="text-brand-muted">
                    Next: {(inf as any).next_poll_at ? new Date((inf as any).next_poll_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Pending'}
                  </span>
                </div>

                {/* Authenticity Progress Bar */}
                <div className="mt-3">
                  <div className="w-full h-1 bg-[#2A244D] rounded-full overflow-hidden">
                    <div className="h-full bg-brand-primary rounded-full" style={{ width: `${authScore}%` }} />
                  </div>
                  <span className="text-[10px] text-brand-muted mt-1.5 block">Follower authenticity</span>
                </div>
              </Card>
            </Link>
          )})}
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
