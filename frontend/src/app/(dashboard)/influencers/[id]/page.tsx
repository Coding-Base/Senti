"use client";

import React, { Suspense, useState, useEffect, useMemo, useRef } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import {
  Activity, AlertTriangle, BadgeCheck, BarChart3, CheckCircle2, ChevronLeft, Eye, Heart, Layers, Lightbulb, LineChart, Lock, MessageCircle, MessageSquare, Music, Pencil, RefreshCw, ShieldAlert, Sparkles, Tag, Trash2, TrendingUp, Trophy, Users, Zap,
} from "lucide-react";
import {
  AreaChart, Area, RadarChart, Radar, PolarGrid, PolarAngleAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid, XAxis, YAxis,
} from "recharts";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { CreatorAvatar } from "@/components/ui/CreatorAvatar";
import {
  AUTH_BAR, AUTH_LABEL, AUTH_TEXT, EmptyState, PLATFORM_META, Panel, PanelHeader, PlatformDot, Pill, authTone, buttonClass, cx, scoreTier,
} from "@/components/ui/kit";
import { api, BASE_URL, InsufficientCreditsError } from "@/lib/api";
import { Influencer } from "@/lib/types";
import { useToastStore } from "@/stores/toastStore";
import { useAuthStore } from "@/stores/authStore";
import { usePaywallStore } from "@/stores/paywallStore";
import { useIsEnterprisePlan } from "@/hooks/queries/useBilling";
import {
  useInfluencer,
  useInfluencerBenchmarks,
  useInfluencerHistory,
  useWorkspaceAuthSetting,
} from "@/hooks/queries/useInfluencers";
import { queryKeys } from "@/lib/queryKeys";
import { DEMO_INFLUENCER, DEMO_INFLUENCER_HISTORY } from "@/lib/walkthrough/demoData";

const INPUT = "h-10 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--accent)]";
const LABEL = "mb-1.5 block text-[13px] text-[var(--muted)]";

// Fallback historical trend if backend history is empty
const defaultSentiHistory: { month: string; score: number }[] = [];

const chartTooltipStyle = {
  contentStyle: { backgroundColor: "var(--surface)", border: "1px solid var(--line)", borderRadius: "12px", fontSize: "12px", color: "var(--text)", boxShadow: "var(--shadow-lg)" },
  itemStyle: { color: "var(--text)" },
  labelStyle: { color: "var(--muted)", fontWeight: 500 },
};

const TIER_GUIDE: Record<string, string> = {
  Elite: "Top performer. Prioritise for all major campaign activations.",
  Strong: "Reliable choice. Excellent resonance for most brand campaign goals.",
  Average: "Acceptable performer. Monitor sentiment and RE closely.",
  "Below average": "High risk of low resonance or pod activity. Avoid high fee allocations.",
};

type Section = "trend" | "profile" | "authenticity" | "posts";
const SECTIONS: { value: Section; label: string }[] = [
  { value: "trend", label: "Score trend" },
  { value: "profile", label: "Platform profile" },
  { value: "authenticity", label: "Authenticity" },
  { value: "posts", label: "Organic posts" },
];

/* ---------- Small local components ---------- */
const CARD_SURFACE =
  "rounded-2xl border border-[#dce6fb]/90 bg-white/95 shadow-[0_6px_28px_-8px_rgba(37,99,235,0.09)] backdrop-blur-sm transition-all duration-200 dark:border-[var(--line)] dark:bg-[var(--surface)]/95 dark:shadow-[0_6px_24px_-8px_rgba(0,0,0,0.45)]";

function Stat({ label, value, tone, icon: Icon }: { label: string; value: React.ReactNode; tone?: string; icon?: React.ComponentType<{ size?: number; className?: string }> }) {
  return (
    <div className="rounded-xl border border-[#e7eefb] bg-[#f7faff]/90 px-3.5 py-2.5 transition-colors dark:border-[var(--line)]/60 dark:bg-[var(--surface-hover)]">
      <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--muted)]">
        {Icon && <Icon size={13} className="shrink-0 text-[#5b76b8] dark:text-[var(--muted)]" />}
        <span className="truncate">{label}</span>
      </div>
      <div className={cx("mt-1 text-lg font-semibold tracking-tight tabular-nums text-[var(--text)]", tone)}>{value}</div>
    </div>
  );
}

function Bar({ value, className }: { value: number; className?: string }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[#e6eefc] dark:bg-[var(--line)]">
      <div
        className={cx(
          "h-full rounded-full bg-gradient-to-r from-[#3b82f6] via-[#6366f1] to-[#8b5cf6] transition-all duration-500 ease-out motion-reduce:transition-none",
          className
        )}
        style={{ width: `${Math.min(Math.max(value, 0), 100)}%` }}
      />
    </div>
  );
}

