'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Check, Sparkles, User, BarChart3, ShieldAlert, Zap, Plus, RotateCcw } from 'lucide-react';
import { CreatorAvatar } from '@/components/ui/CreatorAvatar';
import { Panel, PanelHeader, Pill, buttonClass, cx, scoreTier } from '@/components/ui/kit';
import { CampaignGoalsSelect, CampaignGoalsValue, formatCampaignGoal } from '@/components/campaigns/CampaignGoalsSelect';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { api, InsufficientCreditsError } from '@/lib/api';
import { Influencer, Brand, GlobalInfluencerSearchResult } from '@/lib/types';
import { usePaywallStore } from '@/stores/paywallStore';
import { useGlobalInfluencerCatalog } from '@/hooks/queries/useInfluencers';
import { queryKeys } from '@/lib/queryKeys';
import { useWalkthroughStore } from '@/stores/walkthroughStore';
import { DEMO_CREATOR_ID, DEMO_GLOBAL_CREATOR_ID, DEMO_INFLUENCER } from '@/lib/walkthrough/demoData';

const INPUT = 'h-10 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--accent)]';
const LABEL = 'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--muted)]';

export default function CreateCampaignWizard() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { activeWorkspace } = useAuthStore();
  const { brands } = useWorkspaceStore();
  const isWalkthroughActive = useWalkthroughStore((s) => s.isActive);
  const nextWalkthroughStep = useWalkthroughStore((s) => s.nextStep);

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
  const [goalsValue, setGoalsValue] = useState<CampaignGoalsValue>({
    selectedGoals: [],
    showCustomGoal: false,
    customGoal: '',
  });

  // Step 2: Creator Lineup Selection — from Global Catalog (cached via TanStack Query)
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBadgeFilter, setSelectedBadgeFilter] = useState<string>('ALL');
  const {
    data: catalogData,
    isLoading: catalogLoading,
    isFetching: catalogFetching,
    refetch: refetchCatalog,
    error: catalogError,
  } = useGlobalInfluencerCatalog({ workspaceId: activeWorkspace?.id });
  const catalogLocked = catalogError instanceof InsufficientCreditsError;
  const catalogCreators: GlobalInfluencerSearchResult[] = useMemo(
    () => (catalogLocked ? [] : catalogData?.results || []),
    [catalogLocked, catalogData]
  );
  const [selectedCreators, setSelectedCreators] = useState<{ 
    influencer_id: number; 
    global_influencer_id: number;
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
  const [draftRestored, setDraftRestored] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const hydratedWorkspaceRef = useRef<number | null>(null);
  const prevCurrencyRef = useRef<string>('NGN');
  const currencyRef = useRef<string>('NGN');

  useEffect(() => {
    currencyRef.current = currency;
  }, [currency]);

  const draftStorageKey = activeWorkspace ? `senti_campaign_draft_${activeWorkspace.id}` : null;

  const currencies = [
    { code: 'NGN', symbol: '₦' },
    { code: 'USD', symbol: '$' },
    { code: 'GBP', symbol: '£' },
    { code: 'EUR', symbol: '€' },
    { code: 'ZAR', symbol: 'R' }
  ];
  const currentCurrency = currencies.find(c => c.code === currency) || { code: 'NGN', symbol: '₦' };
  const currencySymbol = currentCurrency.symbol;

  // Populate default fees whenever cached catalog creators are available
  useEffect(() => {
    if (catalogCreators.length === 0) return;
    const defaultFee = currencyRef.current === 'NGN' ? '50000' : '500';
    setTempFeeInputs(prev => {
      let changed = false;
      const next = { ...prev };
      catalogCreators.forEach(inf => {
        if (!(inf.id in next)) {
          next[inf.id] = defaultFee;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [catalogCreators]);

  const resetFormToDefaults = () => {
    setStep(1);
    setName('');
    setSelectedBrandOption('');
    setBrandName('');
    setBudget('');
    setCurrency('NGN');
    prevCurrencyRef.current = 'NGN';
    setStartDate('');
    setEndDate('');
    setGoalsValue({ selectedGoals: [], showCustomGoal: false, customGoal: '' });
    setSelectedCreators([]);
    const nextFees: { [key: number]: string } = {};
    catalogCreators.forEach(inf => {
      nextFees[inf.id] = '50000';
    });
    setTempFeeInputs(nextFees);
    setDraftRestored(false);
    setLastSavedAt(null);
    setErrorMsg('');
  };

  // Restore auto-saved draft when workspace loads or changes
  useEffect(() => {
    if (!activeWorkspace || !draftStorageKey) return;
    if (hydratedWorkspaceRef.current === activeWorkspace.id) return;
    hydratedWorkspaceRef.current = activeWorkspace.id;

    resetFormToDefaults();

    try {
      const raw = localStorage.getItem(draftStorageKey);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') return;

      if (saved.step === 1 || saved.step === 2 || saved.step === 3) setStep(saved.step);
      if (typeof saved.name === 'string') setName(saved.name);
      if (typeof saved.selectedBrandOption === 'string') setSelectedBrandOption(saved.selectedBrandOption);
      if (typeof saved.brandName === 'string') setBrandName(saved.brandName);
      if (typeof saved.budget === 'string') setBudget(saved.budget);
      if (typeof saved.currency === 'string') {
        setCurrency(saved.currency);
        prevCurrencyRef.current = saved.currency;
      }
      if (typeof saved.startDate === 'string') setStartDate(saved.startDate);
      if (typeof saved.endDate === 'string') setEndDate(saved.endDate);
      if (saved.goalsValue && typeof saved.goalsValue === 'object') {
        setGoalsValue({
          selectedGoals: Array.isArray(saved.goalsValue.selectedGoals) ? saved.goalsValue.selectedGoals : [],
          showCustomGoal: Boolean(saved.goalsValue.showCustomGoal),
          customGoal: typeof saved.goalsValue.customGoal === 'string' ? saved.goalsValue.customGoal : '',
        });
      }
      if (Array.isArray(saved.selectedCreators)) setSelectedCreators(saved.selectedCreators);
      if (saved.tempFeeInputs && typeof saved.tempFeeInputs === 'object') setTempFeeInputs(saved.tempFeeInputs);
      if (typeof saved.savedAt === 'string') setLastSavedAt(saved.savedAt);
      setDraftRestored(true);
    } catch {
      // Ignore malformed draft
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspace, draftStorageKey]);

  // Auto-save progress to localStorage (debounced)
  const persistDraft = () => {
    if (!draftStorageKey) return;
    const hasProgress =
      Boolean(name.trim()) ||
      Boolean(brandName.trim()) ||
      Boolean(budget.trim()) ||
      Boolean(startDate) ||
      Boolean(endDate) ||
      goalsValue.selectedGoals.length > 0 ||
      Boolean(goalsValue.customGoal.trim()) ||
      selectedCreators.length > 0 ||
      step > 1;

    if (!hasProgress) return;
    try {
      const savedAt = new Date().toISOString();
      localStorage.setItem(
        draftStorageKey,
        JSON.stringify({
          step,
          name,
          selectedBrandOption,
          brandName,
          budget,
          currency,
          startDate,
          endDate,
          goalsValue,
          selectedCreators,
          tempFeeInputs,
          savedAt,
        })
      );
      setLastSavedAt(savedAt);
    } catch {
      // Ignore storage quota errors
    }
  };

  useEffect(() => {
    if (isWalkthroughActive) return;
    if (!activeWorkspace || hydratedWorkspaceRef.current !== activeWorkspace.id) return;
    const timer = setTimeout(() => persistDraft(), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isWalkthroughActive,
    activeWorkspace,
    step,
    name,
    selectedBrandOption,
    brandName,
    budget,
    currency,
    startDate,
    endDate,
    goalsValue,
    selectedCreators,
    tempFeeInputs,
  ]);

  const handleDiscardDraft = () => {
    if (draftStorageKey) {
      try {
        localStorage.removeItem(draftStorageKey);
      } catch {
        // Ignore
      }
    }
    resetFormToDefaults();
  };

  // Update default fees only when currency actually changes from user action (preserve custom fees)
  useEffect(() => {
    if (prevCurrencyRef.current === currency) return;
    const oldDefault = prevCurrencyRef.current === 'NGN' ? '50000' : '500';
    const newDefault = currency === 'NGN' ? '50000' : '500';
    prevCurrencyRef.current = currency;
    setTempFeeInputs(prev => {
      const next: { [key: number]: string } = { ...prev };
      catalogCreators.forEach(inf => {
        if (!next[inf.id] || next[inf.id] === oldDefault) {
          next[inf.id] = newDefault;
        }
      });
      return next;
    });
    setSelectedCreators(prev => prev.map(c => ({
      ...c,
      fee: !c.fee || c.fee === oldDefault ? newDefault : c.fee
    })));
  }, [currency, catalogCreators]);

  // Compute live projections for sidebar
  const liveProjections = useMemo(() => {
    let totalReach = 0;
    let totalViews = 0;
    let totalEngagement = 0;
    let totalCost = 0;

    selectedCreators.forEach(c => {
      totalReach += c.metrics.reach;
      totalViews += c.metrics.views;
      totalEngagement += c.metrics.engagement;
      totalCost += Number(c.fee) || 0;
    });

    const engagementRate = totalViews > 0 ? ((totalEngagement / totalViews) * 100).toFixed(2) : '0.00';
    const cpe = totalEngagement > 0 ? (totalCost / totalEngagement).toFixed(2) : '0.00';
    const cpm = totalViews > 0 ? ((totalCost / totalViews) * 1000).toFixed(2) : '0.00';

    const targetBudget = Number(budget) || 0;
    const budgetPct = targetBudget > 0 ? Math.min(100, Math.round((totalCost / targetBudget) * 100)) : 0;

    return {
      totalReach,
      totalViews,
      totalEngagement,
      totalCost,
      engagementRate,
      cpe,
      cpm,
      budgetPct,
      isOverBudget: targetBudget > 0 && totalCost > targetBudget
    };
  }, [selectedCreators, budget]);

  const getGlobalCreatorMetrics = (inf: GlobalInfluencerSearchResult) => {
    let reach = 0;
    let views = 0;
    let eng = 0;
    if (inf.platform_metrics && inf.platform_metrics.length > 0) {
      inf.platform_metrics.forEach(m => {
        reach += m.followers || 0;
        views += m.avg_views || Math.round((m.followers || 0) * 0.15);
        eng += (m.avg_likes || 0) + (m.avg_comments || 0) + (m.avg_shares || 0) + (m.avg_saves || 0) + (m.avg_reposts || 0);
      });
    } else {
      reach = inf.total_followers || 0;
    }
    const score = inf.senti_score ?? inf.centi_score ?? 0;
    return { reach, views, engagement: eng, re: score };
  };

  const handleToggleCreator = (inf: GlobalInfluencerSearchResult) => {
    const isSelected = selectedCreators.some(c => c.global_influencer_id === inf.id);
    if (isSelected) {
      setSelectedCreators(selectedCreators.filter(c => c.global_influencer_id !== inf.id));
    } else {
      const metrics = getGlobalCreatorMetrics(inf);
      const score = inf.senti_score ?? 0;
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
          global_influencer_id: inf.id,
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
    setSelectedCreators(prev => prev.map(c => c.global_influencer_id === id ? { ...c, fee: val } : c));
  };

  // Filter catalog for Step 2
  const filteredCatalog = useMemo(() => {
    return catalogCreators.filter(inf => {
      const nameMatch = inf.display_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (inf.niche && inf.niche.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (inf.ig_handle && inf.ig_handle.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (inf.tiktok_handle && inf.tiktok_handle.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (inf.x_handle && inf.x_handle.toLowerCase().includes(searchQuery.toLowerCase()));
      
      const score = inf.senti_score ?? 0;
      let label = 'BELOW';
      if (score >= 90) label = 'ELITE';
      else if (score >= 75) label = 'STRONG';
      else if (score >= 60) label = 'AVERAGE';

      const badgeMatch = selectedBadgeFilter === 'ALL' || label === selectedBadgeFilter;
      return nameMatch && badgeMatch;
    });
  }, [catalogCreators, searchQuery, selectedBadgeFilter]);

  const handleNext = () => {
    if (step === 1) {
      if (!name.trim() || !brandName.trim()) {
        setErrorMsg('Please complete all campaign requirement fields before proceeding.');
        return;
      }
      if (goalsValue.showCustomGoal && !goalsValue.customGoal.trim() && goalsValue.selectedGoals.length === 0) {
        setErrorMsg('Please enter your custom campaign goal or select one from the list.');
        return;
      }
      if (formatCampaignGoal(goalsValue).length > 2000) {
        setErrorMsg('Campaign goal must be 2,000 characters or fewer.');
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
    if (isWalkthroughActive) {
      nextWalkthroughStep();
      router.push('/campaigns/demo');
      return;
    }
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
        queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.brands(activeWorkspace.id) });
      }

      const finalGoal = formatCampaignGoal(goalsValue);

      // Submit campaign with PROPOSAL status — backend atomically links global creators into workspace
      const created = await api.post('/campaigns/', {
        workspace: activeWorkspace.id,
        name,
        brand: brandId,
        budget: Number(budget) || 0,
        currency,
        start_date: startDate || null,
        end_date: endDate || null,
        goal: finalGoal,
        status: 'PROPOSAL',
        influencers: selectedCreators.map((c) => ({
          global_influencer_id: c.global_influencer_id,
          fee: Number(c.fee) || 0,
          post_url: undefined
        }))
      });

      queryClient.invalidateQueries({ queryKey: queryKeys.campaigns.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.lists() });

      if (draftStorageKey) {
        try {
          localStorage.removeItem(draftStorageKey);
        } catch {
          // Ignore
        }
      }

      router.push(`/campaigns/${created.id}`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to generate proposal. Please check parameters and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isWalkthroughActive) return;
    setName('GlowTech Studio Light Launch (Demo)');
    setSelectedBrandOption('__NEW__');
    setBrandName('GlowTech Labs');
    setBudget('350000');
    setCurrency('NGN');
    setStartDate('2026-12-18');
    setEndDate('2026-12-31');
    setSelectedCreators([
      {
        influencer_id: DEMO_CREATOR_ID,
        global_influencer_id: DEMO_GLOBAL_CREATOR_ID,
        name: DEMO_INFLUENCER.display_name,
        avatar_url: DEMO_INFLUENCER.avatar_url,
        fee: '250000',
        senti_score: 88,
        senti_label: 'Elite',
        metrics: { reach: 319158, views: 285000, engagement: 19000, re: 8.6 },
      },
    ]);
  }, [isWalkthroughActive]);

  return (
    <div data-tour="campaign-wizard-card" className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* Header & Breadcrumbs */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[var(--line)] pb-4">
        <div>
          <Link 
            href="/campaigns" 
            className="text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] inline-flex items-center gap-1 mb-2 transition-colors"
          >
            <ChevronLeft size={15} /> Exit to Campaigns
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">Campaign Planning Studio</h1>
            <Pill tone="accent">
              <Sparkles size={12} className="animate-pulse" /> Stage 1: Proposal
            </Pill>
            {lastSavedAt && (
              <div className="inline-flex items-center gap-2 text-xs text-[var(--muted)]">
                <span>{draftRestored ? 'Draft restored · Auto-saved' : 'Progress auto-saved'}</span>
                <button
                  type="button"
                  onClick={handleDiscardDraft}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] underline-offset-2 hover:underline"
                  title="Clear saved draft and start fresh"
                >
                  <RotateCcw size={12} /> Discard draft
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Wizard Steps Indicator Bar */}
        <div className="inline-flex max-w-full overflow-x-auto rounded-xl bg-[var(--surface-hover)] p-1 border border-[var(--line)]">
          <button 
            type="button" 
            onClick={() => step > 1 && setStep(1)}
            className={cx(
              'flex shrink-0 whitespace-nowrap items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
              step === 1 ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]'
            )}
          >
            <span className="w-4 h-4 rounded-full bg-[var(--accent)] text-[var(--on-accent)] flex items-center justify-center text-[10px] font-bold">1</span>
            Requirements
          </button>
          <div className="flex shrink-0 items-center px-1 text-[var(--muted)]"><ChevronRight size={13} /></div>
          <button 
            type="button" 
            onClick={() => step > 2 && setStep(2)}
            disabled={step < 2}
            className={cx(
              'flex shrink-0 whitespace-nowrap items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
              step === 2 ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] disabled:opacity-40'
            )}
          >
            <span className="w-4 h-4 rounded-full bg-[var(--surface-hover)] text-[var(--text)] border border-[var(--line)] flex items-center justify-center text-[10px] font-bold">2</span>
            Creator Lineup
          </button>
          <div className="flex shrink-0 items-center px-1 text-[var(--muted)]"><ChevronRight size={13} /></div>
          <button 
            type="button" 
            disabled={step < 3}
            className={cx(
              'flex shrink-0 whitespace-nowrap items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
              step === 3 ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] disabled:opacity-40'
            )}
          >
            <span className="w-4 h-4 rounded-full bg-[var(--surface-hover)] text-[var(--text)] border border-[var(--line)] flex items-center justify-center text-[10px] font-bold">3</span>
            Proposal Review
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-[var(--neg-soft)] text-[var(--neg)] text-xs font-medium px-4 py-3 rounded-xl flex items-center gap-2 border border-[color-mix(in_srgb,var(--neg)_30%,transparent)]">
          <ShieldAlert size={16} /> {errorMsg}
        </div>
      )}

      {/* Grid Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* LEFT TWO COLUMNS: Active Wizard Step */}
        <div className="lg:col-span-2 space-y-6">
          {/* STEP 1: CAMPAIGN FUNDAMENTALS */}
          {step === 1 && (
            <Panel className="space-y-6">
              <PanelHeader
                title="Campaign Fundamentals"
                subtitle="Define the core objectives, target timelines, and financial constraints for your campaign proposal."
              />

              <div className="space-y-4 pt-1">
                <div>
                  <label className={LABEL}>Campaign Title *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Q3 Premium Lifestyle & Taste Campaign"
                    className={INPUT}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  <div>
                    <label className={LABEL}>Brand / Client *</label>
                    <select
                      required
                      value={selectedBrandOption}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSelectedBrandOption(val);
                        if (val !== '__NEW__') setBrandName(val);
                        else setBrandName('');
                      }}
                      className={INPUT}
                    >
                      <option value="">Select client...</option>
                      {brands.map(b => (
                        <option key={b.id} value={b.name}>{b.name}</option>
                      ))}
                      <option value="__NEW__">+ Create New Client Profile...</option>
                    </select>
                  </div>

                  <div>
                    <label className={LABEL}>Currency *</label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className={INPUT}
                    >
                      <option value="NGN">Nigerian Naira (₦)</option>
                      <option value="USD">US Dollar ($)</option>
                      <option value="GBP">British Pound (£)</option>
                      <option value="EUR">Euro (€)</option>
                      <option value="ZAR">South African Rand (R)</option>
                    </select>
                  </div>

                  <div>
                    <label className={LABEL}>Target Budget *</label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-[var(--muted)] font-medium text-sm">{currencySymbol}</span>
                      <input
                        type="number"
                        required
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
                        placeholder={currency === 'NGN' ? '1000000' : '10000'}
                        className={cx(INPUT, 'pl-8 font-mono')}
                      />
                    </div>
                  </div>
                </div>

                {selectedBrandOption === '__NEW__' && (
                  <div className="p-3.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--line)] space-y-1.5">
                    <label className={LABEL}>New Client Name</label>
                    <input
                      type="text"
                      required
                      value={brandName}
                      onChange={(e) => setBrandName(e.target.value)}
                      placeholder="e.g. Unilever Nigeria, Coca-Cola Africa, etc."
                      className={INPUT}
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div>
                    <label className={LABEL}>Start Date <span className="text-[var(--muted)] normal-case font-normal">(Optional)</span></label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className={INPUT}
                    />
                  </div>

                  <div>
                    <label className={LABEL}>End Date <span className="text-[var(--muted)] normal-case font-normal">(Optional)</span></label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className={INPUT}
                    />
                  </div>
                </div>

                <CampaignGoalsSelect
                  label="Campaign Goals (select one or more)"
                  labelId="create-campaign-goals-label"
                  labelClassName={LABEL}
                  value={goalsValue}
                  onChange={setGoalsValue}
                />
              </div>

              <div className="pt-4 border-t border-[var(--line)] flex justify-end">
                <button
                  type="button"
                  onClick={handleNext}
                  className={buttonClass({ variant: 'primary', size: 'md' })}
                >
                  Continue to Creator Lineup <ChevronRight size={15} />
                </button>
              </div>
            </Panel>
          )}

          {/* STEP 2: CREATOR ROSTER SELECTION */}
          {step === 2 && (
            <Panel className="space-y-6">
              <div className="border-b border-[var(--line)] pb-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-[var(--text)]">Creator Lineup Selection</h3>
                  <p className="text-xs text-[var(--muted)] mt-0.5">
                    Select verified creators from the global catalog. Senti Scores reflect real-time trust and sentiment resonance.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => refetchCatalog()}
                    disabled={catalogFetching}
                    className={buttonClass({ variant: 'secondary', size: 'sm' })}
                    title="Refresh creator catalog"
                  >
                    {catalogFetching ? 'Refreshing…' : 'Refresh list'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      persistDraft();
                      router.push('/influencers?add=1&returnTo=/campaigns/new');
                    }}
                    className={buttonClass({ variant: 'secondary', size: 'sm' })}
                  >
                    <Plus size={14} /> Profile new creator
                  </button>
                  <Pill tone="accent">
                    {selectedCreators.length} Selected
                  </Pill>
                </div>
              </div>

              {/* Search and Badge Filters */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3.5">
                <div className="w-full sm:w-64">
                  <input
                    type="text"
                    placeholder="Search creator or niche..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={INPUT}
                  />
                </div>

                <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
                  {['ALL', 'ELITE', 'STRONG', 'AVERAGE'].map((badge) => (
                    <button
                      key={badge}
                      type="button"
                      onClick={() => setSelectedBadgeFilter(badge)}
                      className={cx(
                        'text-xs font-medium px-3 py-1 rounded-full border transition-colors',
                        selectedBadgeFilter === badge
                          ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)]'
                          : 'bg-[var(--surface)] text-[var(--muted)] border-[var(--line)] hover:text-[var(--text)]'
                      )}
                    >
                      {badge === 'ALL' ? 'All Tiers' : badge}
                    </button>
                  ))}
                </div>
              </div>

              {/* Global Creator Catalog Grid */}
              <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
                {catalogLoading ? (
                  <div className="text-center py-10 border border-dashed border-[var(--line)] rounded-xl">
                    <p className="text-sm text-[var(--muted)]">Loading global creator catalog…</p>
                  </div>
                ) : catalogLocked ? (
                  <div className="text-center py-10 px-4 border border-dashed border-[var(--line)] rounded-xl space-y-3">
                    <ShieldAlert className="mx-auto text-amber-500" size={28} />
                    <div>
                      <p className="text-sm font-medium text-[var(--text)]">Credits required to unlock global creator catalog</p>
                      <p className="text-xs text-[var(--muted)] mt-0.5">Verify your email for 50 free trial credits or top up to browse and select creators.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => usePaywallStore.getState().openPaywall({
                        requiredCredits: 1,
                        availableCredits: 0,
                        action: 'access the global creator catalog',
                      })}
                      className={buttonClass({ variant: 'primary', size: 'sm' })}
                    >
                      <Zap size={14} /> Unlock Creator Catalog
                    </button>
                  </div>
                ) : filteredCatalog.length === 0 ? (
                  <div className="text-center py-10 px-4 border border-dashed border-[var(--line)] rounded-xl space-y-2.5">
                    <User className="mx-auto text-[var(--muted)] mb-1 opacity-40" size={28} />
                    <p className="text-sm font-medium text-[var(--text)]">No matching creators found in catalog</p>
                    <p className="text-xs text-[var(--muted)] mt-0.5">Try adjusting your filters or request a new creator to add them globally.</p>
                    <Link
                      href="/influencers?add=1&returnTo=/campaigns/new"
                      onClick={() => persistDraft()}
                      className={buttonClass({ variant: 'secondary', size: 'sm' })}
                    >
                      <Plus size={14} /> Profile new creator
                    </Link>
                  </div>
                ) : (
                  filteredCatalog.map((inf) => {
                    const isSelected = selectedCreators.some(c => c.global_influencer_id === inf.id);
                    const score = inf.senti_score ?? 0;
                    const tier = scoreTier(score);
                    const metrics = getGlobalCreatorMetrics(inf);

                    return (
                      <div 
                        key={inf.id}
                        onClick={() => handleToggleCreator(inf)}
                        className={cx(
                          'cursor-pointer border rounded-xl p-3.5 transition-all flex items-center justify-between gap-3.5',
                          isSelected
                            ? 'bg-[var(--surface-hover)] border-[var(--accent)] shadow-sm'
                            : 'bg-[var(--surface)] border-[var(--line)] hover:border-[var(--line-strong)]'
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {/* Avatar */}
                          <div className="relative w-10 h-10 rounded-full overflow-hidden shrink-0">
                            <CreatorAvatar
                              name={inf.display_name}
                              avatarUrl={inf.avatar_url}
                              globalId={inf.id}
                              version={inf.last_scraped_at}
                              className="w-full h-full text-xs"
                            />
                            {isSelected && (
                              <div className="absolute inset-0 bg-[var(--accent)]/80 flex items-center justify-center text-white">
                                <Check size={16} strokeWidth={3} />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-[var(--text)] text-sm truncate">{inf.display_name}</span>
                              <Pill tone={tier.tone}>
                                {score} · {tier.label}
                              </Pill>
                            </div>
                            <p className="text-xs text-[var(--muted)] mt-0.5 truncate">
                              {inf.niche || 'General'} · 
                              Reach: <strong className="text-[var(--text)] font-medium">{(metrics.reach / 1000).toFixed(1)}k</strong> · 
                              Est. Eng: <strong className="text-[var(--text)] font-medium">{(metrics.engagement / 1000).toFixed(1)}k</strong>
                            </p>
                          </div>
                        </div>

                        {/* Fee Input & Action */}
                        <div className="flex items-center gap-3 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <div className="w-24">
                            <label className="text-[10px] uppercase text-[var(--muted)] font-semibold block text-right mb-0.5">
                              Fee ({currencySymbol})
                            </label>
                            <input
                              type="number"
                              value={tempFeeInputs[inf.id] || ''}
                              onChange={(e) => handleFeeChange(inf.id, e.target.value)}
                              placeholder={currency === 'NGN' ? '50000' : '500'}
                              className={cx(INPUT, 'h-8 text-right font-mono text-xs px-2')}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleCreator(inf)}
                            className={cx(
                              'px-3 py-1.5 text-xs font-medium rounded-lg mt-3 transition-colors',
                              isSelected
                                ? 'bg-[var(--neg-soft)] text-[var(--neg)] hover:bg-[var(--neg)] hover:text-white'
                                : 'bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)]'
                            )}
                          >
                            {isSelected ? 'Remove' : 'Select'}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="pt-4 border-t border-[var(--line)] flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleBack}
                  className={buttonClass({ variant: 'secondary', size: 'md' })}
                >
                  <ChevronLeft size={15} /> Back
                </button>

                <button
                  type="button"
                  onClick={handleNext}
                  disabled={selectedCreators.length === 0}
                  className={buttonClass({ variant: 'primary', size: 'md' })}
                >
                  Review Proposal <ChevronRight size={15} />
                </button>
              </div>
            </Panel>
          )}

          {/* STEP 3: PROPOSAL REVIEW & SUBMISSION */}
          {step === 3 && (
            <Panel className="space-y-6">
              <div className="border-b border-[var(--line)] pb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-[var(--text)]">Executive Proposal Summary</h3>
                  <p className="text-xs text-[var(--muted)] mt-0.5">
                    Review predictive KPI estimations before generating the client sign-off proposal document.
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-[var(--muted)] block">Stage 1</span>
                  <span className="text-xs font-semibold text-[var(--pos)]">Ready for Proposal</span>
                </div>
              </div>

              {/* Campaign Meta Overview */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 p-3.5 bg-[var(--surface-hover)] rounded-xl border border-[var(--line)] text-xs">
                <div>
                  <span className="text-[var(--muted)] uppercase font-semibold text-[10px] block">Title</span>
                  <strong className="text-[var(--text)] font-semibold text-xs truncate block mt-0.5">{name}</strong>
                </div>
                <div>
                  <span className="text-[var(--muted)] uppercase font-semibold text-[10px] block">Client</span>
                  <strong className="text-[var(--text)] font-semibold text-xs block mt-0.5">{brandName}</strong>
                </div>
                <div>
                  <span className="text-[var(--muted)] uppercase font-semibold text-[10px] block">Timeline</span>
                  <strong className="text-[var(--text)] font-semibold text-xs block mt-0.5">
                    {startDate && endDate ? `${startDate} to ${endDate}` : 'Undetermined'}
                  </strong>
                </div>
                <div>
                  <span className="text-[var(--muted)] uppercase font-semibold text-[10px] block">Budget</span>
                  <strong className="text-[var(--pos)] font-mono text-xs block mt-0.5">{currencySymbol}{Number(budget).toLocaleString()}</strong>
                </div>
              </div>

              {/* Selected Creators Table */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-[var(--muted)] uppercase tracking-wider">Lineup & Fee Breakdown</h4>
                <div className="overflow-x-auto border border-[var(--line)] rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[var(--surface-hover)] text-[var(--muted)] font-semibold uppercase text-[10px] border-b border-[var(--line)]">
                        <th className="py-2.5 px-3">Creator</th>
                        <th className="py-2.5 px-3">Senti Score</th>
                        <th className="py-2.5 px-3 text-right">Est. Reach</th>
                        <th className="py-2.5 px-3 text-right">Est. Views</th>
                        <th className="py-2.5 px-3 text-right">Est. Eng.</th>
                        <th className="py-2.5 px-3 text-right">Proposed Fee</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {selectedCreators.map((c) => {
                        const tier = scoreTier(c.senti_score);
                        return (
                          <tr key={c.influencer_id} className="hover:bg-[var(--surface-hover)] transition-colors">
                            <td className="py-2.5 px-3 flex items-center gap-2 font-medium text-[var(--text)]">
                              <CreatorAvatar
                                name={c.name}
                                avatarUrl={c.avatar_url}
                                globalId={c.global_influencer_id}
                                influencerId={c.influencer_id}
                                className="w-6 h-6 text-[10px]"
                              />
                              <span>{c.name}</span>
                            </td>
                            <td className="py-2.5 px-3">
                              <Pill tone={tier.tone}>
                                {c.senti_score} · {tier.label}
                              </Pill>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-[var(--text)]">{c.metrics.reach.toLocaleString()}</td>
                            <td className="py-2.5 px-3 text-right font-mono text-[var(--text)]">{c.metrics.views.toLocaleString()}</td>
                            <td className="py-2.5 px-3 text-right font-mono text-[var(--accent-text)] font-semibold">{c.metrics.engagement.toLocaleString()}</td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold text-[var(--pos)]">{currencySymbol}{Number(c.fee).toLocaleString()}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--line)] text-xs text-[var(--text)] flex items-start gap-2.5">
                <Sparkles className="text-[var(--accent-text)] shrink-0 mt-0.5" size={16} />
                <div className="leading-relaxed">
                  <strong className="font-semibold text-[var(--text)] block">Ready for Stage 1 Proposal Generation</strong>
                  Upon confirming, this campaign will enter <strong className="text-[var(--accent-text)]">PROPOSAL Stage</strong>. You can immediately generate and present the interactive WeasyPrint PDF report to the client. Once accepted, one-click sign-off transitions it to Stage 2 (Live Execution).
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--line)] flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleBack}
                  className={buttonClass({ variant: 'secondary', size: 'md' })}
                >
                  <ChevronLeft size={15} /> Edit Lineup
                </button>

                <button
                  type="button"
                  onClick={handleSubmitProposal}
                  disabled={isLoading}
                  className={buttonClass({ variant: 'primary', size: 'md' })}
                >
                  <Zap size={15} /> {isLoading ? 'Generating Proposal...' : 'Generate Client Proposal (Stage 1)'}
                </button>
              </div>
            </Panel>
          )}
        </div>

        {/* RIGHT COLUMN: Sticky Live Proposal Impact Engine */}
        <div className="lg:col-span-1 sticky top-20 space-y-4">
          <Panel className="space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="text-[var(--accent-text)]" size={18} />
                <h3 className="font-semibold text-[var(--text)] text-sm">Live Impact Engine</h3>
              </div>
              <Pill tone="pos">Real Time</Pill>
            </div>

            {/* Total Proposed Investment vs Budget */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs font-medium">
                <span className="text-[var(--muted)]">Investment</span>
                <span className={cx('text-right', liveProjections.isOverBudget ? 'text-[var(--neg)] font-mono' : 'text-[var(--pos)] font-mono')}>
                  {currencySymbol}{liveProjections.totalCost.toLocaleString()} / {currencySymbol}{Number(budget || 0).toLocaleString()}
                </span>
              </div>
              
              <div className="w-full h-2 bg-[var(--surface-hover)] rounded-full overflow-hidden border border-[var(--line)]">
                <div 
                  className={cx(
                    'h-full transition-all duration-300',
                    liveProjections.isOverBudget ? 'bg-[var(--neg)]' : 'bg-[var(--accent)]'
                  )}
                  style={{ width: `${Math.min(100, liveProjections.budgetPct)}%` }}
                />
              </div>
              <p className="text-[11px] text-[var(--muted)] text-right">
                {liveProjections.budgetPct}% of budget allocated
              </p>
            </div>

            {/* Primary Impact Grid */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="p-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--line)] text-center space-y-0.5">
                <span className="text-[10px] font-semibold text-[var(--muted)] uppercase tracking-wider block">Est. Reach</span>
                <span className="text-base font-bold text-[var(--text)] font-mono block">
                  {liveProjections.totalReach >= 1000000 
                    ? `${(liveProjections.totalReach / 1000000).toFixed(1)}M` 
                    : (liveProjections.totalReach / 1000 >= 1 ? `${(liveProjections.totalReach / 1000).toFixed(1)}k` : liveProjections.totalReach)}
                </span>
                <span className="text-[10px] text-[var(--muted)] block">Followers Pool</span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--line)] text-center space-y-0.5">
                <span className="text-[10px] font-semibold text-[var(--muted)] uppercase tracking-wider block">Est. Views</span>
                <span className="text-base font-bold text-[var(--text)] font-mono block">
                  {liveProjections.totalViews >= 1000000 
                    ? `${(liveProjections.totalViews / 1000000).toFixed(1)}M` 
                    : (liveProjections.totalViews / 1000 >= 1 ? `${(liveProjections.totalViews / 1000).toFixed(1)}k` : liveProjections.totalViews)}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--line)] text-center space-y-0.5">
                <span className="text-[10px] font-semibold text-[var(--muted)] uppercase tracking-wider block">Est. Eng.</span>
                <span className="text-base font-bold text-[var(--pos)] font-mono block">
                  {liveProjections.totalEngagement >= 1000000 
                    ? `${(liveProjections.totalEngagement / 1000000).toFixed(1)}M` 
                    : (liveProjections.totalEngagement / 1000 >= 1 ? `${(liveProjections.totalEngagement / 1000).toFixed(1)}k` : liveProjections.totalEngagement)}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--line)] text-center space-y-0.5">
                <span className="text-[10px] font-semibold text-[var(--muted)] uppercase tracking-wider block">Engagement Rate</span>
                <span className="text-base font-bold text-[var(--accent-text)] font-mono block">
                  {liveProjections.engagementRate}%
                </span>
                <span className="text-[10px] text-[var(--muted)] block">Est. Eng / Est. Views</span>
              </div>
            </div>

            {/* Unit Efficiency Benchmarks */}
            <div className="p-2.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--line)] space-y-1.5">
              <span className="text-[10px] font-semibold text-[var(--muted)] uppercase tracking-wider block text-center">
                Unit Efficiency
              </span>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs pt-0.5">
                <div className="min-w-0 break-words text-center">
                  <span className="text-[var(--muted)] text-[10px] block">Cost / Engagement</span>
                  <strong className="text-[var(--text)] font-mono font-medium">{currencySymbol}{liveProjections.cpe} CPE</strong>
                </div>
                <div className="h-5 w-[1px] bg-[var(--line)]" />
                <div className="min-w-0 break-words text-center">
                  <span className="text-[var(--muted)] text-[10px] block">Cost / 1k Views</span>
                  <strong className="text-[var(--text)] font-mono font-medium">{currencySymbol}{liveProjections.cpm} CPM</strong>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-[var(--muted)] leading-relaxed text-center">
              Projections driven by Senti&apos;s algorithm using historical creator data and audience resonance weighting.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
