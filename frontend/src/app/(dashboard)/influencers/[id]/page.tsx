"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  ChevronLeft,
  Users,
  TrendingUp,
  Eye,
  MessageSquare,
  Heart,
  Pencil,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  Zap,
  Award,
  Activity,
  BarChart2,
  CheckCircle2,
  ShieldAlert,
  ToggleLeft,
  ToggleRight,
  AlertTriangle,
  Lock,
  Unlock
} from "lucide-react";
import {
  AreaChart,
  Area,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis
} from "recharts";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { api, BASE_URL } from "@/lib/api";
import { Influencer } from "@/lib/types";
import { useToastStore } from "@/stores/toastStore";

// Fallback historical trend if backend history is empty
const defaultSentiHistory: { month: string; score: number }[] = [];

const chartTooltipStyle = {
  contentStyle: {
    backgroundColor: "#0E0D1B",
    border: "1px solid #1B182F",
    borderRadius: "8px",
    fontSize: "12px",
    color: "#F5F3FF",
  },
  itemStyle: { color: "#F5F3FF" },
  labelStyle: { color: "#8E8AA7", fontWeight: 700 },
};

export default function InfluencerDetail() {
  const { id } = useParams();
  const { addToast } = useToastStore();
  const [influencer, setInfluencer] = useState<Influencer | null>(null);
  const [sentiHistory, setSentiHistory] = useState<{ month: string; score: number }[]>(defaultSentiHistory);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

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
    if (!influencer?.workspace) return;
    const newState = !showAuthenticity;
    setShowAuthenticity(newState);
    try {
      await api.post(`/influencers/workspace-settings/`, { 
        workspace_id: influencer.workspace, 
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
      await api.post(`/influencers/${influencer.id}/refresh/`, {});
      const data = await api.get<Influencer>(`/influencers/${influencer.id}/`);
      setInfluencer(data);
      
      const benchmarksData = await api.get<any[]>(`/influencers/${influencer.id}/benchmarks/`);
      setBenchmarks(benchmarksData);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to trigger profile resync and Senti Score calculation");
    } finally {
      setIsRefreshing(false);
    }
  };

  const isScraping = Boolean(
    influencer &&
      influencer.last_fetch_attempt_at &&
      (!influencer.consecutive_fetch_failures || influencer.consecutive_fetch_failures === 0) &&
      (!influencer.last_successful_fetch_at ||
        new Date(influencer.last_fetch_attempt_at) > new Date(influencer.last_successful_fetch_at))
  );

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isScraping && id) {
      interval = setInterval(async () => {
        try {
          const data = await api.get<Influencer>(`/influencers/${id}/`);
          setInfluencer(data);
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
            addToast("Senti Score and social metrics updated successfully!", 'success');
          }
        } catch (e) {
          // Silent catch for polling
        }
      }, 3500);
    }
    return () => clearInterval(interval);
  }, [isScraping, id]);

  useEffect(() => {
    const fetchInfluencer = async () => {
      try {
        setIsLoading(true);
        const data = await api.get<Influencer>(`/influencers/${id}/`);
        setInfluencer(data);
        setIgHandle(data.ig_handle || "");
        setTiktokHandle(data.tiktok_handle || "");
        setXHandle(data.x_handle || "");

        if (data.x_handle) setActiveTab("X");
        else if (data.ig_handle) setActiveTab("IG");
        else if (data.tiktok_handle) setActiveTab("TT");

        if (data.workspace) {
          try {
            const wsData = await api.get<any>(`/influencers/workspace-settings/?workspace_id=${data.workspace}`);
            setWorkspaceShowAuth(wsData.show_authenticity_scores);
            setShowAuthenticity(wsData.show_authenticity_scores);
          } catch (e) {
            console.error("Failed to load workspace settings:", e);
          }
        }

        // Try loading historical score trend
        try {
          const hist = await api.get<any[]>(`/influencers/${id}/centi_history/`);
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
        setErrorMsg(err.message || "Failed to load influencer details");
      } finally {
        setIsLoading(false);
      }
    };
    if (id) fetchInfluencer();
  }, [id]);

  useEffect(() => {
    const fetchBenchmarks = async () => {
      try {
        setIsLoadingBenchmarks(true);
        const data = await api.get<any[]>(`/influencers/${id}/benchmarks/`);
        setBenchmarks(data);
      } catch (err) {
        console.error("Failed to load benchmarks:", err);
      } finally {
        setIsLoadingBenchmarks(false);
      }
    };
    if (id) fetchBenchmarks();
  }, [id]);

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
      const updated = await api.patch<Influencer>(`/influencers/${id}/`, {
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

  if (isLoading) {
    return (
      <div className="text-center py-20 text-brand-muted font-bold text-sm">
        Loading creator profile & Senti Score metrics...
      </div>
    );
  }

  if (errorMsg || !influencer) {
    return (
      <div className="text-center py-20 text-sentiment-neg font-bold">
        {errorMsg || "Creator profile not found."}
      </div>
    );
  }

  const score = influencer.senti_score ?? influencer.centi_score ?? 0;
  const authScore = influencer.fake_follower_score || 0;
  const avatarSrc = `${BASE_URL}/influencers/${influencer.id}/avatar/`;

  let tierLabel = "Average";
  let tierDesc = "Acceptable performer. Monitor sentiment and RE closely.";
  let tierStyle = "bg-amber-500/20 text-amber-400 border-amber-500/30";

  if (score >= 90) {
    tierLabel = "Elite";
    tierDesc = "Top performer. Prioritise for all major campaign activations.";
    tierStyle = "bg-emerald-500/20 text-emerald-400 border-emerald-500/30";
  } else if (score >= 75) {
    tierLabel = "Strong";
    tierDesc = "Reliable choice. Excellent resonance for most brand campaign goals.";
    tierStyle = "bg-blue-500/20 text-blue-400 border-blue-500/30";
  } else if (score < 60) {
    tierLabel = "Below Average";
    tierDesc = "High risk of low resonance or pod activity. Avoid high fee allocations.";
    tierStyle = "bg-rose-500/20 text-rose-400 border-rose-500/30";
  }

  // Use actual component scores computed by the backend if present
  const comps = influencer.senti_components || {};
  const c1_score = comps.c1_net_sentiment?.score ?? 0;
  const c2_score = comps.c2_resonance_efficiency?.score ?? 0;
  const c3_score = comps.c3_comment_quality?.score ?? 0;
  const c4_score = comps.c4_posting_consistency?.score ?? 0;

  const trendSubtitle = (() => {
    if (sentiHistory.length < 2) return "—";
    const first = sentiHistory[0].score;
    const last = sentiHistory[sentiHistory.length - 1].score;
    if (first === 0) return "—";
    const diff = last - first;
    const pct = ((diff / first) * 100).toFixed(1);
    const sign = diff > 0 ? "+" : "";
    return `${sign}${pct}% over last ${sentiHistory.length} periods`;
  })();

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-16">
      {/* Back navigation */}
      <div>
        <Link
          href="/influencers"
          className="text-xs font-bold text-brand-muted hover:text-brand-text inline-flex items-center gap-1.5 transition-colors"
        >
          <ChevronLeft size={16} /> Back to Creator Roster
        </Link>
      </div>

      {/* Header Banner & Profile Card */}
      <div className="bg-brand-card border border-brand-border rounded-2xl overflow-hidden relative shadow-lg">
        <div className="h-36 bg-gradient-to-r from-[#4C1D95] via-brand-primary to-[#2563EB] relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px] opacity-15" />
          <div className="absolute inset-0 bg-black/20" />
        </div>

        <div className="px-8 pb-8 relative -mt-14 flex flex-col lg:flex-row gap-6 items-start lg:items-end justify-between">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 min-w-0">
            {/* Avatar Proxy Render */}
            <div className="h-28 w-28 rounded-2xl border-4 border-brand-card bg-brand-bg shadow-2xl overflow-hidden z-10 flex-shrink-0 relative">
              <img
                src={avatarSrc}
                alt={influencer.display_name}
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(influencer.display_name)}&background=1e1e2d&color=fff&size=150`;
                }}
              />
            </div>

            <div className="pt-2 sm:pt-0 min-w-0">
              <div className="flex flex-wrap items-center gap-3 mb-1.5">
                <h1 className="text-2xl sm:text-3xl font-black text-brand-text tracking-tight truncate">
                  {influencer.display_name}
                </h1>
                {isScraping ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-primary/20 text-brand-primary text-xs font-extrabold border border-brand-primary/40 animate-pulse">
                    <RefreshCw size={13} className="animate-spin" /> Live Syncing Data...
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-emerald-400 text-xs font-extrabold bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full">
                    <CheckCircle2 size={13} /> Verified Senti Profile
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-brand-muted font-medium">
                {influencer.niche && (
                  <span className="bg-brand-bg text-brand-text px-3 py-1 rounded-lg border border-brand-border font-extrabold">
                    {influencer.niche}
                  </span>
                )}
                <span>Audience Pool: <strong className="text-brand-text font-bold">{influencer.total_followers ? influencer.total_followers.toLocaleString() : "0"}</strong> followers</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end pt-4 lg:pt-0 border-t border-brand-border lg:border-t-0">
            <Button
              onClick={handleRefresh}
              disabled={isScraping || isRefreshing}
              variant="secondary"
              className="py-2.5 px-4 text-xs font-extrabold border border-brand-border flex items-center gap-2 shadow-sm"
              title="Trigger scraper and recalculate Senti Score components"
            >
              <RefreshCw size={14} className={isScraping || isRefreshing ? "animate-spin text-brand-primary" : ""} />
              {isScraping || isRefreshing ? "Recalculating..." : "Recalculate Senti Score"}
            </Button>
            <Button
              onClick={() => setIsEditingHandles(true)}
              className="bg-brand-primary hover:bg-brand-primary/90 text-white py-2.5 px-4 text-xs font-extrabold flex items-center gap-2 shadow-md"
            >
              <Pencil size={14} />
              Edit Social Links
            </Button>
          </div>
        </div>
      </div>

      {/* Senti Score v1.0 Primary Engine Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Score Box */}
        <Card className="p-6 bg-gradient-to-br from-brand-card via-brand-card to-purple-950/20 border-brand-primary/40 shadow-xl flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between border-b border-brand-border/80 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="text-brand-primary" size={18} />
              <span className="text-sm font-extrabold text-brand-text uppercase tracking-wider">Senti Score v1.0</span>
            </div>
            <span className={`px-3 py-1 rounded-lg text-xs font-extrabold uppercase tracking-wider border shadow-sm ${tierStyle}`}>
              {tierLabel} Tier
            </span>
          </div>

          <div className="flex items-baseline gap-3 my-2">
            <span className="text-6xl font-black text-brand-text font-mono tracking-tighter">
              {score}
            </span>
            <span className="text-lg font-bold text-brand-muted">/ 100</span>
          </div>

          <div className="p-3.5 rounded-xl bg-brand-bg/80 border border-brand-border space-y-1">
            <span className="text-xxs font-black text-brand-primary uppercase tracking-wider block">Activation Guidance</span>
            <p className="text-xs text-brand-text font-medium leading-relaxed">
              {tierDesc}
            </p>
          </div>
        </Card>

        {/* 4-Component Decomposition */}
        <Card className="lg:col-span-2 p-6 bg-brand-card border border-brand-border shadow-lg space-y-5 flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-brand-border pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-brand-text uppercase tracking-wider">4-Component Senti Decomposition</h3>
              <p className="text-xxs text-brand-muted mt-0.5">Weighted analysis calculated across last 10 organic posts and 30-day posting velocity.</p>
            </div>
            <span className="text-xxs font-extrabold text-purple-400 bg-purple-500/10 border border-purple-500/20 px-2.5 py-1 rounded-lg hidden sm:block">
              Proprietary Engine
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
            {/* C1: Net Sentiment */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-extrabold">
                <span className="text-brand-text flex items-center gap-1.5">
                  <Heart size={13} className="text-emerald-400" /> C1: Net Sentiment <span className="text-brand-muted text-xxs">(30%)</span>
                </span>
                <span className="text-emerald-400 font-mono">{c1_score}/100</span>
              </div>
              <div className="w-full h-2 bg-brand-bg rounded-full overflow-hidden border border-brand-border">
                <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full" style={{ width: `${c1_score}%` }} />
              </div>
            </div>

            {/* C2: Resonance Efficiency */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-extrabold">
                <span className="text-brand-text flex items-center gap-1.5">
                  <Activity size={13} className="text-brand-primary" /> C2: Resonance Efficiency <span className="text-brand-muted text-xxs">(30%)</span>
                </span>
                <span className="text-brand-primary font-mono">{c2_score}/100</span>
              </div>
              <div className="w-full h-2 bg-brand-bg rounded-full overflow-hidden border border-brand-border">
                <div className="h-full bg-brand-primary rounded-full" style={{ width: `${c2_score}%` }} />
              </div>
            </div>

            {/* C3: Comment Quality Score */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-extrabold">
                <span className="text-brand-text flex items-center gap-1.5">
                  <MessageSquare size={13} className="text-blue-400" /> C3: Comment Quality Score (CQS) <span className="text-brand-muted text-xxs">(20%)</span>
                </span>
                <span className="text-blue-400 font-mono">{c3_score}/100</span>
              </div>
              <div className="w-full h-2 bg-brand-bg rounded-full overflow-hidden border border-brand-border">
                <div className="h-full bg-blue-500 rounded-full" style={{ width: `${c3_score}%` }} />
              </div>
            </div>

            {/* C4: Posting Consistency */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-extrabold">
                <span className="text-brand-text flex items-center gap-1.5">
                  <TrendingUp size={13} className="text-amber-400" /> C4: Posting Consistency <span className="text-brand-muted text-xxs">(20%)</span>
                </span>
                <span className="text-amber-400 font-mono">{c4_score}/100</span>
              </div>
              <div className="w-full h-2 bg-brand-bg rounded-full overflow-hidden border border-brand-border">
                <div className="h-full bg-amber-500 rounded-full" style={{ width: `${c4_score}%` }} />
              </div>
            </div>
          </div>

          <div className="text-[11px] text-brand-muted pt-1 flex items-center justify-between border-t border-brand-border/50">
            <span>Lexicon analysis includes English & Pidgin contextual sentiment models.</span>
            <span className="font-mono text-brand-text font-bold">Formula: (C1×0.3)+(C2×0.3)+(C3×0.2)+(C4×0.2)</span>
          </div>
        </Card>
      </div>

      {/* Platform Breakdown Cards */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-brand-text uppercase tracking-wider">
            Platform Resonance & Efficiency
          </h3>
          <span className="text-xs font-bold text-brand-muted">Cross-platform benchmark analysis</span>
        </div>

        {platformCards.length === 0 ? (
          <Card className="p-8 text-center text-sm text-brand-muted bg-brand-card border border-brand-border">
            No social profile links associated with this creator. Click &quot;Edit Social Links&quot; to connect accounts.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {platformCards.map((pm) => (
              <Card key={pm.platform} className="p-6 bg-brand-card border border-brand-border rounded-2xl relative overflow-hidden shadow-md flex flex-col justify-between space-y-5 hover:border-brand-primary/50 transition-all">
                <div className="absolute -top-3 -right-3 p-4 opacity-5 pointer-events-none">
                  {pm.platform === "IG" && <Image src="/instagram.png" alt="IG" width={110} height={110} />}
                  {pm.platform === "TT" && <Image src="/tiktok.png" alt="TT" width={110} height={110} />}
                  {pm.platform === "X" && <Image src="/twitter.png" alt="X" width={110} height={110} />}
                </div>

                <div className="flex items-center justify-between relative z-10 border-b border-brand-border pb-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shadow-sm ${
                      pm.platform === "IG" ? "bg-pink-500 text-white" : pm.platform === "TT" ? "bg-cyan-400 text-black" : "bg-white text-black"
                    }`}>
                      {pm.platform}
                    </span>
                    <div>
                      <h4 className="font-extrabold text-brand-text text-sm">{pm.name}</h4>
                      <span className="text-xxs text-brand-muted block truncate max-w-[120px]">@{pm.handle || "verified_handle"}</span>
                    </div>
                  </div>
                  <span className="text-xs font-black text-purple-400 bg-purple-500/10 px-2.5 py-1 rounded-lg border border-purple-500/20 font-mono">
                    RE: {pm.re}
                  </span>
                </div>

                {/* Main Stats Grid */}
                <div className="grid grid-cols-2 gap-3 relative z-10">
                  <div className="p-3 bg-brand-bg/90 rounded-xl border border-brand-border">
                    <span className="text-xxs text-brand-muted uppercase font-bold block">Followers</span>
                    <strong className="text-base font-black text-brand-text font-mono mt-0.5 block">{pm.followers}</strong>
                  </div>

                  <div className="p-3 bg-brand-bg/90 rounded-xl border border-brand-border">
                    <span className="text-xxs text-brand-muted uppercase font-bold block">Eng. Rate</span>
                    <strong className="text-base font-black text-emerald-400 font-mono mt-0.5 block">{pm.eng}</strong>
                  </div>

                  <div className="p-3 bg-brand-bg/90 rounded-xl border border-brand-border">
                    <span className="text-xxs text-brand-muted uppercase font-bold block">Attention (AAR)</span>
                    <strong className="text-sm font-black text-blue-400 font-mono mt-0.5 block">{pm.aar}</strong>
                  </div>

                  <div className="p-3 bg-brand-bg/90 rounded-xl border border-brand-border">
                    <span className="text-xxs text-brand-muted uppercase font-bold block">Comment Ratio (CR)</span>
                    <strong className="text-sm font-black text-purple-400 font-mono mt-0.5 block">{pm.cr}</strong>
                  </div>
                </div>

                {/* Avg Engagement Row */}
                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-brand-border/60 text-center text-xs relative z-10">
                  <div>
                    <span className="text-brand-muted text-[10px] uppercase block">Avg Views</span>
                    <strong className="font-mono text-brand-text font-bold">{pm.views}</strong>
                  </div>
                  <div>
                    <span className="text-brand-muted text-[10px] uppercase block">Avg Likes</span>
                    <strong className="font-mono text-brand-text font-bold">{pm.likes}</strong>
                  </div>
                  <div>
                    <span className="text-brand-muted text-[10px] uppercase block">Avg Comments</span>
                    <strong className="font-mono text-brand-primary font-bold">{pm.comments}</strong>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Audience Authenticity Audit */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-brand-text uppercase tracking-wider">
              Audience Authenticity Audit
            </h3>
            <span className="text-xs font-bold text-brand-muted">AI-powered bot detection & audience quality analysis</span>
          </div>
          <button 
            onClick={handleToggleVisibility}
            className="flex items-center gap-2 text-xs font-bold text-brand-muted hover:text-brand-text transition-colors"
          >
            {showAuthenticity ? <ToggleRight size={24} className="text-brand-primary" /> : <ToggleLeft size={24} />}
            {showAuthenticity ? "Visibility ON" : "Visibility OFF"}
          </button>
        </div>

        {!showAuthenticity ? (
          <Card className="p-12 bg-brand-card border border-brand-border rounded-2xl relative overflow-hidden flex flex-col items-center justify-center text-center">
            <div className="absolute inset-0 filter blur-[8px] bg-brand-bg/50 pointer-events-none opacity-40">
              <div className="p-8 grid grid-cols-3 gap-6 h-full">
                <div className="bg-brand-card rounded-xl"></div>
                <div className="bg-brand-card rounded-xl"></div>
                <div className="bg-brand-card rounded-xl"></div>
              </div>
            </div>
            <div className="relative z-10 flex flex-col items-center max-w-sm">
              <div className="w-16 h-16 bg-brand-bg rounded-full border border-brand-border flex items-center justify-center mb-4 text-brand-muted shadow-lg">
                <Lock size={28} />
              </div>
              <h4 className="text-lg font-black text-brand-text mb-2">Audience Authenticity Audit — Hidden</h4>
              <p className="text-xs text-brand-muted mb-6 leading-relaxed">
                This analysis contains sensitive scoring data. Enable visibility to review.
              </p>
              <Button onClick={handleToggleVisibility} className="bg-brand-primary hover:bg-brand-primary/90 text-white py-2.5 px-5 text-xs font-extrabold shadow-md">
                Reveal Authenticity Analysis
              </Button>
            </div>
          </Card>
        ) : (!influencer.authenticity_breakdown && !influencer.fake_follower_score) ? (
          <Card className="p-8 bg-brand-card border border-brand-border rounded-2xl text-center space-y-2">
            <div className="w-12 h-12 bg-brand-bg rounded-full border border-brand-border flex items-center justify-center mx-auto mb-3 text-brand-muted">
              <ShieldAlert size={20} />
            </div>
            <p className="text-sm font-extrabold text-brand-text">Audience authenticity has not been analyzed yet.</p>
            <p className="text-xs text-brand-muted">Click 'Recalculate Senti Score' to run the AI audit engine.</p>
          </Card>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="p-6 bg-brand-card border border-brand-border rounded-2xl shadow-md flex flex-col justify-between">
                <div className="flex items-center gap-2 mb-2">
                  <ShieldCheck size={16} className="text-brand-primary" />
                  <span className="text-xs font-extrabold text-brand-text uppercase tracking-wider">Overall Authenticity</span>
                </div>
                <div className="my-3">
                  <span className={`text-5xl font-black font-mono tracking-tighter ${
                    (influencer.fake_follower_score || 0) >= 80 ? 'text-emerald-400' :
                    (influencer.fake_follower_score || 0) >= 60 ? 'text-blue-400' :
                    (influencer.fake_follower_score || 0) >= 40 ? 'text-amber-400' :
                    'text-rose-400'
                  }`}>
                    {influencer.fake_follower_score || 0}%
                  </span>
                </div>
                <div className="space-y-1">
                  <span className={`text-sm font-extrabold ${
                    (influencer.fake_follower_score || 0) >= 80 ? 'text-emerald-400' :
                    (influencer.fake_follower_score || 0) >= 60 ? 'text-blue-400' :
                    (influencer.fake_follower_score || 0) >= 40 ? 'text-amber-400' :
                    'text-rose-400'
                  }`}>
                    {(influencer.fake_follower_score || 0) >= 80 ? "Highly Authentic" :
                     (influencer.fake_follower_score || 0) >= 60 ? "Mostly Authentic" :
                     (influencer.fake_follower_score || 0) >= 40 ? "Mixed Signals" :
                     "High Bot Risk"}
                  </span>
                  <div className="text-xxs text-brand-muted font-bold bg-brand-bg px-2 py-1 rounded inline-block mt-2 border border-brand-border">
                    Analysis Confidence: {influencer.authenticity_breakdown?.confidence?.toUpperCase() || 'HIGH'}
                  </div>
                </div>
              </Card>

              <Card className="p-6 bg-brand-card border border-brand-border rounded-2xl shadow-md space-y-4">
                <h4 className="text-xs font-extrabold text-brand-text uppercase tracking-wider mb-2">Platform Breakdown</h4>
                <div className="space-y-3">
                  {['IG', 'TT', 'X'].map(plat => {
                    const platScore = influencer.authenticity_breakdown?.platform_scores?.[plat];
                    return (
                      <div key={plat} className="space-y-1.5">
                        <div className="flex justify-between text-xs font-extrabold">
                          <span className="text-brand-text flex items-center gap-1.5">{plat} Score</span>
                          <span className="font-mono text-brand-muted">{platScore ? `${platScore}%` : 'N/A'}</span>
                        </div>
                        <div className="w-full h-1.5 bg-brand-bg rounded-full overflow-hidden border border-brand-border">
                          <div className="h-full bg-brand-primary rounded-full" style={{ width: `${platScore || 0}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>

              <Card className="p-6 bg-brand-card border border-brand-border rounded-2xl shadow-md">
                <h4 className="text-xs font-extrabold text-brand-text uppercase tracking-wider mb-4">Audience Risk Signals</h4>
                {!influencer.authenticity_risk_flags || influencer.authenticity_risk_flags.length === 0 ? (
                  <div className="flex items-center gap-2 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 text-xs font-bold">
                    <CheckCircle2 size={16} /> No Risk Flags Detected
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[140px] overflow-y-auto pr-1 custom-scrollbar">
                    {influencer.authenticity_risk_flags.map((flag: any, idx: number) => (
                      <div key={idx} className={`p-2.5 rounded-xl border text-[11px] font-bold flex items-start gap-2 ${
                        flag.severity === 'CRITICAL' ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' :
                        flag.severity === 'WARNING' ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' :
                        'bg-blue-500/10 border-blue-500/30 text-blue-400'
                      }`}>
                        <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
                        <span>{flag.message || flag.type}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            <Card className="p-6 bg-brand-card border border-brand-border rounded-2xl shadow-md space-y-5">
              <div className="border-b border-brand-border pb-3">
                <h3 className="text-sm font-extrabold text-brand-text uppercase tracking-wider">5-Component Authenticity Decomposition</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { id: 'S1', name: 'Engagement Rate Anomaly', icon: TrendingUp, weight: 25 },
                  { id: 'S2', name: 'Follower Growth Spikes', icon: Activity, weight: 20 },
                  { id: 'S3', name: 'Comment Quality NLP', icon: MessageSquare, weight: 25 },
                  { id: 'S4', name: 'View-to-Like Ratio', icon: Eye, weight: 15 },
                  { id: 'S5', name: 'Like-to-Comment Ratio', icon: Heart, weight: 15 }
                ].map((sig, idx) => {
                  const sigData = influencer.authenticity_breakdown?.signal_breakdown?.[sig.id];
                  const sigScore = sigData?.score || 0;
                  const sigGrade = sigData?.grade || 'N/A';
                  
                  return (
                    <div key={sig.id} className="p-4 bg-brand-bg/80 border border-brand-border rounded-xl flex flex-col space-y-3">
                      <div className="flex items-center gap-2">
                        <sig.icon size={14} className="text-brand-primary" />
                        <span className="text-[10px] font-black text-brand-text uppercase">{sig.id} <span className="text-brand-muted">({sig.weight}%)</span></span>
                      </div>
                      <div className="text-[11px] font-bold text-brand-muted leading-tight min-h-[28px]">{sig.name}</div>
                      
                      <div className="flex items-end justify-between mt-auto pt-2 border-t border-brand-border/50">
                        <div>
                          <span className="text-lg font-black font-mono text-brand-text block leading-none">{sigScore}<span className="text-[10px] text-brand-muted">/100</span></span>
                        </div>
                        <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded ${
                          sigScore >= 80 ? 'bg-emerald-500/20 text-emerald-400' :
                          sigScore >= 60 ? 'bg-blue-500/20 text-blue-400' :
                          sigScore >= 40 ? 'bg-amber-500/20 text-amber-400' :
                          'bg-rose-500/20 text-rose-400'
                        }`}>
                          {sigGrade}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Radar Chart & Senti Score Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 bg-brand-card border border-brand-border shadow-lg space-y-4">
          <div className="flex items-center justify-between border-b border-brand-border pb-3">
            <h3 className="text-sm font-extrabold text-brand-text uppercase tracking-wider">
              Cross-Platform Quality Profile
            </h3>
            <span className="text-xxs text-brand-muted">Radar Comparison</span>
          </div>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} cx="50%" cy="50%" outerRadius={95}>
                <PolarGrid stroke="#2A244D" />
                <PolarAngleAxis dataKey="metric" tick={{ fill: "#8E8AA7", fontSize: 11, fontWeight: 700 }} />
                <Radar name="Instagram" dataKey="IG" stroke="#EC4899" fill="#EC4899" fillOpacity={0.25} strokeWidth={2} />
                <Radar name="TikTok" dataKey="TT" stroke="#22D3EE" fill="#22D3EE" fillOpacity={0.25} strokeWidth={2} />
                <Radar name="X (Twitter)" dataKey="X" stroke="#FFFFFF" fill="#FFFFFF" fillOpacity={0.15} strokeWidth={2} />
                <Tooltip {...chartTooltipStyle} />
                <Legend wrapperStyle={{ fontSize: "11px", color: "#8E8AA7", paddingTop: "10px" }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6 bg-brand-card border border-brand-border shadow-lg space-y-4">
          <div className="flex items-center justify-between border-b border-brand-border pb-3">
            <h3 className="text-sm font-extrabold text-brand-text uppercase tracking-wider">
              Senti Score Historical Trend
            </h3>
            <span className="text-xxs font-bold text-emerald-400">{trendSubtitle}</span>
          </div>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sentiHistory} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.6} />
                    <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2A244D" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#8E8AA7", fontSize: 11, fontWeight: 700 }} dy={10} />
                <YAxis domain={[50, 100]} axisLine={false} tickLine={false} tick={{ fill: "#8E8AA7", fontSize: 11, fontWeight: 700 }} dx={-10} />
                <Tooltip {...chartTooltipStyle} />
                <Area type="monotone" dataKey="score" stroke="#8B5CF6" strokeWidth={3} fillOpacity={1} fill="url(#scoreGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Organic Feed Tabs & Posts */}
      <div className="space-y-6 pt-2">
        <div className="flex items-center justify-between border-b border-brand-border pb-3">
          <div className="flex gap-6">
            {(["X", "IG", "TT"] as const).map((tab) => {
              const tabCount = benchmarks.filter((b) => b.platform === tab).length;
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`text-sm font-extrabold pb-3 transition-all relative flex items-center gap-2 ${
                    activeTab === tab ? "text-brand-text" : "text-brand-muted hover:text-brand-text"
                  }`}
                >
                  <span>{tab === "X" ? "X / Twitter Organic Feed" : tab === "IG" ? "Instagram Organic Feed" : "TikTok Organic Feed"}</span>
                  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${activeTab === tab ? "bg-brand-primary/20 text-brand-primary" : "bg-white/[0.05] text-slate-500"}`}>
                    {tabCount}
                  </span>
                  {activeTab === tab && <div className="absolute bottom-[-13px] left-0 right-0 h-0.5 bg-brand-primary" />}
                </button>
              );
            })}
          </div>
          <span className="text-xs font-bold text-brand-muted">Last 10 ingested organic benchmarks</span>
        </div>

        {isLoadingBenchmarks ? (
          <div className="bg-brand-card border border-brand-border rounded-2xl p-12 text-center text-sm font-bold text-brand-muted flex items-center justify-center gap-2">
            <RefreshCw className="animate-spin text-brand-primary" size={18} />
            Ingesting organic post benchmarks...
          </div>
        ) : filteredBenchmarks.length === 0 ? (
          <div className="bg-brand-card border border-brand-border rounded-2xl p-12 text-center space-y-2">
            <p className="text-sm font-extrabold text-brand-text">No organic posts recorded on {activeTab === "IG" ? "Instagram" : activeTab === "TT" ? "TikTok" : "X"}.</p>
            <p className="text-xs text-brand-muted">Click &quot;Recalculate Senti Score&quot; above to run the AI ingestion engine.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredBenchmarks.map((b) => {
              const handle = activeTab === "IG" ? influencer.ig_handle : activeTab === "TT" ? influencer.tiktok_handle : influencer.x_handle;
              return (
                <Card key={b.id} className="p-5 bg-brand-card border border-brand-border rounded-2xl space-y-4 flex flex-col justify-between hover:border-brand-primary/50 transition-colors shadow-sm">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full overflow-hidden bg-brand-border flex-shrink-0">
                          <img src={avatarSrc} alt={influencer.display_name} className="w-full h-full object-cover" onError={(e) => {
                            (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(influencer.display_name)}&background=1e1e2d&color=fff&size=150`;
                          }} />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-extrabold text-brand-text truncate leading-tight">{influencer.display_name}</span>
                          <span className="text-[11px] text-brand-muted truncate font-mono">@{handle || "creator_handle"}</span>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 flex-shrink-0">
                        <span className="px-2 py-0.5 rounded bg-brand-bg border border-brand-border text-xxs font-black uppercase text-brand-muted">
                          {activeTab === "X" ? "Twitter/X" : activeTab === "IG" ? "Instagram" : "TikTok"}
                        </span>
                        <span className="text-[10px] text-brand-muted">
                          {new Date(b.post_created_at || b.fetched_at || b.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-brand-text/90 leading-relaxed line-clamp-3 whitespace-pre-line font-medium">
                      {b.post_text || "Shared an organic deliverable update. Access the original post link below to view comments, replies, and full details."}
                    </p>
                    <div>
                      {(() => {
                        let targetUrl = (b.post_url || "").trim();
                        if (targetUrl && !targetUrl.startsWith("http://") && !targetUrl.startsWith("https://")) {
                          targetUrl = `https://${targetUrl}`;
                        }
                        if (!targetUrl) {
                          if (activeTab === "IG" && influencer.ig_handle) {
                            const h = influencer.ig_handle.replace(/^@/, "").trim();
                            targetUrl = h.startsWith("http") ? h : `https://instagram.com/${h}`;
                          } else if (activeTab === "TT" && influencer.tiktok_handle) {
                            const h = influencer.tiktok_handle.replace(/^@/, "").trim();
                            targetUrl = h.startsWith("http") ? h : `https://www.tiktok.com/@${h}`;
                          } else if (activeTab === "X" && influencer.x_handle) {
                            const h = influencer.x_handle.replace(/^@/, "").trim();
                            targetUrl = h.startsWith("http") ? h : `https://x.com/${h}`;
                          }
                        }

                        return targetUrl ? (
                          <a
                            href={targetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xxs font-extrabold text-brand-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            View Original Social Post &rarr;
                          </a>
                        ) : (
                          <span className="text-xxs font-semibold text-brand-muted">
                            Link unavailable
                          </span>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 pt-3 border-t border-brand-border/60 text-center">
                    <div>
                      <span className="text-[9px] text-brand-muted uppercase font-bold block">Views</span>
                      <strong className="text-xs font-extrabold text-brand-text font-mono">{b.views ? b.views.toLocaleString() : "0"}</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-brand-muted uppercase font-bold block">Likes</span>
                      <strong className="text-xs font-extrabold text-emerald-400 font-mono">{b.likes ? b.likes.toLocaleString() : "0"}</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-brand-muted uppercase font-bold block">Comments</span>
                      <strong className="text-xs font-extrabold text-brand-primary font-mono">{b.comments_count ? b.comments_count.toLocaleString() : "0"}</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-brand-muted uppercase font-bold block">Shares</span>
                      <strong className="text-xs font-extrabold text-blue-400 font-mono">{b.shares ? b.shares.toLocaleString() : "0"}</strong>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Handles Modal */}
      <Modal isOpen={isEditingHandles} onClose={() => setIsEditingHandles(false)} title="Edit Social Profile Handles">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-extrabold text-brand-muted uppercase block mb-1">Instagram Handle URL or Username</label>
            <input
              type="text"
              value={igHandle}
              onChange={(e) => setIgHandle(e.target.value)}
              placeholder="e.g. https://instagram.com/handle or handle"
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-brand-primary"
            />
          </div>
          <div>
            <label className="text-xs font-extrabold text-brand-muted uppercase block mb-1">TikTok Handle URL or Username</label>
            <input
              type="text"
              value={tiktokHandle}
              onChange={(e) => setTiktokHandle(e.target.value)}
              placeholder="e.g. https://tiktok.com/@handle or @handle"
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-brand-primary"
            />
          </div>
          <div>
            <label className="text-xs font-extrabold text-brand-muted uppercase block mb-1">X (Twitter) Handle URL or Username</label>
            <input
              type="text"
              value={xHandle}
              onChange={(e) => setXHandle(e.target.value)}
              placeholder="e.g. https://x.com/handle or @handle"
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-brand-primary"
            />
          </div>
          <div className="pt-3 border-t border-brand-border flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setIsEditingHandles(false)} className="py-2.5 px-5 text-xs font-bold">Cancel</Button>
            <Button onClick={handleSaveHandles} isLoading={isSavingHandles} className="py-2.5 px-6 text-xs font-extrabold bg-brand-primary hover:bg-brand-primary/90 text-white shadow-md">
              Save Social Links
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
