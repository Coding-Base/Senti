"use client";

import React, { Suspense, useState, useEffect } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Activity, AlertTriangle, CheckCircle2, ChevronLeft, Eye, Heart, Lock, MessageSquare, Pencil, RefreshCw, ShieldAlert, TrendingUp, Zap,
} from "lucide-react";
import {
  AreaChart, Area, RadarChart, Radar, PolarGrid, PolarAngleAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid, XAxis, YAxis,
} from "recharts";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import {
  AUTH_BAR, AUTH_LABEL, AUTH_TEXT, EmptyState, PLATFORM_META, Panel, PanelHeader, PlatformDot, Pill, authTone, buttonClass, cx, scoreTier,
} from "@/components/ui/kit";
import { api, BASE_URL, InsufficientCreditsError } from "@/lib/api";
import { Influencer } from "@/lib/types";
import { useToastStore } from "@/stores/toastStore";
import { useAuthStore } from "@/stores/authStore";
import { usePaywallStore } from "@/stores/paywallStore";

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
function Stat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="rounded-xl bg-[var(--surface-hover)] px-3.5 py-3">
      <div className="text-[13px] text-[var(--muted)]">{label}</div>
      <div className={cx("mt-0.5 text-lg font-medium tabular-nums", tone)}>{value}</div>
    </div>
  );
}

function Bar({ value, className }: { value: number; className?: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--line)]">
      <div className={cx("h-full rounded-full bg-[var(--accent)]", className)} style={{ width: `${Math.min(Math.max(value, 0), 100)}%` }} />
    </div>
  );
}

