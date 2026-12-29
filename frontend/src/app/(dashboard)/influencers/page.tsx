'use client';

import React, { Suspense, useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus, RefreshCw, Search, X, Sparkles, Check, ChevronDown, ChevronLeft, ChevronRight, Lock, Zap, ArrowLeft, ExternalLink, LocateFixed } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Dropdown, EmptyState, Pill, ScoreRing, Select, buttonClass, cx } from '@/components/ui/kit';
import { CreatorAvatar } from '@/components/ui/CreatorAvatar';
import { useAuthStore } from '@/stores/authStore';
import { ApiError, InsufficientCreditsError } from '@/lib/api';
import { Influencer, GlobalInfluencerSearchResult, ExistingInfluencerMatch } from '@/lib/types';
import { useToastStore } from '@/stores/toastStore';
import { usePaywallStore } from '@/stores/paywallStore';
import { NICHE_CATEGORIES } from '@/lib/constants';
import { ModernDropdown } from '@/components/ui/ModernDropdown';
import { useGlobalInfluencerCatalog } from '@/hooks/queries/useInfluencers';
import {
  useCheckExistingInfluencer,
  useHighlightedGlobalInfluencer,
} from '@/hooks/queries/useDuplicateInfluencerCheck';
import { useCreateInfluencer } from '@/hooks/mutations/useInfluencerMutations';
import { useWalkthroughStore } from '@/stores/walkthroughStore';
import { DEMO_GLOBAL_CREATOR, DEMO_GLOBAL_CREATOR_ID } from '@/lib/walkthrough/demoData';

const INPUT = 'h-10 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--accent)]';
const LABEL = 'mb-1.5 block text-[13px] font-medium text-[var(--muted)]';

const CREATOR_TIERS = [
  { value: 'ALL', label: 'All tiers' },
  { value: 'NANO', label: 'Nano (<10K)' },
  { value: 'MICRO', label: 'Micro (10K–100K)' },
  { value: 'MACRO', label: 'Macro (100K–1M)' },
  { value: 'MEGA', label: 'Mega (1M+)' },
] as const;

// NICHE_CATEGORIES imported from @/lib/constants

const SORT_OPTIONS = [
  { value: 'senti_desc', label: 'Senti score, high to low' },
  { value: 'senti_asc', label: 'Senti score, low to high' },
  { value: 'name_az', label: 'Name, A to Z' },
  { value: 'followers', label: 'Audience size' },
  { value: 'recently_added', label: 'Recently added' },
];

const PLATFORMS = [
  { key: 'ig', label: 'Instagram', img: '/instagram.png', bg: 'bg-pink-500' },
  { key: 'tiktok', label: 'TikTok', img: '/tiktok.png', bg: 'bg-cyan-400' },
  { key: 'x', label: 'X', img: '/twitter.png', bg: 'bg-white' },
] as const;

function PlatformDot({ img, bg, label, size = 18 }: { img: string; bg: string; label: string; size?: number }) {
  return (
    <span
      className={cx('flex shrink-0 items-center justify-center overflow-hidden rounded-full p-[2.5px]', bg)}
      style={{ width: size, height: size }}
      title={label}
    >
      <Image src={img} alt={label} width={size} height={size} className="h-full w-full object-cover" />
    </span>
  );
}

function getInfluencerTier(inf: GlobalInfluencerSearchResult | Influencer): 'NANO' | 'MICRO' | 'MACRO' | 'MEGA' {
  const followers = inf.total_followers ?? 0;
  if (followers >= 1_000_000) return 'MEGA';
  if (followers >= 100_000) return 'MACRO';
  if (followers >= 10_000) return 'MICRO';
  return 'NANO';
}

const PAGE_SIZE = 12;

function InfluencersRosterInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawReturnTo = searchParams.get('returnTo');
  const returnTo =
    rawReturnTo &&
    rawReturnTo.startsWith('/') &&
    !rawReturnTo.startsWith('//') &&
    !rawReturnTo.includes('\\')
      ? rawReturnTo
      : null;
  const { activeWorkspace, isHydrated } = useAuthStore();
  const isWalkthroughActive = useWalkthroughStore((s) => s.isActive);
  const createInfluencer = useCreateInfluencer();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  // Filters
  const [platformFilters, setPlatformFilters] = useState<{ ig: boolean; tiktok: boolean; x: boolean }>({
    ig: false,
    tiktok: false,
    x: false,
  });
  const [sentiRange, setSentiRange] = useState<[number, number]>([0, 100]);
  const [selectedTier, setSelectedTier] = useState<string>('ALL');
  const [sortOption, setSortOption] = useState('senti_desc');

  // Add / Scrape modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [niche, setNiche] = useState<string>(NICHE_CATEGORIES[0]);
  const [igUrl, setIgUrl] = useState('');
  const [tiktokUrl, setTiktokUrl] = useState('');
  const [xUrl, setXUrl] = useState('');
  const [debouncedHandles, setDebouncedHandles] = useState({ ig: '', tt: '', x: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');
  const lastAutoOpenedSearchRef = useRef<string | null>(null);

  // Roster card highlight state (for ?highlight=<id>)
  const rawHighlight = searchParams.get('highlight');
  const parsedHighlightNum = rawHighlight && /^\d+$/.test(rawHighlight) ? Number(rawHighlight) : null;
  const parsedHighlight =
    parsedHighlightNum !== null && Number.isSafeInteger(parsedHighlightNum) && parsedHighlightNum > 0
      ? parsedHighlightNum
      : null;
  const [manualHighlightId, setManualHighlightId] = useState<number | null>(null);
  const [pinnedHighlightId, setPinnedHighlightId] = useState<number | null>(null);
  const [dismissedHighlightId, setDismissedHighlightId] = useState<number | null>(null);
  const activeHighlightCandidate = manualHighlightId ?? parsedHighlight;
  const highlightedId =
    activeHighlightCandidate && activeHighlightCandidate !== dismissedHighlightId
      ? activeHighlightCandidate
      : null;
  const effectivePinnedId = pinnedHighlightId ?? highlightedId;
  const cardRefs = useRef<Record<number, HTMLAnchorElement | null>>({});
  const scrolledHighlightIdRef = useRef<number | null>(null);

  const autoOpenedFromQueryRef = useRef(false);

  const clearAddQueryParam = () => {
    if (searchParams.get('add') !== '1') return;
    router.replace(returnTo ? `/influencers?returnTo=${encodeURIComponent(returnTo)}` : '/influencers', { scroll: false });
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedHandles({
        ig: igUrl.trim(),
        tt: tiktokUrl.trim(),
        x: xUrl.trim(),
      });
    }, 400);
    return () => clearTimeout(t);
  }, [igUrl, tiktokUrl, xUrl]);

  useEffect(() => {
    if (!autoOpenedFromQueryRef.current && searchParams.get('add') === '1') {
      autoOpenedFromQueryRef.current = true;
      setErrorMsg('');
      setIsModalOpen(true);
    }
  }, [searchParams]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const filterKey = `${activeWorkspace?.id ?? ''}|${debouncedSearch}|${platformFilters.ig}|${platformFilters.tiktok}|${platformFilters.x}|${selectedTier}|${sentiRange[0]}|${sentiRange[1]}|${sortOption}`;
  const prevFilterKeyRef = useRef(filterKey);

  useEffect(() => {
    if (prevFilterKeyRef.current !== filterKey) {
      prevFilterKeyRef.current = filterKey;
      if (page !== 1) {
        setPage(1);
      }
    }
  }, [filterKey, page]);

  const selectedPlatforms = useMemo(() => {
    const list: string[] = [];
    if (platformFilters.ig) list.push('IG');
    if (platformFilters.tiktok) list.push('TT');
    if (platformFilters.x) list.push('X');
    return list.join(',');
  }, [platformFilters.ig, platformFilters.tiktok, platformFilters.x]);

  // Cached paginated global catalog via TanStack Query — instant on revisit
  const {
    data: catalogData,
    isLoading,
    isPlaceholderData,
    error: catalogError,
  } = useGlobalInfluencerCatalog({
    workspaceId: activeWorkspace?.id,
    page,
    page_size: PAGE_SIZE,
    q: debouncedSearch || undefined,
    platforms: selectedPlatforms || undefined,
    tier: selectedTier !== 'ALL' ? selectedTier : undefined,
    min_score: sentiRange[0] > 0 ? sentiRange[0] : undefined,
    max_score: sentiRange[1] < 100 ? sentiRange[1] : undefined,
    sort: sortOption,
  });

  const catalogLocked = catalogError instanceof InsufficientCreditsError;
  const influencers = useMemo(() => {
    const base = catalogLocked ? [] : (catalogData?.results ?? []);
    if (isWalkthroughActive && !base.some((i) => i.id === DEMO_GLOBAL_CREATOR_ID)) {
      return [DEMO_GLOBAL_CREATOR, ...base];
    }
    return base;
  }, [catalogLocked, catalogData?.results, isWalkthroughActive]);
  const totalCount = catalogLocked ? 0 : (catalogData?.count ?? 0);
  const totalPages = catalogLocked ? 1 : (catalogData?.total_pages ?? 1);

  const highlightMissingFromPage =
    Boolean(effectivePinnedId) &&
    !catalogLocked &&
    !influencers.some((inf) => inf.id === effectivePinnedId);

  const { data: pinnedHighlightCreator } = useHighlightedGlobalInfluencer(
    effectivePinnedId,
    activeWorkspace?.id,
    highlightMissingFromPage
  );

  const displayedInfluencers = useMemo(() => {
    if (!pinnedHighlightCreator || !effectivePinnedId) return influencers;
    if (influencers.some((inf) => inf.id === pinnedHighlightCreator.id)) return influencers;
    return [pinnedHighlightCreator, ...influencers];
  }, [influencers, pinnedHighlightCreator, effectivePinnedId]);

  const highlightedCardReady =
    highlightedId !== null && displayedInfluencers.some((inf) => inf.id === highlightedId);

  // Scroll highlighted card into view once per ID and auto-fade highlight ring after 6s
  useEffect(() => {
    if (!highlightedId || isLoading || !highlightedCardReady) return;
    const el = cardRefs.current[highlightedId];
    if (!el) return;
    if (scrolledHighlightIdRef.current !== highlightedId) {
      scrolledHighlightIdRef.current = highlightedId;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const timer = setTimeout(() => {
      setDismissedHighlightId(highlightedId);
      setManualHighlightId((prev) => (prev === highlightedId ? null : prev));
      if (searchParams.get('highlight')) {
        const nextUrl = returnTo ? `/influencers?returnTo=${encodeURIComponent(returnTo)}` : '/influencers';
        router.replace(nextUrl, { scroll: false });
      }
    }, 6000);
    return () => clearTimeout(timer);
  }, [highlightedId, isLoading, highlightedCardReady, returnTo, router, searchParams]);

  // Debounced live pre-check via TanStack Query as the user types handles
  const isDebouncingHandles =
    igUrl.trim() !== debouncedHandles.ig ||
    tiktokUrl.trim() !== debouncedHandles.tt ||
    xUrl.trim() !== debouncedHandles.x;

  const {
    data: existingCheckData,
    isFetching: isCheckingExisting,
  } = useCheckExistingInfluencer({
    workspaceId: activeWorkspace?.id,
    igUrl: debouncedHandles.ig,
    tiktokUrl: debouncedHandles.tt,
    xUrl: debouncedHandles.x,
    enabled: isModalOpen,
  });

  const existingMatch: ExistingInfluencerMatch | null =
    isModalOpen &&
    !isDebouncingHandles &&
    existingCheckData?.exists &&
    existingCheckData.existing_influencer
      ? existingCheckData.existing_influencer
      : null;

  const resetModalForm = () => {
    setNiche(NICHE_CATEGORIES[0]);
    setIgUrl('');
    setTiktokUrl('');
    setXUrl('');
    setDebouncedHandles({ ig: '', tt: '', x: '' });
    setErrorMsg('');
  };

  const closeAddModal = () => {
    resetModalForm();
    setIsModalOpen(false);
    clearAddQueryParam();
  };

  const navigateToExistingCreator = (existing: ExistingInfluencerMatch) => {
    useToastStore.getState().addToast(
      `${existing.display_name} is already in our database. Opening their profile…`,
      'info',
      5000
    );
    resetModalForm();
    setIsModalOpen(false);
    const fallbackPath = existing.is_global
      ? `/influencers/${existing.id}?global=true`
      : `/influencers/${existing.id}`;
    const safeDetailPath =
      existing.detail_path &&
      existing.detail_path.startsWith('/influencers/') &&
      !existing.detail_path.startsWith('//') &&
      !existing.detail_path.includes('\\')
        ? existing.detail_path
        : fallbackPath;
    router.push(safeDetailPath);
  };

  const highlightExistingOnRoster = (existing: ExistingInfluencerMatch) => {
    resetModalForm();
    setIsModalOpen(false);
    if (!existing.is_global) {
      navigateToExistingCreator(existing);
      return;
    }
    const msg = `${existing.display_name} is already in our database — highlighted below.`;
    useToastStore.getState().addToast(msg, 'info', 5000);
    setNoticeMsg(msg);
    resetFilters();
    setPage(1);
    scrolledHighlightIdRef.current = null;
    setDismissedHighlightId(null);
    setPinnedHighlightId(existing.id);
    setManualHighlightId(existing.id);
    const params = new URLSearchParams();
    params.set('highlight', String(existing.id));
    if (returnTo) params.set('returnTo', returnTo);
    router.replace(`/influencers?${params.toString()}`, { scroll: false });
  };

  // Submit new creator scraping request
  const handleAddInfluencer = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!activeWorkspace) {
      setErrorMsg('Active workspace is not loaded or selected. Please select a workspace first.');
      return;
    }

    if (!igUrl.trim() && !tiktokUrl.trim() && !xUrl.trim()) {
      setErrorMsg('Please provide at least one platform handle or profile link (Instagram, TikTok, or X).');
      return;
    }

    // If live pre-check already found this creator in our DB, refer directly without starting a new request
    if (existingMatch) {
      navigateToExistingCreator(existingMatch);
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');
    setNoticeMsg('');

    try {
      const resp = (await createInfluencer.mutateAsync({
        workspace_id: activeWorkspace.id,
        niche: niche,
        ig_url: igUrl.trim(),
        tiktok_url: tiktokUrl.trim(),
        x_url: xUrl.trim(),
      })) as unknown as {
        is_stale?: boolean;
        stale_message?: string;
        status?: string;
        display_name?: string;
        influencer?: { display_name?: string };
      };

      if (resp?.is_stale && resp?.stale_message) {
        useToastStore.getState().addToast(resp.stale_message, 'info', 7000);
        setNoticeMsg(resp.stale_message);
      } else if (resp?.status === 'processing') {
        const procMsg = 'Creator profiling and analysis queued! Real metrics will appear shortly.';
        useToastStore.getState().addToast(procMsg, 'info', 5000);
        setNoticeMsg(procMsg);
      } else {
        const addedName = resp?.influencer?.display_name || resp?.display_name || 'Creator';
        useToastStore.getState().addToast(
          `${addedName} successfully added and analyzed!`,
          'success',
          4000
        );
      }

      resetModalForm();
      setSearch('');
      lastAutoOpenedSearchRef.current = null;
      setIsModalOpen(false);
      clearAddQueryParam();
      setPage(1);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 409 && err.data?.existing_influencer) {
        navigateToExistingCreator(err.data.existing_influencer as ExistingInfluencerMatch);
        return;
      }
      const message = err instanceof Error ? err.message : 'Failed to add creator. Please check your inputs.';
      setErrorMsg(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const scoreOf = (i: GlobalInfluencerSearchResult) => i.senti_score ?? 0;

  const anyPlatform = platformFilters.ig || platformFilters.tiktok || platformFilters.x;
  const hasFilters = Boolean(search || anyPlatform || selectedTier !== 'ALL' || sentiRange[0] > 0);

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setPlatformFilters({ ig: false, tiktok: false, x: false });
    setSelectedTier('ALL');
    setSentiRange([0, 100]);
    setPage(1);
  };

  const trimmedSearch = search.trim();
  const hasSearchMatchInCatalog = influencers.length > 0;

  const openRequestModal = () => {
    setErrorMsg('');
    setIsModalOpen(true);
  };

  return (
    <div className="mx-auto max-w-[1240px] space-y-6 pb-16">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium leading-[34px] tracking-[-0.02em]">Creator roster</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Explore and benchmark verified creators from the intelligence database. Click any card to inspect full telemetry.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {returnTo && (
            <Button variant="secondary" onClick={() => router.push(returnTo)}>
              <ArrowLeft size={16} strokeWidth={2} /> Return to campaign
            </Button>
          )}
          <Button onClick={openRequestModal} data-tour="influencer-profile-btn">
            <Plus size={16} strokeWidth={2} /> Request creator
          </Button>
        </div>
      </header>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Real-time search filter */}
        <div className="relative w-full sm:w-auto sm:min-w-[260px] sm:max-w-sm sm:flex-1">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && trimmedSearch && !isLoading && !catalogLocked && !hasSearchMatchInCatalog) {
                e.preventDefault();
                openRequestModal();
              }
            }}
            placeholder="Search creator by name, handle, or niche…"
            aria-label="Search creators"
            className={cx(INPUT, 'pl-10')}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--text)]"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Platform filter buttons */}
        <div role="group" aria-label="Platforms" className="flex gap-1.5">
          {PLATFORMS.map((p) => {
            const on = platformFilters[p.key];
            return (
              <button
                key={p.key}
                type="button"
                aria-pressed={on}
                onClick={() => setPlatformFilters((prev) => ({ ...prev, [p.key]: !prev[p.key] }))}
                className={cx(
                  'flex h-10 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors',
                  on
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text)]'
                    : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:bg-[var(--surface-hover)]'
                )}
              >
                <PlatformDot img={p.img} bg={p.bg} label={p.label} size={18} /> {p.label}
              </button>
            );
          })}
        </div>

        {/* Audience Tier selector: Nano, Micro, Macro, Mega */}
        <Select
          value={selectedTier}
          onChange={setSelectedTier}
          options={CREATOR_TIERS.map((t) => ({ value: t.value, label: t.label }))}
          label="Tier"
        />

        {/* Minimum Senti score slider */}
        <Dropdown
          menuClassName="w-64 p-4"
          trigger={({ open, toggle }) => (
            <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={toggle} className={buttonClass()}>
              <span className="text-[var(--muted)]">Min score</span> {sentiRange[0]}
            </button>
          )}
        >
          {() => (
            <div>
              <label htmlFor="min-score" className="mb-2 flex justify-between text-[13px] text-[var(--muted)]">
                <span>Senti score at least</span>
                <b className="font-medium text-[var(--text)]">{sentiRange[0]}</b>
              </label>
              <input
                id="min-score"
                type="range"
                min={0}
                max={100}
                value={sentiRange[0]}
                onChange={(e) => setSentiRange([Math.min(Number(e.target.value), sentiRange[1]), sentiRange[1]])}
                className="h-1.5 w-full cursor-pointer accent-[var(--accent)]"
              />
            </div>
          )}
        </Dropdown>

        <div className="ml-auto flex items-center gap-2.5">
          {hasFilters && (
            <button type="button" onClick={resetFilters} className={buttonClass({ variant: 'ghost' })}>
              <X size={14} /> Reset
            </button>
          )}
          <Select value={sortOption} onChange={setSortOption} options={SORT_OPTIONS} label="Sort" align="right" />
        </div>
      </div>

      {noticeMsg && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl bg-[var(--accent-soft)] px-4 py-3 text-sm text-[var(--accent-text)]"
        >
          <span>{noticeMsg}</span>
          <button type="button" onClick={() => setNoticeMsg('')} className="text-xs font-medium hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Creator Cards Grid */}
      {!isHydrated || isLoading ? (
        <div className="flex items-center justify-center gap-2.5 py-24 text-sm text-[var(--muted)]">
          <RefreshCw className="animate-spin text-[var(--accent)]" size={18} /> Loading global creator catalog…
        </div>
      ) : catalogLocked ? (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-12 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
            <Lock size={24} />
          </div>
          <h3 className="text-lg font-medium text-[var(--text)]">Credits required to browse global creators</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--muted)]">
            Verify your email to claim 50 free trial credits or purchase credits to explore all verified creators, Senti scores, and organic benchmarks.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button
              onClick={() =>
                usePaywallStore.getState().openPaywall({
                  requiredCredits: 1,
                  availableCredits: 0,
                  action: 'access the global creator catalog',
                })
              }
            >
              <Zap size={16} /> Unlock Creator Catalog
            </Button>
          </div>
        </div>
      ) : displayedInfluencers.length === 0 ? (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-12 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--surface-hover)] text-[var(--muted)]">
            <Search size={24} />
          </div>
          <h3 className="text-lg font-medium text-[var(--text)]">
            {search ? `No matching creators for "${search}"` : 'No creators found'}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--muted)]">
            {search
              ? 'Adjust your search or filters, or request a new creator to analyze.'
              : 'Try clearing filters or add a new creator to begin tracking.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            {hasFilters && (
              <button type="button" onClick={resetFilters} className={buttonClass({ variant: 'secondary' })}>
                Reset filters
              </button>
            )}
            <Button onClick={openRequestModal}>
              <Plus size={16} /> Request creator
            </Button>
          </div>
        </div>
      ) : (
        <div className={cx('grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 transition-opacity', isPlaceholderData && 'opacity-60')}>
          {displayedInfluencers.map((inf) => {
            const score = scoreOf(inf);
            const isHighlighted = highlightedId === inf.id;

            return (
              <Link
                href={inf.id === DEMO_GLOBAL_CREATOR_ID ? '/influencers/demo' : `/influencers/${inf.id}?global=true`}
                key={inf.id}
                ref={(el) => {
                  cardRefs.current[inf.id] = el;
                }}
                data-highlighted={isHighlighted ? 'true' : undefined}
                className={cx(
                  'group relative flex flex-col justify-between rounded-2xl border bg-[var(--surface)] p-5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md',
                  isHighlighted
                    ? 'border-[var(--accent)] ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg)] shadow-lg'
                    : 'border-[var(--line)] hover:border-[var(--line-strong)]'
                )}
              >
                {isHighlighted && (
                  <span className="absolute -top-2.5 right-3 inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--on-accent)] shadow-sm">
                    <Sparkles size={10} /> Already profiled
                  </span>
                )}
                {/* Top section: Avatar + Info */}
                <div className="flex items-center gap-3.5">
                  <CreatorAvatar
                    name={inf.display_name}
                    avatarUrl={inf.avatar_url}
                    globalId={inf.id}
                    version={inf.last_scraped_at}
                    className="h-13 w-13 shadow-xs text-lg"
                  />

                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-base font-semibold tracking-tight text-[var(--text)] group-hover:text-[var(--accent)] transition-colors">
                      {inf.display_name}
                    </h3>

                    {/* Handles with platform logos */}
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {inf.ig_handle && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--surface-hover)] px-1.5 py-0.5 text-[11px] text-[var(--muted)]">
                          <PlatformDot img="/instagram.png" bg="bg-pink-500" label="Instagram" size={13} />
                          @{inf.ig_handle}
                        </span>
                      )}
                      {inf.tiktok_handle && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--surface-hover)] px-1.5 py-0.5 text-[11px] text-[var(--muted)]">
                          <PlatformDot img="/tiktok.png" bg="bg-cyan-400" label="TikTok" size={13} />
                          @{inf.tiktok_handle}
                        </span>
                      )}
                      {inf.x_handle && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--surface-hover)] px-1.5 py-0.5 text-[11px] text-[var(--muted)]">
                          <PlatformDot img="/twitter.png" bg="bg-white" label="X" size={13} />
                          @{inf.x_handle}
                        </span>
                      )}
                      {!inf.ig_handle && !inf.tiktok_handle && !inf.x_handle && inf.niche && (
                        <span className="text-xs text-[var(--muted)]">{inf.niche}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom section: Clean Senti Score Ring */}
                <div className="mt-4 flex items-center justify-between border-t border-[var(--line)] pt-3.5">
                  <span className="text-xs font-medium text-[var(--muted)]">Senti score</span>
                  <ScoreRing value={score} size={36} />
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Server & Frontend Pagination Controls */}
      {!isLoading && !catalogLocked && influencers.length > 0 && totalCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
          <p className="text-xs text-[var(--muted)]">
            Showing{' '}
            <span className="font-medium text-[var(--text)]">
              {(page - 1) * PAGE_SIZE + 1}–{Math.min((page - 1) * PAGE_SIZE + influencers.length, totalCount)}
            </span>{' '}
            of <span className="font-medium text-[var(--text)]">{totalCount}</span> creators
          </p>

          {totalPages > 1 && (
            <nav aria-label="Pagination" className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft size={14} /> Previous
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((pNum) => pNum === 1 || pNum === totalPages || Math.abs(pNum - page) <= 1)
                .map((pNum, idx, arr) => {
                  const prev = arr[idx - 1];
                  return (
                    <React.Fragment key={pNum}>
                      {prev && pNum - prev > 1 && (
                        <span className="px-1 text-xs text-[var(--muted)]">…</span>
                      )}
                      <button
                        type="button"
                        aria-label={`Page ${pNum}`}
                        aria-current={pNum === page ? 'page' : undefined}
                        onClick={() => {
                          setPage(pNum);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className={cx(
                          'inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg border px-2 text-xs font-medium transition-colors cursor-pointer',
                          pNum === page
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                            : 'border-[var(--line)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-hover)]'
                        )}
                      >
                        {pNum}
                      </button>
                    </React.Fragment>
                  );
                })}

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => {
                  setPage((p) => Math.min(totalPages, p + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                Next <ChevronRight size={14} />
              </button>
            </nav>
          )}
        </div>
      )}

      {/* Add / Scrape Creator Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={closeAddModal}
        title="Request & profile creator"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAddInfluencer} className="space-y-4">
          <p className="text-xs text-[var(--muted)] leading-relaxed">
            Provide the creator&apos;s niche and social media handles. Our system will automatically fetch their official name, public profile, posts, and audience comments to calculate their Senti score.
          </p>

          {errorMsg && (
            <div role="alert" className="rounded-xl bg-[var(--neg-soft)] px-4 py-3 text-xs text-[var(--neg)] font-medium">
              {errorMsg}
            </div>
          )}

          <div>
            <label htmlFor="c-niche" className={LABEL}>
              Content niche *
            </label>
            <ModernDropdown
              id="c-niche"
              value={niche}
              onChange={setNiche}
              options={NICHE_CATEGORIES}
              variant="user"
            />
          </div>

          <div className="space-y-3 border-t border-[var(--line)] pt-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[var(--muted)]">
                Enter at least one profile link or @handle:
              </p>
              {isCheckingExisting && (
                <span role="status" aria-live="polite" className="inline-flex items-center gap-1 text-[11px] text-[var(--muted)]">
                  <RefreshCw size={11} className="animate-spin" /> Checking database…
                </span>
              )}
            </div>

            <div aria-live="polite">
            {existingMatch && (
              <div
                role="status"
                className="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-3.5 space-y-3"
              >
                <div className="flex items-center gap-3">
                  <CreatorAvatar
                    name={existingMatch.display_name}
                    avatarUrl={existingMatch.avatar_url || undefined}
                    globalId={existingMatch.global_influencer_id || undefined}
                    influencerId={existingMatch.workspace_influencer_id || undefined}
                    className="h-10 w-10 text-sm shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[var(--text)] break-words">
                      {existingMatch.display_name} is already in our database
                    </p>
                    <p className="text-[11px] text-[var(--muted)] break-words">
                      {existingMatch.matched_handles.length > 0
                        ? `Matched ${existingMatch.matched_handles.join(', ')} · No credits needed`
                        : 'Already profiled · No credits needed'}
                    </p>
                  </div>
                  <ScoreRing value={existingMatch.senti_score ?? 0} size={32} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="small"
                    onClick={() => navigateToExistingCreator(existingMatch)}
                  >
                    <ExternalLink size={13} /> View creator profile
                  </Button>
                  {existingMatch.is_global && (
                    <Button
                      type="button"
                      size="small"
                      variant="secondary"
                      onClick={() => highlightExistingOnRoster(existingMatch)}
                    >
                      <LocateFixed size={13} /> Highlight on roster
                    </Button>
                  )}
                </div>
              </div>
            )}
            </div>

            <div>
              <label htmlFor="c-ig" className={cx(LABEL, 'flex items-center gap-2')}>
                <PlatformDot img="/instagram.png" bg="bg-pink-500" label="Instagram" size={16} /> Instagram handle or URL
              </label>
              <input
                id="c-ig"
                type="text"
                autoFocus
                value={igUrl}
                onChange={(e) => setIgUrl(e.target.value)}
                placeholder="@handle or instagram.com/handle"
                className={INPUT}
              />
            </div>

            <div>
              <label htmlFor="c-tiktok" className={cx(LABEL, 'flex items-center gap-2')}>
                <PlatformDot img="/tiktok.png" bg="bg-cyan-400" label="TikTok" size={16} /> TikTok handle or URL
              </label>
              <input
                id="c-tiktok"
                type="text"
                value={tiktokUrl}
                onChange={(e) => setTiktokUrl(e.target.value)}
                placeholder="@handle or tiktok.com/@handle"
                className={INPUT}
              />
            </div>

            <div>
              <label htmlFor="c-x" className={cx(LABEL, 'flex items-center gap-2')}>
                <PlatformDot img="/twitter.png" bg="bg-white" label="X (Twitter)" size={16} /> X (Twitter) handle or URL
              </label>
              <input
                id="c-x"
                type="text"
                value={xUrl}
                onChange={(e) => setXUrl(e.target.value)}
                placeholder="@handle or x.com/handle"
                className={INPUT}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[var(--line)] pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={closeAddModal}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              {existingMatch ? 'Open existing profile' : 'Profile and analyze creator'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function InfluencersRoster() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-[1240px] py-12 text-sm text-[var(--muted)]">Loading creator roster…</div>}>
      <InfluencersRosterInner />
    </Suspense>
  );
}
