'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Check, Sparkles, User, BarChart3, ShieldAlert, Zap } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { api } from '@/lib/api';
import { Influencer, Brand } from '@/lib/types';

export default function CreateCampaignWizard() {
  const router = useRouter();
  const { activeWorkspace } = useAuthStore();
  const { brands } = useWorkspaceStore();

  // Wizard Step State
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Basic Requirements & Client
  const [name, setName] = useState('');
  const [selectedBrandOption, setSelectedBrandOption] = useState('');
  const [brandName, setBrandName] = useState('');
  const [budget, setBudget] = useState('');
  const [currency, setCurrency] = useState('NGN');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [goal, setGoal] = useState('');

  // Step 2: Creator Roster & Lineup Selection
  const [roster, setRoster] = useState<Influencer[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBadgeFilter, setSelectedBadgeFilter] = useState<string>('ALL');
  const [selectedCreators, setSelectedCreators] = useState<{ 
    influencer_id: number; 
    name: string; 
    avatar_url?: string;
    fee: string; 
    senti_score: number;
    senti_label?: string;
    metrics: { reach: number; views: number; engagement: number; re: number };
  }[]>([]);
  const [tempFeeInputs, setTempFeeInputs] = useState<{ [key: number]: string }>({});

  // Submission & Feedback
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const currencies = [
    { code: 'NGN', symbol: '₦' },
    { code: 'USD', symbol: '$' },
    { code: 'GBP', symbol: '£' },
    { code: 'EUR', symbol: '€' },
    { code: 'ZAR', symbol: 'R' }
  ];
  const currentCurrency = currencies.find(c => c.code === currency) || { code: 'NGN', symbol: '₦' };
  const currencySymbol = currentCurrency.symbol;

  // Load creator roster
  useEffect(() => {
    async function loadRoster() {
      if (!activeWorkspace) return;
      try {
        const data = await api.get<Influencer[]>('/influencers/', {
          params: { workspace_id: activeWorkspace.id }
        });
        setRoster(data);
        // Initialize default suggested fee inputs
        const initialFees: { [key: number]: string } = {};
        data.forEach(inf => {
          initialFees[inf.id] = '50000'; // Default benchmark fee projection in Naira
        });
        setTempFeeInputs(initialFees);
      } catch (err) {
        console.error('Failed to load roster:', err);
      }
    }
    loadRoster();
  }, [activeWorkspace]);

  // Update default fees when currency changes
  useEffect(() => {
    const defaultFee = currency === 'NGN' ? '50000' : '500';
    const initialFees: { [key: number]: string } = {};
    roster.forEach(inf => {
      initialFees[inf.id] = defaultFee;
    });
    setTempFeeInputs(initialFees);
    setSelectedCreators(prev => prev.map(c => ({
      ...c,
      fee: defaultFee
    })));
  }, [currency, roster]);

  // Compute live projections for sidebar
  const liveProjections = useMemo(() => {
    let totalReach = 0;
    let totalViews = 0;
    let totalEngagement = 0;
    let totalCost = 0;
    let totalSentiScore = 0;
    const count = selectedCreators.length;

    selectedCreators.forEach(c => {
      totalReach += c.metrics.reach;
      totalViews += c.metrics.views;
      totalEngagement += c.metrics.engagement;
      totalCost += Number(c.fee) || 0;
      totalSentiScore += c.senti_score;
    });

    const avgSentiScore = count > 0 ? Math.round(totalSentiScore / count) : 0;
    const estimatedAAR = totalReach > 0 ? ((totalViews / totalReach) * 100).toFixed(1) : '0.0';
    const estimatedCR = totalViews > 0 ? ((totalEngagement / totalViews) * 100).toFixed(2) : (totalReach > 0 ? ((totalEngagement / totalReach) * 100).toFixed(2) : '0.00');
    const cpe = totalEngagement > 0 ? (totalCost / totalEngagement).toFixed(2) : '0.00';
    const cpm = totalViews > 0 ? ((totalCost / totalViews) * 1000).toFixed(2) : '0.00';

    const targetBudget = Number(budget) || 0;
    const budgetPct = targetBudget > 0 ? Math.min(100, Math.round((totalCost / targetBudget) * 100)) : 0;

    return {
      totalReach,
      totalViews,
      totalEngagement,
      totalCost,
      avgSentiScore,
      estimatedAAR,
      estimatedCR,
      cpe,
      cpm,
      budgetPct,
      isOverBudget: targetBudget > 0 && totalCost > targetBudget
    };
  }, [selectedCreators, budget]);

  // Helper to extract aggregated metrics from an Influencer record
  const getCreatorMetrics = (inf: Influencer) => {
    let reach = 0;
    let views = 0;
    let eng = 0;
    if (inf.platform_metrics) {
      inf.platform_metrics.forEach(m => {
        reach += m.followers || 0;
        views += m.avg_views || Math.round((m.followers || 0) * 0.15);
        eng += (m.avg_likes || 0) + (m.avg_comments || 0) + (m.avg_shares || 0) + (m.avg_saves || 0) + (m.avg_reposts || 0);
      });
    }
    const score = inf.senti_score ?? inf.centi_score ?? 0;
    return { reach, views, engagement: eng, re: score };
  };

  const handleToggleCreator = (inf: Influencer) => {
    const isSelected = selectedCreators.some(c => c.influencer_id === inf.id);
    if (isSelected) {
      setSelectedCreators(selectedCreators.filter(c => c.influencer_id !== inf.id));
    } else {
      const metrics = getCreatorMetrics(inf);
      const score = inf.senti_score ?? inf.centi_score ?? 0;
      let label = inf.senti_label || 'AVERAGE';
      if (score >= 90) label = 'ELITE';
      else if (score >= 75) label = 'STRONG';
      else if (score >= 60) label = 'AVERAGE';
      else label = 'BELOW AVERAGE';

      const defaultFee = currency === 'NGN' ? '50000' : '500';

      setSelectedCreators([
        ...selectedCreators,
        {
          influencer_id: inf.id,
          name: inf.display_name,
          avatar_url: inf.avatar_url,
          fee: tempFeeInputs[inf.id] || defaultFee,
          senti_score: score,
          senti_label: label,
          metrics
        }
      ]);
    }
  };

  const handleFeeChange = (id: number, val: string) => {
    setTempFeeInputs(prev => ({ ...prev, [id]: val }));
    setSelectedCreators(prev => prev.map(c => c.influencer_id === id ? { ...c, fee: val } : c));
  };

  // Filter roster for Step 2
  const filteredRoster = useMemo(() => {
    return roster.filter(inf => {
      const nameMatch = inf.display_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (inf.niche && inf.niche.toLowerCase().includes(searchQuery.toLowerCase()));
      
      const score = inf.senti_score ?? inf.centi_score ?? 0;
      let label = 'BELOW';
      if (score >= 90) label = 'ELITE';
      else if (score >= 75) label = 'STRONG';
      else if (score >= 60) label = 'AVERAGE';

      const badgeMatch = selectedBadgeFilter === 'ALL' || label === selectedBadgeFilter;
      return nameMatch && badgeMatch;
    });
  }, [roster, searchQuery, selectedBadgeFilter]);

  const handleNext = () => {
    if (step === 1) {
      if (!name.trim() || !brandName.trim()) {
        setErrorMsg('Please complete all campaign requirement fields before proceeding.');
        return;
      }
    }
    setErrorMsg('');
    setStep((prev: number) => (prev < 3 ? prev + 1 : 3) as any);
  };

  const handleBack = () => {
    setErrorMsg('');
    setStep((prev: number) => (prev > 1 ? prev - 1 : 1) as any);
  };

  // Final Submit: Create Campaign Proposal (Stage 1)
  const handleSubmitProposal = async () => {
    if (!activeWorkspace) return;
    setIsLoading(true);
    setErrorMsg('');

    try {
      let brandId: number;
      const cleanBrandName = brandName.trim();
      const existingBrand = brands.find(
        (b) => b.name.toLowerCase() === cleanBrandName.toLowerCase()
      );

      if (existingBrand) {
        brandId = existingBrand.id;
      } else {
        const newBrand = await api.post<Brand>('/auth/brands/', {
          workspace: activeWorkspace.id,
          name: cleanBrandName,
        });
        brandId = newBrand.id;
      }

      // Submit campaign with PROPOSAL status
      const created = await api.post('/campaigns/', {
        workspace: activeWorkspace.id,
        name,
        brand: brandId,
        budget: Number(budget) || 0,
        currency,
        start_date: startDate || null,
        end_date: endDate || null,
        goal,
        status: 'PROPOSAL',
        influencers: selectedCreators.map(c => ({
          influencer_id: c.influencer_id,
          fee: Number(c.fee) || 0,
          post_url: undefined
        }))
      });

      router.push(`/campaigns/${created.id}`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to generate proposal. Please check parameters and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const getBadgeColor = (label?: string) => {
    switch(label) {
      case 'ELITE': return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
      case 'STRONG': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
      case 'AVERAGE': return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
      default: return 'bg-rose-500/20 text-rose-400 border-rose-500/30';
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header & Breadcrumbs */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-brand-border pb-4">
        <div>
          <Link 
            href="/campaigns" 
            className="text-xs font-bold text-brand-muted hover:text-brand-text inline-flex items-center gap-1 mb-2 transition-colors"
          >
            <ChevronLeft size={16} /> Exit to Campaigns
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-extrabold text-brand-text tracking-tight">Campaign Planning Studio</h1>
            <span className="bg-brand-primary/20 text-brand-primary border border-brand-primary/40 text-xxs font-extrabold uppercase px-2.5 py-0.5 rounded-full flex items-center gap-1">
              <Sparkles size={11} className="animate-pulse" /> Stage 1: Predictive Proposal
            </span>
          </div>
        </div>

        {/* Wizard Steps Indicator Bar */}
        <div className="flex items-center bg-brand-bg border border-brand-border p-1.5 rounded-xl shadow-sm">
          <button 
            type="button" 
            onClick={() => step > 1 && setStep(1)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              step === 1 ? 'bg-brand-primary text-white shadow-md' : 'text-brand-muted hover:text-brand-text'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-black/20 flex items-center justify-center text-xxs">1</span>
            Requirements
          </button>
          <ChevronRight size={14} className="text-brand-muted mx-1" />
          <button 
            type="button" 
            onClick={() => step > 2 && setStep(2)}
            disabled={step < 2}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              step === 2 ? 'bg-brand-primary text-white shadow-md' : 'text-brand-muted disabled:opacity-40'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-black/20 flex items-center justify-center text-xxs">2</span>
            Creator Lineup
          </button>
          <ChevronRight size={14} className="text-brand-muted mx-1" />
          <button 
            type="button" 
            disabled={step < 3}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              step === 3 ? 'bg-brand-primary text-white shadow-md' : 'text-brand-muted disabled:opacity-40'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-black/20 flex items-center justify-center text-xxs">3</span>
            Proposal Review
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-sentiment-neg/10 border border-sentiment-neg/40 text-sentiment-neg text-xs font-bold px-4 py-3 rounded-xl flex items-center gap-2 shadow-sm">
          <ShieldAlert size={16} /> {errorMsg}
        </div>
      )}

      {/* Grid Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        
        {/* LEFT TWO COLUMNS: Active Wizard Step */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* STEP 1: CAMPAIGN FUNDAMENTALS */}
          {step === 1 && (
            <Card className="p-6 space-y-6 border-brand-border/80 bg-brand-card shadow-lg animate-fade-in">
              <div className="border-b border-brand-border pb-4">
                <h3 className="text-lg font-bold text-brand-text">Campaign Fundamentals</h3>
                <p className="text-xs text-brand-muted mt-1">
                  Define the core objectives, target timelines, and financial constraints for your campaign proposal.
                </p>
              </div>

              <div className="space-y-5">
                <div>
                  <label className="text-xs font-extrabold text-brand-text uppercase block mb-1.5">
                    Campaign Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Q3 Premium Lifestyle & Taste Campaign"
                    className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-brand-primary transition-colors"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div>
                    <label className="text-xs font-extrabold text-brand-text uppercase block mb-1.5">
                      Brand / Client *
                    </label>
                    <select
                      required
                      value={selectedBrandOption}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSelectedBrandOption(val);
                        if (val !== '__NEW__') setBrandName(val);
                        else setBrandName('');
                      }}
                      className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-brand-primary transition-colors"
                    >
                      <option value="">Select client portfolio...</option>
                      {brands.map(b => (
                        <option key={b.id} value={b.name}>{b.name}</option>
                      ))}
                      <option value="__NEW__" className="font-bold text-brand-primary">+ Create New Client Profile...</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-extrabold text-brand-text uppercase block mb-1.5">
                      Currency *
                    </label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-brand-primary transition-colors"
                    >
                      <option value="NGN">Nigerian Naira (₦)</option>
                      <option value="USD">US Dollar ($)</option>
                      <option value="GBP">British Pound (£)</option>
                      <option value="EUR">Euro (€)</option>
                      <option value="ZAR">South African Rand (R)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-extrabold text-brand-text uppercase block mb-1.5">
                      Target Budget *
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-brand-muted font-bold">{currencySymbol}</span>
                      <input
                        type="number"
                        required
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
                        placeholder={currency === 'NGN' ? '1000000' : '10000'}
                        className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl pl-8 pr-4 py-2.5 focus:outline-none focus:border-brand-primary transition-colors font-mono"
                      />
                    </div>
                  </div>
                </div>

                {selectedBrandOption === '__NEW__' && (
                  <div className="animate-fade-in p-4 rounded-xl bg-brand-primary/5 border border-brand-primary/20 space-y-2">
                    <label className="text-xs font-extrabold text-brand-primary uppercase block">
                      New Client Name
                    </label>
                    <input
                      type="text"
                      required
                      value={brandName}
                      onChange={(e) => setBrandName(e.target.value)}
                      placeholder="e.g. Unilever Nigeria, Coca-Cola Africa, etc."
                      className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2 focus:outline-none focus:border-brand-primary"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="text-xs font-extrabold text-brand-text uppercase block mb-1.5">
                      Start Date <span className="text-brand-muted lowercase font-normal">(Optional)</span>
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-brand-primary transition-colors"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-extrabold text-brand-text uppercase block mb-1.5">
                      End Date <span className="text-brand-muted lowercase font-normal">(Optional)</span>
                    </label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-brand-primary transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-extrabold text-brand-text uppercase block mb-1.5">
                    Strategic Campaign Goal & Deliverables
                  </label>
                  <textarea
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    placeholder="Describe specific campaign targets, hashtag requirements, expected resonance efficiency (RE), and content formats..."
                    rows={4}
                    className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-brand-primary resize-none transition-colors"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-brand-border flex justify-end">
                <Button
                  type="button"
                  onClick={handleNext}
                  className="px-6 py-2.5 text-sm font-bold flex items-center gap-2"
                >
                  Continue to Creator Lineup <ChevronRight size={16} />
                </Button>
              </div>
            </Card>
          )}

          {/* STEP 2: CREATOR ROSTER SELECTION */}
          {step === 2 && (
            <Card className="p-6 space-y-6 border-brand-border/80 bg-brand-card shadow-lg animate-fade-in">
              <div className="border-b border-brand-border pb-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-brand-text">Creator Lineup Selection</h3>
                  <p className="text-xs text-brand-muted mt-1">
                    Select verified creators from your workspace. Senti Scores reflect real-time trust and sentiment resonance.
                  </p>
                </div>
                <div className="text-xs font-extrabold text-brand-primary px-3 py-1.5 bg-brand-primary/10 rounded-lg border border-brand-primary/20">
                  {selectedCreators.length} Creators Selected
                </div>
              </div>

              {/* Search and Badge Filters */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="w-full sm:w-64">
                  <input
                    type="text"
                    placeholder="Search creator or niche..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-brand-bg border border-brand-border text-brand-text text-xs rounded-xl px-3.5 py-2 focus:outline-none focus:border-brand-primary"
                  />
                </div>

                <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
                  {['ALL', 'ELITE', 'STRONG', 'AVERAGE'].map((badge) => (
                    <button
                      key={badge}
                      type="button"
                      onClick={() => setSelectedBadgeFilter(badge)}
                      className={`text-xxs font-extrabold px-3 py-1 rounded-full border transition-all ${
                        selectedBadgeFilter === badge 
                          ? 'bg-brand-primary text-white border-brand-primary shadow' 
                          : 'bg-brand-bg text-brand-muted border-brand-border hover:text-brand-text'
                      }`}
                    >
                      {badge === 'ALL' ? 'All Tiers' : `${badge}`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Creator Roster Grid */}
              <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
                {filteredRoster.length === 0 ? (
                  <div className="text-center py-12 border border-dashed border-brand-border rounded-xl">
                    <User className="mx-auto text-brand-muted mb-2 opacity-40" size={32} />
                    <p className="text-sm font-bold text-brand-text">No matching creators found in roster</p>
                    <p className="text-xs text-brand-muted mt-1">Try adjusting your tier filters or search keywords.</p>
                  </div>
                ) : (
                  filteredRoster.map((inf) => {
                    const isSelected = selectedCreators.some(c => c.influencer_id === inf.id);
                    const score = inf.senti_score ?? inf.centi_score ?? 0;
                    let label = inf.senti_label || 'AVERAGE';
                    if (score >= 90) label = 'ELITE';
                    else if (score >= 75) label = 'STRONG';
                    else if (score >= 60) label = 'AVERAGE';

                    const metrics = getCreatorMetrics(inf);

                    return (
                      <div 
                        key={inf.id}
                        onClick={() => handleToggleCreator(inf)}
                        className={`cursor-pointer border rounded-xl p-4 transition-all flex items-center justify-between gap-4 ${
                          isSelected 
                            ? 'bg-brand-primary/10 border-brand-primary/80 shadow-md ring-1 ring-brand-primary' 
                            : 'bg-brand-bg border-brand-border hover:border-brand-border/80 hover:bg-brand-card'
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          {/* Avatar Image */}
                          <div className="relative w-11 h-11 rounded-full overflow-hidden flex-shrink-0 bg-brand-border/60 border border-brand-border flex items-center justify-center">
                            {inf.avatar_url ? (
                              <img src={inf.avatar_url} alt={inf.display_name} className="w-full h-full object-cover" />
                            ) : (
                              <User size={20} className="text-brand-muted" />
                            )}
                            {isSelected && (
                              <div className="absolute inset-0 bg-brand-primary/80 flex items-center justify-center text-white">
                                <Check size={18} className="stroke-[3]" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-brand-text text-sm truncate">{inf.display_name}</span>
                              <span className={`text-xxs font-black px-2 py-0.5 rounded border ${getBadgeColor(label)}`}>
                                {score} • {label}
                              </span>
                            </div>
                            <p className="text-xxs text-brand-muted mt-0.5 truncate">
                              {inf.niche || 'General Content'} &nbsp;•&nbsp; 
                              Reach: <strong className="text-brand-text">{(metrics.reach / 1000).toFixed(1)}k</strong> &nbsp;•&nbsp; 
                              Est. Eng: <strong className="text-brand-text">{(metrics.engagement / 1000).toFixed(1)}k</strong>
                            </p>
                          </div>
                        </div>

                        {/* Fee Input & Action */}
                        <div className="flex items-center gap-3 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                          <div className="w-24">
                            <label className="text-[10px] uppercase text-brand-muted font-extrabold block text-right mb-0.5">
                              Fee ({currencySymbol})
                            </label>
                            <input
                              type="number"
                              value={tempFeeInputs[inf.id] || ''}
                              onChange={(e) => handleFeeChange(inf.id, e.target.value)}
                              placeholder={currency === 'NGN' ? '50000' : '500'}
                              className="w-full bg-brand-card border border-brand-border text-brand-text text-xs text-right rounded-lg px-2.5 py-1 font-mono focus:outline-none focus:border-brand-primary"
                            />
                          </div>
                          <Button
                            type="button"
                            onClick={() => handleToggleCreator(inf)}
                            className={`px-3 py-1.5 text-xs font-bold rounded-lg mt-4 ${
                              isSelected ? 'bg-rose-600 hover:bg-rose-700 text-white' : 'bg-brand-primary text-white'
                            }`}
                          >
                            {isSelected ? 'Remove' : 'Select'}
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="pt-4 border-t border-brand-border flex items-center justify-between">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleBack}
                  className="px-5 py-2.5 text-sm font-bold flex items-center gap-1.5"
                >
                  <ChevronLeft size={16} /> Back
                </Button>

                <Button
                  type="button"
                  onClick={handleNext}
                  disabled={selectedCreators.length === 0}
                  className="px-6 py-2.5 text-sm font-bold flex items-center gap-2"
                >
                  Review Proposal <ChevronRight size={16} />
                </Button>
              </div>
            </Card>
          )}

          {/* STEP 3: PROPOSAL REVIEW & SUBMISSION */}
          {step === 3 && (
            <Card className="p-6 space-y-6 border-brand-border/80 bg-brand-card shadow-lg animate-fade-in">
              <div className="border-b border-brand-border pb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-brand-text">Executive Proposal Summary</h3>
                  <p className="text-xs text-brand-muted mt-1">
                    Review predictive KPI estimations before generating the client sign-off proposal document.
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xxs uppercase tracking-wider font-bold text-brand-muted block">Stage 1 Approval</span>
                  <span className="text-sm font-extrabold text-emerald-400">Ready for Sign-off</span>
                </div>
              </div>

              {/* Campaign Meta Overview */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-brand-bg rounded-xl border border-brand-border text-xs">
                <div>
                  <span className="text-brand-muted uppercase font-bold text-xxs block">Campaign Title</span>
                  <strong className="text-brand-text font-bold text-sm truncate block mt-0.5">{name}</strong>
                </div>
                <div>
                  <span className="text-brand-muted uppercase font-bold text-xxs block">Client Brand</span>
                  <strong className="text-brand-text font-bold text-sm block mt-0.5">{brandName}</strong>
                </div>
                <div>
                  <span className="text-brand-muted uppercase font-bold text-xxs block">Timeline</span>
                  <strong className="text-brand-text font-bold block mt-0.5">
                    {startDate && endDate ? `${startDate} to ${endDate}` : 'Undetermined'}
                  </strong>
                </div>
                <div>
                  <span className="text-brand-muted uppercase font-bold text-xxs block">Total Budget</span>
                  <strong className="text-emerald-400 font-mono text-sm block mt-0.5">{currencySymbol}{Number(budget).toLocaleString()}</strong>
                </div>
              </div>

              {/* Selected Creators Table */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-brand-muted uppercase tracking-wider">Lineup & Fee Breakdown</h4>
                <div className="overflow-x-auto border border-brand-border rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                     <thead>
                       <tr className="bg-brand-bg text-brand-muted font-extrabold uppercase text-[10px] border-b border-brand-border">
                        <th className="py-3 px-4">Creator</th>
                        <th className="py-3 px-3">Senti Score</th>
                        <th className="py-3 px-3 text-right">Est. Reach</th>
                        <th className="py-3 px-3 text-right">Est. Views</th>
                        <th className="py-3 px-3 text-right">Est. Eng.</th>
                        <th className="py-3 px-3 text-right">Proposed Fee</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-border">
                      {selectedCreators.map((c) => (
                        <tr key={c.influencer_id} className="hover:bg-brand-bg/50 transition-colors">
                          <td className="py-3 px-4 flex items-center gap-2.5 font-bold text-brand-text">
                            <div className="w-7 h-7 rounded-full overflow-hidden bg-brand-border flex-shrink-0 flex items-center justify-center">
                              {c.avatar_url ? (
                                <img src={c.avatar_url} alt={c.name} className="w-full h-full object-cover" />
                              ) : (
                                <User size={14} className="text-brand-muted" />
                              )}
                            </div>
                            <span>{c.name}</span>
                          </td>
                          <td className="py-3 px-3">
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded border ${getBadgeColor(c.senti_label)}`}>
                              {c.senti_score} • {c.senti_label}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-brand-text">{c.metrics.reach.toLocaleString()}</td>
                          <td className="py-3 px-3 text-right font-mono text-brand-text">{c.metrics.views.toLocaleString()}</td>
                          <td className="py-3 px-3 text-right font-mono text-brand-primary font-bold">{c.metrics.engagement.toLocaleString()}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-emerald-400">{currencySymbol}{Number(c.fee).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-brand-primary/5 border border-brand-primary/20 text-xs text-brand-text flex items-start gap-3">
                <Sparkles className="text-brand-primary flex-shrink-0 mt-0.5" size={18} />
                <div>
                  <strong className="font-extrabold text-brand-primary block">Ready for Stage 1 Proposal Generation</strong>
                  Upon confirming, this campaign will enter <strong className="text-brand-text">PROPOSAL Stage</strong>. You can immediately generate and present the interactive WeasyPrint PDF report to the client. Once accepted, one-click sign-off transitions it to Stage 2 (Live Execution).
                </div>
              </div>

              <div className="pt-4 border-t border-brand-border flex items-center justify-between">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleBack}
                  className="px-5 py-2.5 text-sm font-bold flex items-center gap-1.5"
                >
                  <ChevronLeft size={16} /> Edit Lineup
                </Button>

                <Button
                  type="button"
                  onClick={handleSubmitProposal}
                  isLoading={isLoading}
                  className="px-7 py-2.5 text-sm font-extrabold bg-gradient-to-r from-brand-primary to-blue-600 hover:from-brand-primary/90 hover:to-blue-600/90 text-white shadow-lg flex items-center gap-2"
                >
                  <Zap size={16} /> Generate Client Proposal (Stage 1)
                </Button>
              </div>
            </Card>
          )}

        </div>

        {/* RIGHT COLUMN: Sticky Live Proposal Impact Engine */}
        <div className="lg:col-span-1 sticky top-6 space-y-6">
          <Card className="p-5 border-brand-primary/30 bg-gradient-to-br from-brand-card via-brand-card to-brand-primary/10 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-brand-border pb-3.5">
              <div className="flex items-center gap-2">
                <BarChart3 className="text-brand-primary" size={20} />
                <h3 className="font-extrabold text-brand-text text-base">Live Impact Engine</h3>
              </div>
              <span className="text-xxs uppercase tracking-wider font-extrabold text-emerald-400 px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
                Real-Time AI
              </span>
            </div>

            {/* Total Proposed Investment vs Budget */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-extrabold">
                <span className="text-brand-muted uppercase">Proposed Investment</span>
                <span className={liveProjections.isOverBudget ? 'text-rose-400' : 'text-emerald-400 font-mono'}>
                  {currencySymbol}{liveProjections.totalCost.toLocaleString()} / {currencySymbol}{Number(budget || 0).toLocaleString()}
                </span>
              </div>
              
              <div className="w-full h-2 bg-brand-bg rounded-full overflow-hidden border border-brand-border">
                <div 
                  className={`h-full transition-all duration-500 ${
                    liveProjections.isOverBudget ? 'bg-rose-500' : 'bg-gradient-to-r from-blue-500 to-emerald-400'
                  }`}
                  style={{ width: `${Math.min(100, liveProjections.budgetPct)}%` }}
                />
              </div>
              <p className="text-[11px] text-brand-muted text-right font-medium">
                {liveProjections.budgetPct}% of designated budget allocated
              </p>
            </div>

            {/* Primary Impact Grid */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="p-3.5 rounded-xl bg-brand-bg/90 border border-brand-border text-center space-y-1">
                <span className="text-xxs font-bold text-brand-muted uppercase tracking-wider block">Est. Total Reach</span>
                <span className="text-lg font-black text-brand-text font-mono block">
                  {liveProjections.totalReach >= 1000000 
                    ? `${(liveProjections.totalReach / 1000000).toFixed(1)}M` 
                    : (liveProjections.totalReach / 1000 >= 1 ? `${(liveProjections.totalReach / 1000).toFixed(1)}k` : liveProjections.totalReach)}
                </span>
                <span className="text-[10px] font-bold text-brand-primary block">Followers Pool</span>
              </div>

              <div className="p-3.5 rounded-xl bg-brand-bg/90 border border-brand-border text-center space-y-1">
                <span className="text-xxs font-bold text-brand-muted uppercase tracking-wider block">Est. Video Views</span>
                <span className="text-lg font-black text-brand-text font-mono block">
                  {liveProjections.totalViews >= 1000000 
                    ? `${(liveProjections.totalViews / 1000000).toFixed(1)}M` 
                    : (liveProjections.totalViews / 1000 >= 1 ? `${(liveProjections.totalViews / 1000).toFixed(1)}k` : liveProjections.totalViews)}
                </span>
                <span className="text-[10px] font-bold text-blue-400 block">AAR: {liveProjections.estimatedAAR}%</span>
              </div>

              <div className="p-3.5 rounded-xl bg-brand-bg/90 border border-brand-border text-center space-y-1">
                <span className="text-xxs font-bold text-brand-muted uppercase tracking-wider block">Est. Engagement</span>
                <span className="text-lg font-black text-emerald-400 font-mono block">
                  {liveProjections.totalEngagement >= 1000000 
                    ? `${(liveProjections.totalEngagement / 1000000).toFixed(1)}M` 
                    : (liveProjections.totalEngagement / 1000 >= 1 ? `${(liveProjections.totalEngagement / 1000).toFixed(1)}k` : liveProjections.totalEngagement)}
                </span>
                <span className="text-[10px] font-bold text-emerald-400 block">CR: {liveProjections.estimatedCR}%</span>
              </div>

              <div className="p-3.5 rounded-xl bg-brand-bg/90 border border-brand-border text-center space-y-1">
                <span className="text-xxs font-bold text-brand-muted uppercase tracking-wider block">Resonance (RE)</span>
                <span className="text-lg font-black text-purple-400 font-mono block">
                  {liveProjections.avgSentiScore}/100
                </span>
                <span className="text-[10px] font-bold text-purple-400 block">Avg Senti Score</span>
              </div>
            </div>

            {/* Unit Efficiency Benchmarks */}
            <div className="p-3 rounded-xl bg-brand-bg/60 border border-brand-border space-y-2">
              <span className="text-xxs font-black text-brand-muted uppercase tracking-wider block text-center">
                Projected Unit Efficiency & ROI
              </span>
              <div className="flex items-center justify-around text-xs pt-1">
                <div className="text-center">
                  <span className="text-brand-muted text-[10px] uppercase block">Cost / Engagement</span>
                  <strong className="text-brand-text font-mono font-bold">{currencySymbol}{liveProjections.cpe} CPE</strong>
                </div>
                <div className="h-6 w-[1px] bg-brand-border" />
                <div className="text-center">
                  <span className="text-brand-muted text-[10px] uppercase block">Cost / 1k Views</span>
                  <strong className="text-brand-text font-mono font-bold">{currencySymbol}{liveProjections.cpm} CPM</strong>
                </div>
              </div>
            </div>

            <div className="text-center">
              <p className="text-[11px] text-brand-muted">
                Projections are driven by Sentimentri&apos;s proprietary algorithm using historical creator data and audience resonance weighting.
              </p>
            </div>
          </Card>
        </div>

      </div>
    </div>
  );
}