function InfluencerDetailContent() {
  const { id } = useParams();
  const searchParams = useSearchParams();
  const isGlobal = searchParams.get("global") === "true";
  const apiBase = isGlobal ? `/influencers/global/${id}` : `/influencers/${id}`;
  const { activeWorkspace } = useAuthStore();
  const { addToast } = useToastStore();
  const [influencer, setInfluencer] = useState<Influencer | null>(null);
  const [sentiHistory, setSentiHistory] = useState<{ month: string; score: number }[]>(defaultSentiHistory);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [isCreditLocked, setIsCreditLocked] = useState(false);

  // Handle editing state
  const [isEditingHandles, setIsEditingHandles] = useState(false);
  const [igHandle, setIgHandle] = useState("");
  const [tiktokHandle, setTiktokHandle] = useState("");
  const [xHandle, setXHandle] = useState("");
  const [isSavingHandles, setIsSavingHandles] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Tab switcher for feeds
  const [activeTab, setActiveTab] = useState<"X" | "IG" | "TT">("X");

  // Organic post benchmarks state
  const [benchmarks, setBenchmarks] = useState<any[]>([]);
  const [isLoadingBenchmarks, setIsLoadingBenchmarks] = useState(false);

  // Authenticity Audit state
  const [showAuthenticity, setShowAuthenticity] = useState(false);
  const [workspaceShowAuth, setWorkspaceShowAuth] = useState(false);

  const handleToggleVisibility = async () => {
    const targetWsId = influencer?.workspace || activeWorkspace?.id;
    if (!targetWsId) return;
    const newState = !showAuthenticity;
    setShowAuthenticity(newState);
    try {
      await api.post(`/influencers/workspace-settings/`, { 
        workspace_id: targetWsId, 
        show_authenticity_scores: newState 
      });
      setWorkspaceShowAuth(newState);
    } catch (err) {
      console.error(err);
      setShowAuthenticity(!newState);
    }
  };

  const handleRefresh = async () => {
    if (!influencer) return;
    try {
      setIsRefreshing(true);
      const wsParams = activeWorkspace?.id ? { workspace_id: activeWorkspace.id } : undefined;
      await api.post(`${apiBase}/refresh/`, wsParams || {});
      const data = await api.get<Influencer>(`${apiBase}/`, { params: wsParams, suppressPaywall: true });
      setInfluencer(data);
      
      const benchmarksData = await api.get<any[]>(`${apiBase}/benchmarks/`, { params: wsParams, suppressPaywall: true });
      setBenchmarks(benchmarksData);
    } catch (err: any) {
      addToast(err.message || "Failed to trigger profile resync and Senti Score calculation", 'error');
    } finally {
      setIsRefreshing(false);
    }
  };

  const isSyncing = Boolean(
    (influencer &&
      influencer.last_fetch_attempt_at &&
      (!influencer.consecutive_fetch_failures || influencer.consecutive_fetch_failures === 0) &&
      (!influencer.last_successful_fetch_at ||
        new Date(influencer.last_fetch_attempt_at) > new Date(influencer.last_successful_fetch_at))) ||
    influencer?.refresh_queued ||
    (influencer as any)?.scrape_in_progress
  );

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isSyncing && id) {
      const wsParams = activeWorkspace?.id ? { workspace_id: activeWorkspace.id } : undefined;
      interval = setInterval(async () => {
        try {
          const data = await api.get<Influencer>(`${apiBase}/`, { params: wsParams, suppressPaywall: true });
          setInfluencer(data);

          // Update organic post benchmarks and comments in real-time
          try {
            const benchmarksData = await api.get<any[]>(`${apiBase}/benchmarks/`, { params: wsParams, suppressPaywall: true });
            setBenchmarks(benchmarksData);
          } catch (benchErr) {
            // silent catch during polling
          }

          // Check if scraping finished or encountered an error
          if (data.consecutive_fetch_failures && data.consecutive_fetch_failures > 0) {
            const friendlyErr = data.last_fetch_error
              ? `Profile sync issue: ${data.last_fetch_error}`
              : "Unable to retrieve social metrics for one or more platforms. Please verify handles.";
            addToast(friendlyErr, 'warning', 8000);
          } else if (
            data.last_successful_fetch_at &&
            data.last_fetch_attempt_at &&
            new Date(data.last_successful_fetch_at) >= new Date(data.last_fetch_attempt_at)
          ) {
            // Also refresh score history trend
            try {
              const hist = await api.get<any[]>(`${apiBase}/centi_history/`, { params: wsParams, suppressPaywall: true });
              if (hist && hist.length > 0) {
                setSentiHistory(hist.map((h, idx) => ({
                  month: new Date(h.calculated_at).toLocaleDateString([], { month: 'short' }) || `M${idx+1}`,
                  score: h.score
                })));
              }
            } catch (histErr) {}

            addToast("Senti Score, metrics, and audience comments updated successfully!", 'success');
          }
        } catch (e) {
          // Silent catch for polling
        }
      }, 3500);
    }
    return () => clearInterval(interval);
  }, [isSyncing, id, apiBase, activeWorkspace?.id]);

  useEffect(() => {
    const fetchInfluencer = async () => {
      const wsParams = activeWorkspace?.id ? { workspace_id: activeWorkspace.id } : undefined;
      try {
        setIsLoading(true);
        setIsCreditLocked(false);
        setErrorMsg("");
        const data = await api.get<any>(`${apiBase}/`, { params: wsParams });
        setInfluencer(data);
        if (data.is_stale && data.refresh_queued) {
          addToast(
            data.stale_message || `Metrics for ${data.display_name} are ${data.age_display}. Automatically fetching the latest metrics in the background...`,
            'info',
            7000
          );
        }
        setIgHandle(data.ig_handle || "");
        setTiktokHandle(data.tiktok_handle || "");
        setXHandle(data.x_handle || "");

        if (data.x_handle) setActiveTab("X");
        else if (data.ig_handle) setActiveTab("IG");
        else if (data.tiktok_handle) setActiveTab("TT");

        const targetWsId = data.workspace || activeWorkspace?.id;
        if (targetWsId) {
          try {
            const wsData = await api.get<any>(`/influencers/workspace-settings/?workspace_id=${targetWsId}`);
            setWorkspaceShowAuth(wsData.show_authenticity_scores);
            setShowAuthenticity(wsData.show_authenticity_scores);
          } catch (e) {
            console.error("Failed to load workspace settings:", e);
          }
        }

        // Try loading historical score trend
        try {
          const hist = await api.get<any[]>(`${apiBase}/centi_history/`, { params: wsParams });
          if (hist && hist.length > 0) {
            setSentiHistory(hist.map((h, idx) => ({
              month: new Date(h.calculated_at).toLocaleDateString([], { month: 'short' }) || `M${idx+1}`,
              score: h.score
            })));
          }
        } catch (e) {
          // Keep default trend
        }
      } catch (err: any) {
        if (err instanceof InsufficientCreditsError) {
          setIsCreditLocked(true);
        }
        setErrorMsg(err.message || "Failed to load influencer details");
      } finally {
        setIsLoading(false);
      }
    };
    if (id) fetchInfluencer();
  }, [id, apiBase, activeWorkspace?.id]);

  useEffect(() => {
    const fetchBenchmarks = async () => {
      const wsParams = activeWorkspace?.id ? { workspace_id: activeWorkspace.id } : undefined;
      try {
        setIsLoadingBenchmarks(true);
        const data = await api.get<any[]>(`${apiBase}/benchmarks/`, { params: wsParams, suppressPaywall: true });
        setBenchmarks(data);
      } catch (err) {
        console.error("Failed to load benchmarks:", err);
      } finally {
        setIsLoadingBenchmarks(false);
      }
    };
    if (id) fetchBenchmarks();
  }, [id, apiBase, activeWorkspace?.id]);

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

    if (influencer.ig_handle) {
      const pm = metrics.find((m) => m.platform === "IG" || m.platform === "INSTAGRAM");
      list.push({
        platform: "IG",
        name: "Instagram",
        handle: influencer.ig_handle,
        followers: pm ? formatNumber(pm.followers) : "Pending",
        eng: pm ? `${(pm.engagement_rate || 0).toFixed(1)}%` : "Pending",
        aar: pm?.aar !== undefined && pm?.aar !== null ? `${pm.aar.toFixed(1)}%` : "N/A",
        cr: pm?.cr !== undefined && pm?.cr !== null ? `${pm.cr.toFixed(2)}%` : "N/A",
        re: pm?.resonance_efficiency !== undefined && pm?.resonance_efficiency !== null ? `${pm.resonance_efficiency.toFixed(1)}` : "N/A",
        views: pm ? formatNumber(pm.avg_views || Math.round((pm.followers || 0) * 0.2)) : "0",
        likes: pm ? formatNumber(pm.avg_likes || 0) : "0",
        comments: pm ? formatNumber(pm.avg_comments || 0) : "0",
        color: "pink",
      });
    }

    if (influencer.tiktok_handle) {
      const pm = metrics.find((m) => m.platform === "TT" || m.platform === "TIKTOK");
      list.push({
        platform: "TT",
        name: "TikTok",
        handle: influencer.tiktok_handle,
        followers: pm ? formatNumber(pm.followers) : "Pending",
        eng: pm ? `${(pm.engagement_rate || 0).toFixed(1)}%` : "Pending",
        aar: pm?.aar !== undefined && pm?.aar !== null ? `${pm.aar.toFixed(1)}%` : "N/A",
        cr: pm?.cr !== undefined && pm?.cr !== null ? `${pm.cr.toFixed(2)}%` : "N/A",
        re: pm?.resonance_efficiency !== undefined && pm?.resonance_efficiency !== null ? `${pm.resonance_efficiency.toFixed(1)}` : "N/A",
        views: pm ? formatNumber(pm.avg_views || Math.round((pm.followers || 0) * 0.45)) : "0",
        likes: pm ? formatNumber(pm.avg_likes || 0) : "0",
        comments: pm ? formatNumber(pm.avg_comments || 0) : "0",
        color: "cyan",
      });
    }

    if (influencer.x_handle) {
      const pm = metrics.find((m) => m.platform === "X" || m.platform === "TWITTER");
      list.push({
        platform: "X",
        name: "X (Twitter)",
        handle: influencer.x_handle,
        followers: pm ? formatNumber(pm.followers) : "Pending",
        eng: pm ? `${(pm.engagement_rate || 0).toFixed(1)}%` : "Pending",
        aar: pm?.aar !== undefined && pm?.aar !== null ? `${pm.aar.toFixed(1)}%` : "N/A",
        cr: pm?.cr !== undefined && pm?.cr !== null ? `${pm.cr.toFixed(2)}%` : "N/A",
        re: pm?.resonance_efficiency !== undefined && pm?.resonance_efficiency !== null ? `${pm.resonance_efficiency.toFixed(1)}` : "N/A",
        views: pm ? formatNumber(pm.avg_views || Math.round((pm.followers || 0) * 0.18)) : "0",
        likes: pm ? formatNumber(pm.avg_likes || 0) : "0",
        comments: pm ? formatNumber(pm.avg_comments || 0) : "0",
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

    return [
      { metric: "Audience Pool", IG: normFollowers(igPm.followers), TT: normFollowers(ttPm.followers), X: normFollowers(xPm.followers) },
      { metric: "AAR (Attention)", IG: igPm.aar || 0, TT: ttPm.aar || 0, X: xPm.aar || 0 },
      { metric: "CR (Comments)", IG: igPm.cr || 0, TT: ttPm.cr || 0, X: xPm.cr || 0 },
      { metric: "Net Sentiment", IG: c1Score, TT: c1Score, X: c1Score },
      { metric: "Authenticity", IG: authScore, TT: authScore, X: authScore },
    ];
  })();

  const handleSaveHandles = async () => {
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
      setInfluencer(updated);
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

  if (isLoading) {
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
  const proxyAvatarSrc = `${BASE_URL}${apiBase}/avatar/`;
  const avatarSrc = influencer.avatar_url && !influencer.avatar_url.includes('/api/v1')
    ? influencer.avatar_url
    : proxyAvatarSrc;
  const tier = scoreTier(score);
  const tierDesc = TIER_GUIDE[tier.label];

  // Use actual component scores computed by the backend if present
  const comps = influencer.senti_components || {};
  const components = [
    { key: "C1", name: "Net sentiment", weight: 30, score: comps.c1_net_sentiment?.score ?? 0, icon: Heart },
    { key: "C2", name: "Resonance efficiency", weight: 30, score: comps.c2_resonance_efficiency?.score ?? 0, icon: Activity },
    { key: "C3", name: "Comment quality", weight: 20, score: comps.c3_comment_quality?.score ?? 0, icon: MessageSquare },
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

  return (
    <div className="mx-auto max-w-[1240px] space-y-6 pb-16">
      <Link href="/influencers" className="inline-flex items-center gap-1 text-sm text-[var(--muted)] transition-colors hover:text-[var(--text)]">
        <ChevronLeft size={16} /> Creator roster
      </Link>

      {/* Profile header */}
      <Panel className="flex flex-wrap items-center justify-between gap-5">
        <div className="flex min-w-0 items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={avatarSrc}
            referrerPolicy="no-referrer"
            alt={influencer.display_name}
            className="h-20 w-20 shrink-0 rounded-2xl border border-[var(--line)] object-cover"
            onError={(e) => {
              const clean = (influencer.display_name || 'Creator').trim();
              const parts = clean.split(/\s+/);
              const initials = ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase() || 'CR';
              (e.target as HTMLImageElement).src = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" rx="80" fill="%2318181b"/><text x="50%" y="54%" font-family="system-ui,-apple-system,sans-serif" font-size="52" font-weight="700" fill="%23fafafa" text-anchor="middle" dominant-baseline="middle">${initials}</text></svg>`;
            }}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="truncate text-[28px] font-medium leading-[34px] tracking-[-0.02em]">{influencer.display_name}</h1>
              {isSyncing ? (
                <Pill tone="accent"><RefreshCw size={12} className="animate-spin" /> Syncing data</Pill>
              ) : (
                <Pill tone="pos"><CheckCircle2 size={12} /> Verified profile</Pill>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-sm text-[var(--muted)]">
              {influencer.niche && <Pill>{influencer.niche}</Pill>}
              <span>Audience pool <b className="font-medium text-[var(--text)]">{influencer.total_followers ? influencer.total_followers.toLocaleString() : "0"}</b> followers</span>
            </div>
          </div>
        </div>
        <div className="flex gap-2.5">
          <Button variant="secondary" onClick={() => setIsEditingHandles(true)}><Pencil size={15} /> Edit social links</Button>
          <Button onClick={handleRefresh} disabled={isSyncing || isRefreshing} title="Sync metrics and recalculate Senti score">
            <RefreshCw size={15} className={cx((isSyncing || isRefreshing) && "animate-spin")} />
            {isSyncing || isRefreshing ? "Recalculating…" : "Recalculate score"}
          </Button>
        </div>
      </Panel>

      {/* Score and components */}
      <div className="grid gap-3.5 lg:grid-cols-[1fr_1.6fr]">
        <Panel className="flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-[var(--muted)]">Senti score</span>
            <Pill tone={tier.tone}>{tier.label} tier</Pill>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-[80px] font-medium leading-none tracking-[-0.04em] tabular-nums">{score}</span>
            <span className="text-xl text-[var(--muted)]">/100</span>
          </div>
          <p className="rounded-xl bg-[var(--surface-hover)] px-4 py-3 text-[13px] leading-relaxed">
            <span className="mb-0.5 block text-[var(--muted)]">Activation guidance</span>
            {tierDesc}
          </p>
        </Panel>

        <Panel>
          <PanelHeader title="Score components" subtitle="Weighted across the last 10 organic posts and 30-day posting velocity." />
          <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {components.map((c) => (
              <div key={c.key} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium"><c.icon size={15} className="text-[var(--muted)]" />{c.name} <span className="font-normal text-[var(--muted)]">{c.weight}%</span></span>
                  <span className="tabular-nums">{c.score}<span className="text-[var(--muted)]">/100</span></span>
                </div>
                <Bar value={c.score} />
              </div>
            ))}
          </div>
          <p className="mt-5 border-t border-[var(--line)] pt-3 text-xs text-[var(--muted)]">
            Score = C1 × 0.3 + C2 × 0.3 + C3 × 0.2 + C4 × 0.2. Sentiment uses English and Pidgin contextual models.
          </p>
        </Panel>
      </div>

      {/* Platforms */}
      <section>
        <PanelHeader title="Platform resonance and efficiency" subtitle="Cross-platform benchmark analysis" />
        {platformCards.length === 0 ? (
          <EmptyState title="No social profiles linked" text="Use “Edit social links” to connect this creator’s accounts." />
        ) : (
          <div className="grid gap-3.5 md:grid-cols-3">
            {platformCards.map((pm) => {
              const meta = PLATFORM_META[pm.platform as "IG" | "TT" | "X"];
              return (
                <Panel key={pm.platform} className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PlatformDot img={meta.img} bg={meta.bg} label={pm.name} size={28} />
                      <div className="min-w-0">
                        <div className="text-sm font-medium">{pm.name}</div>
                        <div className="truncate text-xs text-[var(--muted)]">@{String(pm.handle || "").replace(/^@/, "") || "verified_handle"}</div>
                      </div>
                    </div>
                    <Pill tone="accent">RE {pm.re}</Pill>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <Stat label="Followers" value={pm.followers} />
                    <Stat label="Engagement" value={pm.eng} tone="text-[var(--pos)]" />
                    <Stat label="Attention (AAR)" value={pm.aar} />
                    <Stat label="Comments (CR)" value={pm.cr} />
                  </div>
                  <div className="grid grid-cols-3 border-t border-[var(--line)] pt-3 text-center text-xs text-[var(--muted)]">
                    <div>Avg views<b className="mt-0.5 block text-sm font-medium tabular-nums text-[var(--text)]">{pm.views}</b></div>
                    <div>Avg likes<b className="mt-0.5 block text-sm font-medium tabular-nums text-[var(--text)]">{pm.likes}</b></div>
                    <div>Avg comments<b className="mt-0.5 block text-sm font-medium tabular-nums text-[var(--text)]">{pm.comments}</b></div>
                  </div>
                </Panel>
              );
            })}
          </div>
        )}
      </section>

      {/* Deep dive: one section at a time */}
      <section>
        <div role="tablist" aria-label="Creator analysis" className="mb-4 flex gap-6 overflow-x-auto border-b border-[var(--line)]">
          {SECTIONS.map((s) => (
            <button
              key={s.value}
              type="button"
              role="tab"
              aria-selected={section === s.value}
              onClick={() => setSection(s.value)}
              className={cx(
                "-mb-px whitespace-nowrap border-b-2 pb-3 text-sm font-medium transition-colors",
                section === s.value ? "border-[var(--accent)] text-[var(--text)]" : "border-transparent text-[var(--muted)] hover:text-[var(--text)]"
              )}
            >
              {s.label}
            </button>
          ))}
        </div>

        {section === "trend" && (
          <Panel>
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
            <PanelHeader title="Cross-platform quality profile" subtitle="Radar comparison across audience, attention, comments, sentiment and authenticity" />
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
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={avatarSrc}
                              alt=""
                              className="h-9 w-9 shrink-0 rounded-full border border-[var(--line)] object-cover"
                              onError={(e) => { (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(influencer.display_name)}&background=1e1e2d&color=fff&size=150`; }}
                            />
                            <div className="min-w-0 leading-tight">
                              <div className="truncate text-sm font-medium">{influencer.display_name}</div>
                              <div className="truncate text-xs text-[var(--muted)]">@{String(handle || "creator_handle").replace(/^@/, "")}</div>
                            </div>
                          </div>
                          <span className="shrink-0 text-xs text-[var(--muted)]">
                            {new Date(b.post_created_at || b.fetched_at || b.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                          </span>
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