function SentiScoreGauge({ score }: { score: number }) {
  const clamped = Math.min(Math.max(Number(score) || 0, 0), 100);
  const r = 56;
  const cxPos = 72;
  const cyPos = 68;
  const arcLen = Math.PI * r;
  const filledLen = (arcLen * clamped) / 100;

  return (
    <div className="relative flex flex-col items-center justify-center" aria-hidden="true">
      <svg width="144" height="84" viewBox="0 0 144 84" className="overflow-visible">
        <defs>
          <linearGradient id="sentiGaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="55%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
        </defs>
        <path
          d={`M ${cxPos - r} ${cyPos} A ${r} ${r} 0 0 1 ${cxPos + r} ${cyPos}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="11"
          strokeLinecap="round"
          className="text-[#e6eefc] dark:text-[var(--line)]"
        />
        <path
          d={`M ${cxPos - r} ${cyPos} A ${r} ${r} 0 0 1 ${cxPos + r} ${cyPos}`}
          fill="none"
          stroke="url(#sentiGaugeGrad)"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={`${filledLen} ${arcLen}`}
          className="transition-all duration-700 ease-out motion-reduce:transition-none"
        />
      </svg>
      <div className="absolute bottom-2 flex h-8 w-8 items-center justify-center rounded-full bg-amber-50 text-amber-500 shadow-xs ring-1 ring-amber-200/70 dark:bg-amber-950/50 dark:text-amber-400 dark:ring-amber-800/50">
        <Sparkles size={15} />
      </div>
    </div>
  );
}

function PlatformBrandBadge({ platform }: { platform: "IG" | "TT" | "X" }) {
  if (platform === "IG") {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white shadow-sm">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
        </svg>
      </span>
    );
  }
  if (platform === "TT") {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0f172a] text-white shadow-sm ring-1 ring-cyan-400/30">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d="M16.6 5.82s.51.5 0 0A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z" />
        </svg>
      </span>
    );
  }
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0f172a] text-white shadow-sm dark:bg-zinc-900 dark:ring-1 dark:ring-white/15">
      <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="currentColor">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    </span>
  );
}

function computeIsSyncing(inf?: Influencer | null): boolean {
  return Boolean(
    (inf &&
      inf.last_fetch_attempt_at &&
      (!inf.consecutive_fetch_failures || inf.consecutive_fetch_failures === 0) &&
      (!inf.last_successful_fetch_at ||
        new Date(inf.last_fetch_attempt_at) > new Date(inf.last_successful_fetch_at))) ||
    inf?.refresh_queued ||
    (inf as any)?.scrape_in_progress
  );
}

function InfluencerDetailContent() {
  const { id } = useParams();
  const influencerId = Array.isArray(id) ? id[0] : id;
  const isDemo = influencerId === "demo";
  const searchParams = useSearchParams();
  const isGlobal = searchParams.get("global") === "true";
  const apiBase = isGlobal ? `/influencers/global/${influencerId}` : `/influencers/${influencerId}`;
  const { activeWorkspace, isHydrated } = useAuthStore();
  const { addToast } = useToastStore();
  const queryClient = useQueryClient();
  const wsId = activeWorkspace?.id ?? null;

  const detailKey = useMemo(
    () => queryKeys.influencers.detailScoped(influencerId || "", isGlobal, wsId),
    [influencerId, isGlobal, wsId]
  );
  const benchmarksKey = useMemo(
    () => queryKeys.influencers.benchmarksScoped(influencerId || "", isGlobal, wsId),
    [influencerId, isGlobal, wsId]
  );
  const historyKey = useMemo(
    () => queryKeys.influencers.historyScoped(influencerId || "", isGlobal, wsId),
    [influencerId, isGlobal, wsId]
  );

  // Cached influencer profile query — instant render on revisit, polls while syncing
  const {
    data: fetchedInfluencer = null,
    isLoading: isFetchingInfluencer,
    error: influencerError,
  } = useInfluencer(influencerId, {
    isGlobal,
    workspaceId: wsId,
    enabled: Boolean(influencerId) && !isDemo,
    suppressGlobalError: true,
    refetchInterval: (query) => (computeIsSyncing(query.state.data) ? 3500 : false),
  });
  const influencer = isDemo ? DEMO_INFLUENCER : fetchedInfluencer;
  const isLoading = isDemo ? false : isFetchingInfluencer;

  const isCreditLocked = influencerError instanceof InsufficientCreditsError;
  const errorMsg = influencerError
    ? influencerError instanceof Error
      ? influencerError.message
      : "Failed to load influencer details"
    : "";

  const isSyncing = computeIsSyncing(influencer);

  // Cached organic post benchmarks query
  const {
    data: benchmarksData,
    isLoading: isLoadingBenchmarks,
    isFetched: benchmarksLoaded,
  } = useInfluencerBenchmarks(influencerId, {
    isGlobal,
    workspaceId: wsId,
    enabled: Boolean(influencerId) && !isDemo && !isCreditLocked,
    refetchInterval: isSyncing ? 3500 : false,
  });
  const benchmarks = useMemo(() => benchmarksData ?? [], [benchmarksData]);

  // Cached historical Senti score trend query
  const { data: historyData } = useInfluencerHistory(influencerId, {
    isGlobal,
    workspaceId: wsId,
    enabled: Boolean(influencerId) && !isDemo && !isCreditLocked,
  });
  const sentiHistory = useMemo(() => {
    if (isDemo) return DEMO_INFLUENCER_HISTORY;
    if (!historyData || historyData.length === 0) return defaultSentiHistory;
    return historyData.map((h, idx) => ({
      month: new Date(h.calculated_at).toLocaleDateString([], { month: "short" }) || `M${idx + 1}`,
      score: h.score,
    }));
  }, [isDemo, historyData]);

  // Cached workspace authenticity visibility settings
  const targetWsId = influencer?.workspace || activeWorkspace?.id || null;
  const { data: wsSettings } = useWorkspaceAuthSetting(isDemo ? null : targetWsId);

  // Handle editing state
  const [isEditingHandles, setIsEditingHandles] = useState(false);
  const [igHandle, setIgHandle] = useState("");
  const [tiktokHandle, setTiktokHandle] = useState("");
  const [xHandle, setXHandle] = useState("");
  const [isSavingHandles, setIsSavingHandles] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Tab switcher for feeds
  const [activeTab, setActiveTab] = useState<"X" | "IG" | "TT">("X");
  const initializedTabForRef = useRef<string | null>(null);
  const staleToastShownForRef = useRef<string | null>(null);
  const wasSyncingRef = useRef(false);

  // Organic post delete confirmation state
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<number | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<number | null>(null);

  // Authenticity Audit state (optimistic override synced with cached wsSettings)
  const [showAuthenticity, setShowAuthenticity] = useState(false);
  const [workspaceShowAuth, setWorkspaceShowAuth] = useState(false);
  const hasEnterpriseAuth =
    typeof wsSettings?.has_enterprise_authenticity === "boolean"
      ? wsSettings.has_enterprise_authenticity
      : null;

  useEffect(() => {
    if (typeof wsSettings?.show_authenticity_scores === "boolean") {
      setWorkspaceShowAuth(wsSettings.show_authenticity_scores);
      setShowAuthenticity(wsSettings.show_authenticity_scores);
    }
  }, [wsSettings?.show_authenticity_scores]);

  // Sync handle inputs & default platform tab from cached/fetched influencer
  useEffect(() => {
    if (!influencer) return;
    if (!isEditingHandles) {
      setIgHandle(influencer.ig_handle || "");
      setTiktokHandle(influencer.tiktok_handle || "");
      setXHandle(influencer.x_handle || "");
    }
    const tabKey = `${influencerId}|${isGlobal}`;
    if (initializedTabForRef.current !== tabKey) {
      initializedTabForRef.current = tabKey;
      if (influencer.x_handle) setActiveTab("X");
      else if (influencer.ig_handle) setActiveTab("IG");
      else if (influencer.tiktok_handle) setActiveTab("TT");
    }
    const staleKey = `${influencerId}|${influencer.last_fetch_attempt_at || ""}`;
    if ((influencer as any).is_stale && influencer.refresh_queued && staleToastShownForRef.current !== staleKey) {
      staleToastShownForRef.current = staleKey;
      addToast(
        (influencer as any).stale_message ||
          `Metrics for ${influencer.display_name} are ${(influencer as any).age_display}. Automatically fetching the latest metrics in the background...`,
        "info",
        7000
      );
    }
  }, [influencer, influencerId, isGlobal, isEditingHandles, addToast]);

  // Detect sync completion / failure transitions during background polling
  useEffect(() => {
    if (isSyncing) {
      wasSyncingRef.current = true;
      return;
    }
    if (!wasSyncingRef.current || !influencer) return;
    wasSyncingRef.current = false;

    if (influencer.consecutive_fetch_failures && influencer.consecutive_fetch_failures > 0) {
      const friendlyErr = influencer.last_fetch_error
        ? `Profile sync issue: ${influencer.last_fetch_error}`
        : "Unable to retrieve social metrics for one or more platforms. Please verify handles.";
      addToast(friendlyErr, "warning", 8000);
    } else if (
      influencer.last_successful_fetch_at &&
      influencer.last_fetch_attempt_at &&
      new Date(influencer.last_successful_fetch_at) >= new Date(influencer.last_fetch_attempt_at)
    ) {
      queryClient.invalidateQueries({ queryKey: historyKey });
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.globalCatalogAll });
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.lists() });
      addToast("Senti Score, metrics, and audience comments updated successfully!", "success");
    }
  }, [isSyncing, influencer, addToast, queryClient, historyKey]);

  const isWalletEnterprise = useIsEnterprisePlan(activeWorkspace?.id);
  const isEnterprisePlan =
    hasEnterpriseAuth !== null
      ? hasEnterpriseAuth
      : isWalletEnterprise && !(influencer as any)?.authenticity_locked;

  const handleToggleVisibility = async () => {
    if (!targetWsId) return;
    const newState = !showAuthenticity;
    setShowAuthenticity(newState);
    try {
      await api.post(`/influencers/workspace-settings/`, {
        workspace_id: targetWsId,
        show_authenticity_scores: newState,
      });
      setWorkspaceShowAuth(newState);
      queryClient.setQueryData(queryKeys.influencers.workspaceSettings(targetWsId), (prev: any) => ({
        ...(prev || {}),
        show_authenticity_scores: newState,
      }));
    } catch (err) {
      console.error(err);
      setShowAuthenticity(!newState);
    }
  };

  const handleRefresh = async () => {
    if (!influencer) return;
    if (isDemo) {
      addToast('Demo creator profile is already up to date.', 'info');
      return;
    }
    try {
      setIsRefreshing(true);
      const wsParams = activeWorkspace?.id ? { workspace_id: activeWorkspace.id } : undefined;
      await api.post(`${apiBase}/refresh/`, wsParams || {});
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: detailKey }),
        queryClient.invalidateQueries({ queryKey: benchmarksKey }),
        queryClient.invalidateQueries({ queryKey: historyKey }),
        queryClient.invalidateQueries({ queryKey: queryKeys.influencers.globalCatalogAll }),
        queryClient.invalidateQueries({ queryKey: queryKeys.influencers.lists() }),
      ]);
    } catch (err: any) {
      addToast(err.message || "Failed to trigger profile resync and Senti Score calculation", "error");
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleHideOrganicPost = async (postId: number) => {
    if (isDemo) {
      addToast('Demo mode: organic posts are read-only.', 'info');
      return;
    }
    try {
      setDeletingPostId(postId);
      const wsParams = activeWorkspace?.id ? { workspace_id: activeWorkspace.id } : undefined;
      await api.delete(`${apiBase}/benchmarks/${postId}/`, { params: wsParams });
      queryClient.setQueryData<any[]>(benchmarksKey, (prev) =>
        Array.isArray(prev) ? prev.filter((item) => item.id !== postId) : prev
      );
      setConfirmDeletePostId(null);
      useToastStore.getState().addToast("Post removed from your view. Other users are unaffected.", "success", 3500);
    } catch (err: any) {
      useToastStore.getState().addToast(err?.message || "Failed to remove post.", "error", 4000);
    } finally {
      setDeletingPostId(null);
    }
  };

  const filteredBenchmarks = benchmarks.filter((b) => b.platform === activeTab);

  const formatNumber = (num: number) => {
    if (!num) return "0";
    if (num >= 1000000) return `${(num / 1000000).toFixed(1).replace(/\.0$/, "")}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1).replace(/\.0$/, "")}K`;
    return num.toLocaleString();
  };

  const platformCards = (() => {
    if (!influencer) return [];
    const list = [];
    const metrics = influencer.platform_metrics || [];
    const calcVisibleAvg = (plat: string, pm: any, fallbackMultiplier: number) => {
      const platPosts = benchmarks.filter((b) => b.platform === plat);
      if (platPosts.length > 0) {
        const len = platPosts.length;
        const avgV = Math.round(platPosts.reduce((s, b) => s + Number(b.views || 0), 0) / len);
        const avgL = Math.round(platPosts.reduce((s, b) => s + Number(b.likes || 0), 0) / len);
        const avgC = Math.round(platPosts.reduce((s, b) => s + Number(b.comments_count || 0), 0) / len);
        return {
          views: formatNumber(avgV),
          likes: formatNumber(avgL),
          comments: formatNumber(avgC),
        };
      }
      if (benchmarksLoaded) {
        return { views: "0", likes: "0", comments: "0" };
      }
      return {
        views: pm ? formatNumber(pm.avg_views || Math.round((pm.followers || 0) * fallbackMultiplier)) : "0",
        likes: pm ? formatNumber(pm.avg_likes || 0) : "0",
        comments: pm ? formatNumber(pm.avg_comments || 0) : "0",
      };
    };

    if (influencer.ig_handle) {
      const pm = metrics.find((m) => m.platform === "IG" || m.platform === "INSTAGRAM");
      const avgs = calcVisibleAvg("IG", pm, 0.2);
      list.push({
        platform: "IG",
        name: "Instagram",
        handle: influencer.ig_handle,
        followers: pm ? formatNumber(pm.followers) : "Pending",
        eng: pm ? `${(pm.engagement_rate || 0).toFixed(1)}%` : "Pending",
        aar: pm?.aar !== undefined && pm?.aar !== null ? `${pm.aar.toFixed(1)}%` : "N/A",
        cr: pm?.cr !== undefined && pm?.cr !== null ? `${pm.cr.toFixed(2)}%` : "N/A",
        re: pm?.resonance_efficiency !== undefined && pm?.resonance_efficiency !== null ? `${pm.resonance_efficiency.toFixed(1)}` : "N/A",
        views: avgs.views,
        likes: avgs.likes,
        comments: avgs.comments,
        color: "pink",
      });
    }

    if (influencer.tiktok_handle) {
      const pm = metrics.find((m) => m.platform === "TT" || m.platform === "TIKTOK");
      const avgs = calcVisibleAvg("TT", pm, 0.45);
      list.push({
        platform: "TT",
        name: "TikTok",
        handle: influencer.tiktok_handle,
        followers: pm ? formatNumber(pm.followers) : "Pending",
        eng: pm ? `${(pm.engagement_rate || 0).toFixed(1)}%` : "Pending",
        aar: pm?.aar !== undefined && pm?.aar !== null ? `${pm.aar.toFixed(1)}%` : "N/A",
        cr: pm?.cr !== undefined && pm?.cr !== null ? `${pm.cr.toFixed(2)}%` : "N/A",
        re: pm?.resonance_efficiency !== undefined && pm?.resonance_efficiency !== null ? `${pm.resonance_efficiency.toFixed(1)}` : "N/A",
        views: avgs.views,
        likes: avgs.likes,
        comments: avgs.comments,
        color: "cyan",
      });
    }

    if (influencer.x_handle) {
      const pm = metrics.find((m) => m.platform === "X" || m.platform === "TWITTER");
      const avgs = calcVisibleAvg("X", pm, 0.18);
      list.push({
        platform: "X",
        name: "X (Twitter)",
        handle: influencer.x_handle,
        followers: pm ? formatNumber(pm.followers) : "Pending",
        eng: pm ? `${(pm.engagement_rate || 0).toFixed(1)}%` : "Pending",
        aar: pm?.aar !== undefined && pm?.aar !== null ? `${pm.aar.toFixed(1)}%` : "N/A",
        cr: pm?.cr !== undefined && pm?.cr !== null ? `${pm.cr.toFixed(2)}%` : "N/A",
        re: pm?.resonance_efficiency !== undefined && pm?.resonance_efficiency !== null ? `${pm.resonance_efficiency.toFixed(1)}` : "N/A",
        views: avgs.views,
        likes: avgs.likes,
        comments: avgs.comments,
        color: "blue",
      });
    }

    return list;
  })();

  const radarData = (() => {
    if (!influencer) return [];
    const metrics = influencer.platform_metrics || [];
    const getPm = (platform: string) => metrics.find((m) => m.platform === platform) || {} as any;
    const igPm = getPm("IG");
    const ttPm = getPm("TT");
    const xPm = getPm("X");

    const normFollowers = (followers?: number) => {
      if (!followers) return 0;
      const val = (followers / 1000000) * 100;
      return Math.min(100, Math.max(0, val));
    };

    const c1Score = influencer.senti_components?.c1_net_sentiment?.score || 0;
    const authScore = influencer.fake_follower_score || 0;

    const rows = [
      { metric: "Audience Pool", IG: normFollowers(igPm.followers), TT: normFollowers(ttPm.followers), X: normFollowers(xPm.followers) },
      { metric: "AAR (Attention)", IG: igPm.aar || 0, TT: ttPm.aar || 0, X: xPm.aar || 0 },
      { metric: "CR (Comments)", IG: igPm.cr || 0, TT: ttPm.cr || 0, X: xPm.cr || 0 },
      { metric: "Net Sentiment", IG: c1Score, TT: c1Score, X: c1Score },
    ];
    if (isEnterprisePlan) {
      rows.push({ metric: "Authenticity", IG: authScore, TT: authScore, X: authScore });
    }
    return rows;
  })();

  const handleSaveHandles = async () => {
    if (isDemo) {
      setIsEditingHandles(false);
      addToast('Demo mode: creator handles are read-only.', 'info');
      return;
    }
    const cleanHandleInput = (input: string) => {
      let val = input.trim();
      if (!val) return '';
      // Strip query parameters (?...) and hash fragments (#...)
      if (val.includes('?')) val = val.split('?')[0];
      if (val.includes('#')) val = val.split('#')[0];
      val = val.replace(/\/+$/, '');
      if (val.includes('/')) {
        const parts = val.split('/').filter(Boolean);
        const last = parts[parts.length - 1];
        if (last && !last.includes('.com')) val = last;
      }
      val = val.replace(/^@+/, '');
      return val.trim();
    };

    const cleanedIg = cleanHandleInput(igHandle);
    const cleanedTt = cleanHandleInput(tiktokHandle);
    const cleanedX = cleanHandleInput(xHandle);

    try {
      setIsSavingHandles(true);
      const updated = await api.patch<Influencer>(`${apiBase}/`, {
        workspace_id: activeWorkspace?.id,
        ig_handle: cleanedIg ? `@${cleanedIg}` : null,
        tiktok_handle: cleanedTt ? `@${cleanedTt}` : null,
        x_handle: cleanedX ? `@${cleanedX}` : null,
      });
      queryClient.setQueryData(detailKey, updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.globalCatalogAll });
      queryClient.invalidateQueries({ queryKey: queryKeys.influencers.lists() });
      setIgHandle(updated.ig_handle || "");
      setTiktokHandle(updated.tiktok_handle || "");
      setXHandle(updated.x_handle || "");
      setIsEditingHandles(false);
      addToast("Social handles updated & cleaned! Refreshing influencer data...", 'success');
    } catch (err: any) {
      addToast(err.message || "Failed to update social profiles", 'error');
    } finally {
      setIsSavingHandles(false);
    }
  };

  const [section, setSection] = useState<Section>("trend");

  if (!isHydrated || isLoading) {
    return (
      <div className="flex items-center justify-center gap-2.5 py-24 text-sm text-[var(--muted)]">
        <RefreshCw className="animate-spin text-[var(--accent)]" size={18} /> Loading creator profile and Senti score…
      </div>
    );
  }

  if (errorMsg || !influencer) {
    return (
      <div className="mx-auto max-w-md py-24">
        <EmptyState
          title={isCreditLocked ? "Credits required to inspect creator" : "Could not open this creator"}
          text={errorMsg || "Creator profile not found."}
          action={
            isCreditLocked ? (
              <Button
                onClick={() =>
                  usePaywallStore.getState().openPaywall({
                    requiredCredits: 1,
                    availableCredits: 0,
                    action: "inspect creator intelligence profile",
                  })
                }
              >
                <Zap size={14} /> Unlock Creator Profile
              </Button>
            ) : (
              <Link href="/influencers" className="text-sm font-medium text-[var(--accent-text)] hover:underline">Back to roster</Link>
            )
          }
        />
      </div>
    );
  }

  const score = influencer.senti_score ?? influencer.centi_score ?? 0;
  const authScore = influencer.fake_follower_score || 0;
  const aTone = authTone(authScore);
  const tier = scoreTier(score);
  const tierDesc = TIER_GUIDE[tier.label];

  // Use actual component scores computed by the backend if present
  const comps = influencer.senti_components || {};
  const components = [
    { key: "C1", name: "Net sentiment", weight: 30, score: comps.c1_net_sentiment?.score ?? 0, icon: Heart },
    { key: "C2", name: "Resonance efficiency", weight: 30, score: comps.c2_resonance_efficiency?.score ?? 0, icon: Activity },
    { key: "C3", name: "Comment quality", weight: 20, score: comps.c3_comment_quality?.score ?? 0, icon: MessageCircle },
    { key: "C4", name: "Posting consistency", weight: 20, score: comps.c4_posting_consistency?.score ?? 0, icon: TrendingUp },
  ];

  const trendSubtitle = (() => {
    if (sentiHistory.length < 2) return "—";
    const first = sentiHistory[0].score;
    const last = sentiHistory[sentiHistory.length - 1].score;
    if (first === 0) return "—";
    const diff = last - first;
    const pct = ((diff / first) * 100).toFixed(1);
    return `${diff > 0 ? "+" : ""}${pct}% over last ${sentiHistory.length} periods`;
  })();

  const tabLabel = (t: "X" | "IG" | "TT") => PLATFORM_META[t].name;

  // Resolve the best link for a post (falls back to the profile)
  const postLink = (b: any) => {
    let url = (b.post_url || "").trim();
    if (url && !url.startsWith("http://") && !url.startsWith("https://")) url = `https://${url}`;
    if (url) return url;
    const clean = (h: string) => h.replace(/^@/, "").trim();
    if (activeTab === "IG" && influencer.ig_handle) { const h = clean(influencer.ig_handle); return h.startsWith("http") ? h : `https://instagram.com/${h}`; }
    if (activeTab === "TT" && influencer.tiktok_handle) { const h = clean(influencer.tiktok_handle); return h.startsWith("http") ? h : `https://www.tiktok.com/@${h}`; }
    if (activeTab === "X" && influencer.x_handle) { const h = clean(influencer.x_handle); return h.startsWith("http") ? h : `https://x.com/${h}`; }
    return "";
  };

  const NicheIcon = influencer.niche?.toLowerCase().includes("music") ? Music : Tag;

  return (
    <div className="relative -mx-4 -my-6 min-h-[calc(100vh-4rem)] overflow-x-clip bg-[#f4f7ff] px-4 py-6 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 dark:bg-[#0d111c]">
      {/* Scoped subtle blue & indigo ambient radial gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_55%_at_12%_-8%,rgba(59,130,246,0.16),transparent_60%),radial-gradient(ellipse_65%_50%_at_92%_6%,rgba(99,102,241,0.13),transparent_58%),radial-gradient(ellipse_75%_45%_at_50%_95%,rgba(147,197,253,0.14),transparent_65%)] dark:bg-[radial-gradient(ellipse_80%_55%_at_12%_-8%,rgba(59,130,246,0.12),transparent_60%),radial-gradient(ellipse_65%_50%_at_92%_6%,rgba(99,102,241,0.10),transparent_58%)]"
      />

      <div className="relative mx-auto max-w-[1240px] space-y-6 pb-16">
        <Link
          href="/influencers"
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 -ml-2 text-sm font-medium text-[#4b5e87] transition-colors hover:bg-white/70 hover:text-[var(--text)] dark:text-[var(--muted)] dark:hover:bg-white/5"
        >
          <ChevronLeft size={16} /> Creator roster
        </Link>

        {/* Profile header */}
        <section className={cx(CARD_SURFACE, "p-5 sm:p-6")}>
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
              <div className="relative h-32 w-32 shrink-0 sm:h-44 sm:w-44 lg:h-48 lg:w-48">
                <CreatorAvatar
                  name={influencer.display_name}
                  avatarUrl={influencer.avatar_url}
                  globalId={isGlobal ? influencer.id : ((influencer as { global_influencer_id?: number }).global_influencer_id ?? influencer.global_influencer)}
                  influencerId={isGlobal ? null : influencer.id}
                  version={(influencer as { last_scraped_at?: string }).last_scraped_at || influencer.updated_at}
                  shape="squircle"
                  className="h-full w-full border-[#dce6fb] text-4xl shadow-[0_18px_40px_-12px_rgba(59,130,246,0.38)] ring-4 ring-white dark:border-[var(--line)] dark:ring-[var(--surface)]"
                />
                {isSyncing && (
                  <span
                    title="Syncing profile data"
                    className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-sm ring-2 ring-white dark:bg-[var(--surface)] dark:ring-[var(--surface)]"
                  >
                    <span className="h-3 w-3 animate-pulse rounded-full bg-[#4f46e5]" />
                  </span>
                )}
              </div>

              <div className="min-w-0 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="truncate text-2xl font-bold leading-tight tracking-[-0.025em] text-[var(--text)] sm:text-[30px]">
                    {influencer.display_name}
                  </h1>
                  <BadgeCheck
                    size={22}
                    className="shrink-0 text-[#3b82f6] dark:text-[#60a5fa]"
                    aria-label="Verified profile"
                  />
                  {isSyncing ? (
                    <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-indigo-200/80 bg-[#eef2ff] px-3 text-xs font-medium text-[#4338ca] dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300">
                      <RefreshCw size={12} className="animate-spin" /> Syncing data
                    </span>
                  ) : (
                    <Pill tone="pos" className="h-7 px-3">
                      <CheckCircle2 size={12} /> Verified profile
                    </Pill>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--muted)]">
                  {influencer.niche && (
                    <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#dce6fb] bg-[#f4f7ff] px-3 text-xs font-medium text-[#3b5598] dark:border-[var(--line)] dark:bg-[var(--surface-hover)] dark:text-[var(--text)]">
                      <NicheIcon size={13} className="text-[#4f46e5] dark:text-[var(--accent)]" />
                      {influencer.niche}
                    </span>
                  )}
                  <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#dce6fb] bg-[#f8faff] px-3 text-xs text-[var(--muted)] dark:border-[var(--line)] dark:bg-[var(--surface-hover)]">
                    <Users size={13} className="text-[#3b82f6] dark:text-[#60a5fa]" />
                    <span>Audience pool:</span>
                    <b className="font-semibold tabular-nums text-[var(--text)]">
                      {influencer.total_followers ? influencer.total_followers.toLocaleString() : "0"}
                    </b>
                    <span>followers</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
              <Button
                variant="secondary"
                onClick={() => setIsEditingHandles(true)}
                className="border-[#d8e3f9] bg-white hover:bg-[#f4f7ff] dark:border-[var(--line)] dark:bg-[var(--surface)]"
              >
                <Pencil size={15} /> Edit social links
              </Button>
              <Button
                onClick={handleRefresh}
                disabled={isSyncing || isRefreshing}
                title="Sync metrics and recalculate Senti score"
                sx={{
                  background: "linear-gradient(135deg, #3b82f6 0%, #4f46e5 55%, #6366f1 100%)",
                  color: "#ffffff",
                  boxShadow: "0 6px 18px -4px rgba(79, 70, 229, 0.42)",
                  "&:hover": {
                    background: "linear-gradient(135deg, #2563eb 0%, #4338ca 55%, #4f46e5 100%)",
                  },
                }}
              >
                <RefreshCw size={15} className={cx((isSyncing || isRefreshing) && "animate-spin")} />
                {isSyncing || isRefreshing ? "Recalculating…" : "Recalculate score"}
              </Button>
            </div>
          </div>
        </section>

        {/* Score and components */}
        <div className="grid gap-4 lg:grid-cols-[1fr_1.55fr]">
          <section data-tour="influencer-score-card" className={cx(CARD_SURFACE, "flex flex-col justify-between gap-5 p-5 sm:p-6")}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#eef2ff] text-[#4f46e5] dark:bg-indigo-950/60 dark:text-indigo-300">
                  <BarChart3 size={16} />
                </span>
                <span className="text-base font-semibold tracking-tight text-[var(--text)]">Senti score</span>
              </div>
              <Pill tone={tier.tone} className="h-7 gap-1.5 border border-current/15 px-3 font-semibold">
                <Trophy size={13} />
                {tier.label} tier
              </Pill>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 py-1">
              <div className="flex items-baseline gap-1.5">
                <span className="text-6xl font-bold leading-none tracking-[-0.04em] tabular-nums text-[var(--text)] sm:text-[72px]">
                  {score}
                </span>
                <span className="text-xl font-medium text-[var(--muted)]">/100</span>
              </div>
              <SentiScoreGauge score={score} />
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-[#dce6fb] bg-gradient-to-br from-[#eff4ff] to-[#f4f2ff] px-4 py-3.5 text-[13px] leading-relaxed dark:border-[var(--line)] dark:from-[#161f35] dark:to-[#1c1a33]">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-amber-500 shadow-xs ring-1 ring-amber-200/70 dark:bg-[var(--surface)] dark:ring-amber-800/40">
                <Lightbulb size={15} />
              </span>
              <div className="min-w-0">
                <span className="mb-0.5 block font-semibold text-[#1e2d52] dark:text-[var(--text)]">Activation guidance</span>
                <span className="text-[#4a5b82] dark:text-[var(--muted)]">{tierDesc}</span>
              </div>
            </div>
          </section>

          <section className={cx(CARD_SURFACE, "flex flex-col justify-between p-5 sm:p-6")}>
            <div>
              <div className="mb-5 flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#3b82f6] to-[#4f46e5] text-white shadow-sm">
                  <TrendingUp size={17} />
                </span>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold tracking-tight text-[var(--text)]">Score components</h2>
                  <p className="mt-0.5 text-[13px] text-[var(--muted)]">
                    Weighted across the last 10 organic posts and 30-day posting velocity.
                  </p>
                </div>
              </div>

              <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                {components.map((c) => (
                  <div key={c.key} className="space-y-2.5 rounded-xl border border-transparent p-1 transition-colors hover:border-[#e6eefc] hover:bg-[#f9fbff] dark:hover:border-[var(--line)] dark:hover:bg-[var(--surface-hover)]/40">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2 font-medium text-[var(--text)]">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#eef3ff] text-[#4f46e5] dark:bg-indigo-950/60 dark:text-indigo-300">
                          <c.icon size={13} />
                        </span>
                        <span className="truncate">{c.name}</span>
                        <span className="shrink-0 rounded-md bg-[#f1f5fe] px-1.5 py-0.5 text-[11px] font-medium text-[#526799] dark:bg-[var(--surface-hover)] dark:text-[var(--muted)]">
                          {c.weight}%
                        </span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums text-[var(--text)]">
                        {c.score}
                        <span className="font-normal text-[var(--muted)]">/100</span>
                      </span>
                    </div>
                    <Bar value={c.score} />
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Platforms */}
        <section className="space-y-4 pt-1">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#eef2ff] text-[#4f46e5] ring-1 ring-[#dce6fb] dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800/40">
              <Layers size={17} />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight text-[var(--text)]">Platform resonance and efficiency</h2>
              <p className="text-[13px] text-[var(--muted)]">Cross-platform benchmark analysis</p>
            </div>
          </div>

          {platformCards.length === 0 ? (
            <EmptyState title="No social profiles linked" text="Use “Edit social links” to connect this creator’s accounts." />
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {platformCards.map((pm) => {
                const platKey = pm.platform as "IG" | "TT" | "X";
                const rePillClass =
                  platKey === "IG"
                    ? "border-pink-200/80 bg-pink-50 text-pink-700 dark:border-pink-800/50 dark:bg-pink-950/50 dark:text-pink-300"
                    : platKey === "TT"
                      ? "border-cyan-200/80 bg-cyan-50 text-cyan-700 dark:border-cyan-800/50 dark:bg-cyan-950/50 dark:text-cyan-300"
                      : "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200";
                const topAccentClass =
                  platKey === "IG"
                    ? "from-[#f58529] via-[#dd2a7b] to-[#8134af]"
                    : platKey === "TT"
                      ? "from-cyan-400 via-slate-900 to-pink-500"
                      : "from-slate-700 via-slate-900 to-slate-700 dark:from-slate-400 dark:to-slate-600";

                return (
                  <div
                    key={pm.platform}
                    className={cx(
                      CARD_SURFACE,
                      "group relative overflow-hidden p-5 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_-10px_rgba(59,130,246,0.16)] motion-reduce:hover:translate-y-0"
                    )}
                  >
                    <div className={cx("absolute inset-x-0 top-0 h-1 bg-gradient-to-r opacity-85", topAccentClass)} />

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <PlatformBrandBadge platform={platKey} />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--text)]">{pm.name}</div>
                          <div className="truncate text-xs text-[var(--muted)]">
                            @{String(pm.handle || "").replace(/^@/, "") || "verified_handle"}
                          </div>
                        </div>
                      </div>
                      <span className={cx("inline-flex h-6 shrink-0 items-center rounded-full border px-2.5 text-xs font-semibold tabular-nums", rePillClass)}>
                        RE {pm.re}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2.5">
                      <Stat label="Followers" value={pm.followers} icon={Users} />
                      <Stat label="Engagement" value={pm.eng} tone="text-[var(--pos)]" icon={LineChart} />
                      <Stat label="Attention (AAR)" value={pm.aar} icon={Eye} />
                      <Stat label="Comments (CR)" value={pm.cr} icon={MessageCircle} />
                    </div>

                    <div className="mt-4 grid grid-cols-3 border-t border-[#e7eefb] pt-3.5 text-center text-xs text-[var(--muted)] dark:border-[var(--line)]">
                      <div>
                        Avg views
                        <b className="mt-0.5 block text-sm font-semibold tabular-nums text-[var(--text)]">{pm.views}</b>
                      </div>
                      <div>
                        Avg likes
                        <b className="mt-0.5 block text-sm font-semibold tabular-nums text-[var(--text)]">{pm.likes}</b>
                      </div>
                      <div>
                        Avg comments
                        <b className="mt-0.5 block text-sm font-semibold tabular-nums text-[var(--text)]">{pm.comments}</b>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

      {/* Deep dive: one section at a time */}
      <section className="pt-1">
        <div role="tablist" aria-label="Creator analysis" className="mb-4 flex gap-2 overflow-x-auto border-b border-[#dce6fb] pb-2 dark:border-[var(--line)]">
          {SECTIONS.map((s) => (
            <button
              key={s.value}
              type="button"
              role="tab"
              aria-selected={section === s.value}
              onClick={() => setSection(s.value)}
              className={cx(
                "inline-flex items-center whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-medium transition-all",
                section === s.value
                  ? "bg-white text-[#4f46e5] shadow-xs ring-1 ring-[#dce6fb] dark:bg-[var(--surface)] dark:text-[var(--accent-text)] dark:ring-[var(--line)]"
                  : "text-[var(--muted)] hover:bg-white/60 hover:text-[var(--text)] dark:hover:bg-white/5"
              )}
            >
              {s.label}
              {s.value === "authenticity" && !isEnterprisePlan && (
                <Lock size={13} className="ml-1.5 text-[var(--muted)]" aria-label="Enterprise only" />
              )}
            </button>
          ))}
        </div>

        {section === "trend" && (
          <Panel className="border-[#dce6fb]/90 bg-white/95 shadow-[0_6px_28px_-8px_rgba(37,99,235,0.09)] dark:border-[var(--line)] dark:bg-[var(--surface)]/95">
            <PanelHeader title="Senti score history" action={<span className="text-[13px] text-[var(--pos)]">{trendSubtitle}</span>} />
            {sentiHistory.length === 0 ? (
              <EmptyState title="No history yet" text="Scores are recorded each time the profile is recalculated." />
            ) : (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sentiHistory} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="var(--accent)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="var(--line)" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} dy={8} />
                    <YAxis domain={[50, 100]} axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} dx={-4} />
                    <Tooltip {...chartTooltipStyle} />
                    <Area type="monotone" dataKey="score" stroke="var(--accent)" strokeWidth={2.5} fillOpacity={1} fill="url(#scoreGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </Panel>
        )}

        {section === "profile" && (
          <Panel>
            <PanelHeader
              title="Cross-platform quality profile"
              subtitle={
                isEnterprisePlan
                  ? "Radar comparison across audience, attention, comments, sentiment and authenticity"
                  : "Radar comparison across audience, attention, comments and sentiment (Authenticity requires Enterprise)"
              }
            />
            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} cx="50%" cy="50%" outerRadius={105}>
                  <PolarGrid stroke="var(--line)" />
                  <PolarAngleAxis dataKey="metric" tick={{ fill: "var(--muted)", fontSize: 12 }} />
                  <Radar name="Instagram" dataKey="IG" stroke="#EC4899" fill="#EC4899" fillOpacity={0.2} strokeWidth={2} />
                  <Radar name="TikTok" dataKey="TT" stroke="#22D3EE" fill="#22D3EE" fillOpacity={0.2} strokeWidth={2} />
                  <Radar name="X (Twitter)" dataKey="X" stroke="var(--text)" fill="var(--text)" fillOpacity={0.1} strokeWidth={2} />
                  <Tooltip {...chartTooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: "12px", color: "var(--muted)", paddingTop: "10px" }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        )}

        {section === "authenticity" && (
          !isEnterprisePlan ? (
            <Panel className="py-12 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                <Lock size={24} />
              </div>
              <h3 className="text-lg font-semibold text-[var(--text)]">Enterprise Plan Required</h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--muted)]">
                Audience authenticity audits, bot detection, and risk signal breakdowns are available exclusively on the Enterprise plan. Upgrade your workspace to unlock this tab.
              </p>
              <div className="mt-6 flex justify-center">
                <Link href="/billing#plans" className={buttonClass({})}>
                  <Zap size={15} /> Upgrade to Enterprise
                </Link>
              </div>
            </Panel>
          ) : (
          <div className="space-y-3.5">
            <Panel className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-medium">Audience authenticity audit</h3>
                <p className="text-[13px] text-[var(--muted)]">AI-powered bot detection and audience quality analysis. Visible to your whole workspace when on.</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={showAuthenticity}
                onClick={handleToggleVisibility}
                className="flex items-center gap-2.5 text-sm font-medium"
              >
                <span className={cx("relative h-6 w-11 rounded-full transition-colors", showAuthenticity ? "bg-[var(--accent)]" : "bg-[var(--line-strong)]")}>
                  <span className={cx("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", showAuthenticity ? "left-[22px]" : "left-0.5")} />
                </span>
                {showAuthenticity ? "Visible" : "Hidden"}
              </button>
            </Panel>

            {!showAuthenticity ? (
              <EmptyState
                title="Authenticity audit is hidden"
                text="This analysis contains sensitive scoring data. Turn visibility on to review it."
                action={<Button size="small" onClick={handleToggleVisibility}><Lock size={14} /> Reveal analysis</Button>}
              />
            ) : !influencer.authenticity_breakdown && !influencer.fake_follower_score ? (
              <EmptyState title="Not analysed yet" text="Use “Recalculate score” to run the audit engine." action={<ShieldAlert size={20} className="text-[var(--muted)]" />} />
            ) : (
              <>
                <div className="grid gap-3.5 md:grid-cols-3">
                  <Panel>
                    <div className="text-sm text-[var(--muted)]">Overall authenticity</div>
                    <div className={cx("mt-2 text-5xl font-medium tracking-[-0.03em] tabular-nums", AUTH_TEXT[aTone])}>{authScore}%</div>
                    <div className={cx("mt-1 text-sm font-medium", AUTH_TEXT[aTone])}>{AUTH_LABEL(authScore)}</div>
                    <div className="mt-3"><Pill>Confidence {influencer.authenticity_breakdown?.confidence?.toUpperCase() || "HIGH"}</Pill></div>
                  </Panel>

                  <Panel>
                    <h4 className="mb-3 text-sm font-medium">Platform breakdown</h4>
                    <div className="space-y-3">
                      {["IG", "TT", "X"].map((plat) => {
                        const platScore = influencer.authenticity_breakdown?.platform_scores?.[plat];
                        return (
                          <div key={plat} className="space-y-1.5">
                            <div className="flex justify-between text-sm"><span>{PLATFORM_META[plat as "IG" | "TT" | "X"].name}</span><span className="tabular-nums text-[var(--muted)]">{platScore ? `${platScore}%` : "N/A"}</span></div>
                            <Bar value={platScore || 0} />
                          </div>
                        );
                      })}
                    </div>
                  </Panel>

                  <Panel>
                    <h4 className="mb-3 text-sm font-medium">Risk signals</h4>
                    {!influencer.authenticity_risk_flags || influencer.authenticity_risk_flags.length === 0 ? (
                      <div className="flex items-center gap-2 rounded-xl bg-[var(--pos-soft)] px-3 py-2.5 text-sm text-[var(--pos)]"><CheckCircle2 size={16} /> No risk flags detected</div>
                    ) : (
                      <div className="max-h-[150px] space-y-2 overflow-y-auto">
                        {influencer.authenticity_risk_flags.map((flag: any, idx: number) => (
                          <div
                            key={idx}
                            className={cx(
                              "flex items-start gap-2 rounded-xl px-3 py-2.5 text-[13px]",
                              flag.severity === "CRITICAL" ? "bg-[var(--neg-soft)] text-[var(--neg)]" : flag.severity === "WARNING" ? "bg-[var(--warn-soft)] text-[var(--warn)]" : "bg-[var(--neu-soft)] text-[var(--neu)]"
                            )}
                          >
                            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                            <span>{flag.message || flag.type}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </Panel>
                </div>

                <Panel>
                  <PanelHeader title="Authenticity signals" subtitle="Five weighted checks behind the overall score" />
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    {[
                      { id: "S1", name: "Engagement rate anomaly", icon: TrendingUp, weight: 25 },
                      { id: "S2", name: "Follower growth spikes", icon: Activity, weight: 20 },
                      { id: "S3", name: "Comment quality (NLP)", icon: MessageSquare, weight: 25 },
                      { id: "S4", name: "View-to-like ratio", icon: Eye, weight: 15 },
                      { id: "S5", name: "Like-to-comment ratio", icon: Heart, weight: 15 },
                    ].map((sig) => {
                      const sigData = influencer.authenticity_breakdown?.signal_breakdown?.[sig.id];
                      const sigScore = sigData?.score || 0;
                      const sigGrade = sigData?.grade || "N/A";
                      return (
                        <div key={sig.id} className="flex flex-col gap-2 rounded-xl bg-[var(--surface-hover)] p-4">
                          <div className="flex items-center gap-2 text-xs text-[var(--muted)]"><sig.icon size={14} />{sig.id} · {sig.weight}%</div>
                          <div className="min-h-[36px] text-[13px] font-medium leading-tight">{sig.name}</div>
                          <div className="mt-auto flex items-end justify-between">
                            <span className="text-xl font-medium tabular-nums">{sigScore}<span className="text-xs text-[var(--muted)]">/100</span></span>
                            <span className={cx("text-xs font-medium", AUTH_TEXT[authTone(sigScore)])}>{sigGrade}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Panel>
              </>
            )}
          </div>
          )
        )}

        {section === "posts" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div role="group" aria-label="Platform feed" className="inline-flex rounded-[10px] bg-[var(--surface-hover)] p-[3px]">
                {(["X", "IG", "TT"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    aria-pressed={activeTab === tab}
                    onClick={() => setActiveTab(tab)}
                    className={cx(
                      "flex h-7 items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-colors",
                      activeTab === tab ? "bg-[var(--surface)] text-[var(--text)] shadow-sm" : "text-[var(--muted)] hover:text-[var(--text)]"
                    )}
                  >
                    {tabLabel(tab)}
                    <span className="tabular-nums text-[var(--muted)]">{benchmarks.filter((b) => b.platform === tab).length}</span>
                  </button>
                ))}
              </div>
              <span className="text-[13px] text-[var(--muted)]">Last 10 ingested organic posts</span>
            </div>

            {isLoadingBenchmarks ? (
              <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-12 text-sm text-[var(--muted)]">
                <RefreshCw className="animate-spin text-[var(--accent)]" size={18} /> Ingesting organic post benchmarks…
              </div>
            ) : filteredBenchmarks.length === 0 ? (
              <EmptyState title={`No organic posts recorded on ${tabLabel(activeTab)}`} text="Use “Recalculate score” above to run the ingestion engine." />
            ) : (
              <div className="grid gap-3.5 md:grid-cols-2">
                {filteredBenchmarks.map((b) => {
                  const handle = activeTab === "IG" ? influencer.ig_handle : activeTab === "TT" ? influencer.tiktok_handle : influencer.x_handle;
                  const link = postLink(b);
                  return (
                    <Panel key={b.id} className="flex flex-col justify-between gap-4">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <CreatorAvatar
                              name={influencer.display_name}
                              avatarUrl={influencer.avatar_url}
                              globalId={isGlobal ? influencer.id : ((influencer as { global_influencer_id?: number }).global_influencer_id ?? influencer.global_influencer)}
                              influencerId={isGlobal ? null : influencer.id}
                              version={(influencer as { last_scraped_at?: string }).last_scraped_at || influencer.updated_at}
                              className="h-9 w-9 text-xs"
                            />
                            <div className="min-w-0 leading-tight">
                              <div className="truncate text-sm font-medium">{influencer.display_name}</div>
                              <div className="truncate text-xs text-[var(--muted)]">@{String(handle || "creator_handle").replace(/^@/, "")}</div>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-xs text-[var(--muted)]">
                              {new Date(b.post_created_at || b.fetched_at || b.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                            </span>
                            {confirmDeletePostId === b.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={deletingPostId === b.id}
                                  onClick={() => handleHideOrganicPost(b.id)}
                                  aria-label={`Confirm remove post ${b.id} from your view`}
                                  className="rounded-md bg-[var(--neg)] px-2.5 py-1 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
                                >
                                  {deletingPostId === b.id ? "Removing…" : "Remove"}
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingPostId === b.id}
                                  onClick={() => setConfirmDeletePostId(null)}
                                  aria-label="Cancel post removal"
                                  className="rounded-md border border-[var(--line)] px-2.5 py-1 text-xs text-[var(--muted)] hover:text-[var(--text)]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePostId(b.id)}
                                aria-label="Remove post from your view"
                                title="Remove post (only for your account)"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--neg-soft)] hover:text-[var(--neg)]"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="line-clamp-3 whitespace-pre-line text-sm leading-relaxed">
                          {b.post_text || "Shared an organic deliverable update. Open the original post to view comments, replies and full details."}
                        </p>
                        {link ? (
                          <a href={link} target="_blank" rel="noopener noreferrer" className="text-[13px] font-medium text-[var(--accent-text)] hover:underline">View original post →</a>
                        ) : (
                          <span className="text-[13px] text-[var(--muted)]">Link unavailable</span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-t border-[var(--line)] pt-3 text-center text-xs text-[var(--muted)]">
                        <div>Views<b className="mt-0.5 block text-sm font-medium tabular-nums text-[var(--text)]">{b.views ? b.views.toLocaleString() : "0"}</b></div>
                        <div>Likes<b className="mt-0.5 block text-sm font-medium tabular-nums text-[var(--text)]">{b.likes ? b.likes.toLocaleString() : "0"}</b></div>
                        <div>Comments<b className="mt-0.5 block text-sm font-medium tabular-nums text-[var(--text)]">{b.comments_count ? b.comments_count.toLocaleString() : "0"}</b></div>
                        <div>Shares<b className="mt-0.5 block text-sm font-medium tabular-nums text-[var(--text)]">{b.shares ? b.shares.toLocaleString() : "0"}</b></div>
                      </div>
                    </Panel>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Edit handles */}
      <Modal isOpen={isEditingHandles} onClose={() => setIsEditingHandles(false)} title="Edit social profile handles">
        <div className="space-y-4">
          {([
            ["Instagram", igHandle, setIgHandle, "https://instagram.com/handle or handle", "IG"],
            ["TikTok", tiktokHandle, setTiktokHandle, "https://tiktok.com/@handle or @handle", "TT"],
            ["X (Twitter)", xHandle, setXHandle, "https://x.com/handle or @handle", "X"],
          ] as const).map(([label, value, setter, placeholder, key]) => (
            <div key={label}>
              <label className={cx(LABEL, "flex items-center gap-2")}>
                <PlatformDot img={PLATFORM_META[key].img} bg={PLATFORM_META[key].bg} label={label} size={16} /> {label} URL or username
              </label>
              <input type="text" value={value} onChange={(e) => setter(e.target.value)} placeholder={placeholder} className={INPUT} />
            </div>
          ))}
          <div className="flex justify-end gap-2.5 border-t border-[var(--line)] pt-4">
            <Button variant="secondary" onClick={() => setIsEditingHandles(false)}>Cancel</Button>
            <Button onClick={handleSaveHandles} isLoading={isSavingHandles}>Save changes</Button>
          </div>
        </div>
      </Modal>
      </div>
    </div>
  );
}

export default function InfluencerDetail() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center gap-2.5 py-24 text-sm text-[var(--muted)]">
          <RefreshCw className="animate-spin text-[var(--accent)]" size={18} /> Loading creator profile…
        </div>
      }
    >
      <InfluencerDetailContent />
    </Suspense>
  );
}
