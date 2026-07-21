"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  ChevronLeft,
  Globe,
  Users,
  TrendingUp,
  Eye,
  MessageSquare,
  Heart,
  Pencil,
  RefreshCw,
} from "lucide-react";
import {
  AreaChart,
  Area,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Card } from "@/components/ui/Card";
import { ChartWrapper } from "@/components/charts/ChartWrapper";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { api } from "@/lib/api";
import { Influencer } from "@/lib/types";

// Mock data for Centi Score history (last 6 months)
const centiScoreHistory = [
  { month: "Feb", score: 68 },
  { month: "Mar", score: 71 },
  { month: "Apr", score: 69 },
  { month: "May", score: 74 },
  { month: "Jun", score: 76 },
  { month: "Jul", score: 78 },
];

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

const RADAR_COLORS = ["#8B5CF6", "#10B981", "#3B82F6"];

export default function InfluencerDetail() {
  const { id } = useParams();
  const [influencer, setInfluencer] = useState<Influencer | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // Handle editing state
  const [isEditingHandles, setIsEditingHandles] = useState(false);
  const [igHandle, setIgHandle] = useState("");
  const [tiktokHandle, setTiktokHandle] = useState("");
  const [xHandle, setXHandle] = useState("");
  const [isSavingHandles, setIsSavingHandles] = useState(false);

  // Tab switcher for X, Instagram, and TikTok feeds
  const [activeTab, setActiveTab] = useState<"X" | "IG" | "TT">("X");

  // Organic post benchmarks state
  const [benchmarks, setBenchmarks] = useState<any[]>([]);
  const [isLoadingBenchmarks, setIsLoadingBenchmarks] = useState(false);

  // Compute if a background scrape is currently running
  const isScraping = Boolean(
    influencer &&
      influencer.last_fetch_attempt_at &&
      (!influencer.consecutive_fetch_failures || influencer.consecutive_fetch_failures === 0) &&
      (!influencer.last_successful_fetch_at ||
        new Date(influencer.last_fetch_attempt_at) > new Date(influencer.last_successful_fetch_at))
  );

  // Auto-poll the API if scraping is in progress
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isScraping && id) {
      interval = setInterval(async () => {
        try {
          const data = await api.get<Influencer>(`/influencers/${id}/`);
          setInfluencer(data);
        } catch (e) {
          // Silent catch for background polling
        }
      }, 3000);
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

        // Auto-select first available platform tab
        if (data.x_handle) setActiveTab("X");
        else if (data.ig_handle) setActiveTab("IG");
        else if (data.tiktok_handle) setActiveTab("TT");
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

  // Derived data calculations (no useMemo needed to prevent hook order mismatches)
  const filteredBenchmarks = benchmarks.filter((b) => b.platform === activeTab);

  const joinedDateStr = (() => {
    if (!influencer) return "";
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const years = [2023, 2024, 2025];
    const year = years[influencer.id % years.length];
    const month = months[influencer.id % months.length];
    return `${month} ${year}`;
  })();

  const platformCards = (() => {
    if (!influencer) return [];
    const list = [];
    const metrics = influencer.platform_metrics || [];

    const formatNumber = (num: number) => {
      if (!num) return "0";
      if (num >= 1000000) return `${(num / 1000000).toFixed(1).replace(/\.0$/, "")}M`;
      if (num >= 1000) return `${(num / 1000).toFixed(1).replace(/\.0$/, "")}K`;
      return num.toLocaleString();
    };

    // Instagram
    if (influencer.ig_handle) {
      const pm = metrics.find((m) => m.platform === "IG");
      list.push({
        platform: "IG",
        name: "Instagram",
        followers: pm ? formatNumber(pm.followers) : "Pending...",
        eng: pm ? `${pm.engagement_rate.toFixed(1)}%` : "Pending...",
        color: "pink",
      });
    }

    // TikTok
    if (influencer.tiktok_handle) {
      const pm = metrics.find((m) => m.platform === "TT");
      list.push({
        platform: "TT",
        name: "TikTok",
        followers: pm ? formatNumber(pm.followers) : "Pending...",
        eng: pm ? `${pm.engagement_rate.toFixed(1)}%` : "Pending...",
        color: "cyan",
      });
    }

    // X/Twitter
    if (influencer.x_handle) {
      const pm = metrics.find((m) => m.platform === "X");
      list.push({
        platform: "X",
        name: "X",
        followers: pm ? formatNumber(pm.followers) : "Pending...",
        eng: pm ? `${pm.engagement_rate.toFixed(1)}%` : "Pending...",
        color: "white",
      });
    }

    return list;
  })();

  const radarData = (() => {
    if (!influencer) return [];
    const metrics = influencer.platform_metrics || [];
    const ig = metrics.find((m) => m.platform === "IG");
    const tt = metrics.find((m) => m.platform === "TT");
    const x = metrics.find((m) => m.platform === "X");

    const maxFollowers = Math.max(ig?.followers || 1, tt?.followers || 1, x?.followers || 1);
    const maxEng = Math.max(ig?.engagement_rate || 1, tt?.engagement_rate || 1, x?.engagement_rate || 1);
    const maxViews = Math.max(ig?.avg_views || 1, tt?.avg_views || 1, x?.avg_views || 1);
    const maxLikes = Math.max(ig?.avg_likes || 1, tt?.avg_likes || 1, x?.avg_likes || 1);
    const maxComments = Math.max(ig?.avg_comments || 1, tt?.avg_comments || 1, x?.avg_comments || 1);

    return [
      {
        metric: "Followers",
        IG: ig ? Math.round((ig.followers / maxFollowers) * 100) : 0,
        TT: tt ? Math.round((tt.followers / maxFollowers) * 100) : 0,
        X: x ? Math.round((x.followers / maxFollowers) * 100) : 0,
      },
      {
        metric: "Eng. Rate",
        IG: ig ? Math.round((ig.engagement_rate / maxEng) * 100) : 0,
        TT: tt ? Math.round((tt.engagement_rate / maxEng) * 100) : 0,
        X: x ? Math.round((x.engagement_rate / maxEng) * 100) : 0,
      },
      {
        metric: "Avg Views",
        IG: ig ? Math.round((ig.avg_views / maxViews) * 100) : 0,
        TT: tt ? Math.round((tt.avg_views / maxViews) * 100) : 0,
        X: x ? Math.round((x.avg_views / maxViews) * 100) : 0,
      },
      {
        metric: "Avg Likes",
        IG: ig ? Math.round((ig.avg_likes / maxLikes) * 100) : 0,
        TT: tt ? Math.round((tt.avg_likes / maxLikes) * 100) : 0,
        X: x ? Math.round((x.avg_likes / maxLikes) * 100) : 0,
      },
      {
        metric: "Avg Comments",
        IG: ig ? Math.round((ig.avg_comments / maxComments) * 100) : 0,
        TT: tt ? Math.round((tt.avg_comments / maxComments) * 100) : 0,
        X: x ? Math.round((x.avg_comments / maxComments) * 100) : 0,
      },
    ];
  })();

  const handleSaveHandles = async () => {
    const validateUrl = (url: string, domain: string) => {
      const lower = url.trim().toLowerCase();
      if (!lower) return true;
      if (
        lower.startsWith("http") ||
        lower.startsWith("www") ||
        lower.includes(".com")
      ) {
        return lower.includes(domain);
      }
      return true;
    };

    if (!validateUrl(igHandle, "instagram.com")) {
      alert("Instagram profile link must be a valid instagram.com URL.");
      return;
    }
    if (!validateUrl(tiktokHandle, "tiktok.com")) {
      alert("TikTok profile link must be a valid tiktok.com URL.");
      return;
    }
    if (
      !validateUrl(xHandle, "x.com") &&
      !validateUrl(xHandle, "twitter.com")
    ) {
      alert("X profile link must be a valid x.com or twitter.com URL.");
      return;
    }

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
      alert(err.message || "Failed to update social profiles");
    } finally {
      setIsSavingHandles(false);
    }
  };

  if (isLoading) {
    return (
      <div className="text-center py-12 text-brand-muted">
        Loading influencer details...
      </div>
    );
  }

  if (errorMsg || !influencer) {
    return (
      <div className="text-center py-12 text-sentiment-neg">
        {errorMsg || "Influencer not found"}
      </div>
    );
  }

  const authScore = influencer.fake_follower_score
    ? 100 - influencer.fake_follower_score
    : 92;


  return (
    <div className="space-y-6">
      {/* Back Link */}
      <div>
        <Link
          href="/influencers"
          className="text-sm font-medium text-brand-muted hover:text-brand-text inline-flex items-center gap-1 transition-colors"
        >
          <ChevronLeft size={16} /> Back to Creator Roster
        </Link>
      </div>

      {/* Header Profile Section */}
      <div className="bg-brand-card border border-brand-border rounded-2xl overflow-hidden relative">
        {/* Banner */}
        <div className="h-32 bg-gradient-to-r from-brand-primary via-[#6D28D9] to-brand-primary/50 relative overflow-hidden">
          <div className="absolute inset-0 bg-black/10" />
        </div>

        <div className="px-8 pb-8 relative -mt-12 flex flex-col md:flex-row gap-6">
          {/* Avatar */}
          <div className="h-28 w-28 rounded-full border-4 border-brand-card bg-brand-border flex items-center justify-center font-bold text-brand-text text-3xl shadow-xl overflow-hidden z-10 flex-shrink-0">
            {influencer.avatar_url &&
            influencer.avatar_url !==
              "https://abs.twimg.com/sticky/default_profile_images/default_profile_normal.png" ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={influencer.avatar_url}
                alt={influencer.display_name}
                className="w-full h-full object-cover"
              />
            ) : (
              influencer.display_name[0].toUpperCase()
            )}
          </div>

          <div className="flex-1 pt-14 flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <div>
                <h1 className="text-2xl font-bold text-brand-text mb-2 flex items-center gap-3">
                  {influencer.display_name}
                  {isScraping && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-primary/10 text-brand-primary text-xs font-bold border border-brand-primary/20">
                      <RefreshCw size={12} className="animate-spin" /> Scraping
                      Data...
                    </span>
                  )}
                </h1>
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-brand-muted">
                    Joined {joinedDateStr}
                  </span>
                  {influencer.niche && (
                    <span className="bg-brand-border text-brand-text px-3 py-1 rounded-full font-medium">
                      {influencer.niche}
                    </span>
                  )}
                </div>
              </div>
              <Button
                onClick={() => setIsEditingHandles(true)}
                variant="secondary"
                className="bg-transparent border-brand-border text-brand-text hover:bg-brand-card py-1.5 px-3 h-auto text-xs flex items-center gap-1.5"
              >
                <Pencil size={14} />
                Edit Profiles
              </Button>
            </div>

            <div className="mt-6 flex flex-col gap-1.5 w-64">
              <div className="flex justify-between items-center text-xs">
                <span className="text-brand-muted">Follower Authenticity</span>
                <span className="text-brand-primary font-bold">
                  {authScore}% Real
                </span>
              </div>
              <div className="w-full h-1.5 bg-brand-border rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand-primary rounded-full"
                  style={{ width: `${authScore}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-brand-card border border-brand-border p-6 flex items-center justify-between">
          <div className="space-y-1">
            <h3 className="text-sm font-medium text-brand-muted">
              Sentiment Rating
            </h3>
            <div className="text-4xl font-bold text-brand-text">
              {influencer.centi_score || "0"}{" "}
              <span className="text-sm text-brand-muted font-normal ml-1">
                /100
              </span>
            </div>
          </div>
          <div>
            <span
              className={`inline-flex items-center px-4 py-1.5 rounded-full text-xs font-bold ${
                influencer.sentiment_rating === "POSITIVE"
                  ? "bg-[#064E3B] text-[#34D399]"
                  : influencer.sentiment_rating === "NEGATIVE"
                    ? "bg-red-500/20 text-red-400"
                    : "bg-[#334155] text-slate-300"
              }`}
            >
              {influencer.sentiment_rating || "NEUTRAL"}
            </span>
          </div>
        </Card>

        <Card className="bg-brand-card border border-brand-border p-6">
          <h3 className="text-sm font-medium text-brand-muted mb-1">
            Total Reach
          </h3>
          <div className="text-4xl font-bold text-brand-text">
            {influencer.total_followers ? influencer.total_followers.toLocaleString() : "0"}
          </div>
        </Card>
      </div>

      {/* Platform Breakdown */}
      <div>
        <h3 className="text-sm font-bold text-brand-text mb-4">
          Platform Breakdown
        </h3>
        {platformCards.length === 0 ? (
          <Card className="bg-brand-card border border-brand-border p-6 text-center text-sm text-brand-muted">
            No social profile handles configured. Click &quot;Edit Profiles&quot; above to link Instagram, TikTok, or Twitter/X accounts.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {platformCards.map((pm) => (
              <Card
                key={pm.platform}
                className="bg-brand-card border border-brand-border p-5 relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-4 opacity-10">
                  {pm.platform === "IG" ? (
                    <Image
                      src="/instagram.png"
                      alt="Instagram"
                      width={48}
                      height={48}
                    />
                  ) : pm.platform === "TT" ? (
                    <Image
                      src="/tiktok.png"
                      alt="TikTok"
                      width={48}
                      height={48}
                    />
                  ) : (
                    <Image
                      src="/twitter.png"
                      alt="X / Twitter"
                      width={48}
                      height={48}
                    />
                  )}
                </div>
                <div className="flex items-center gap-2 mb-4 relative z-10">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${
                      pm.platform === "IG"
                        ? "bg-pink-500 text-white"
                        : pm.platform === "TT"
                          ? "bg-cyan-400 text-black"
                          : "bg-white text-black"
                    }`}
                  >
                    {pm.platform}
                  </span>
                  <span className="font-bold text-brand-text">{pm.name}</span>
                </div>
                <div className="space-y-4 relative z-10">
                  <div>
                    <div className="text-xs text-brand-muted mb-1">Followers</div>
                    <div className="text-xl font-bold text-brand-text">
                      {pm.followers}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-brand-muted mb-1">
                      Avg Engagement
                    </div>
                    <div className="text-xl font-bold text-brand-text">
                      {pm.eng}
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Radar Chart */}
        <Card className="bg-brand-card border border-brand-border p-5">
          <h3 className="text-sm font-medium text-brand-text mb-4">
            Account Quality Score
          </h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart
                data={radarData}
                cx="50%"
                cy="50%"
                outerRadius={100}
              >
                <PolarGrid stroke="#2A244D" />
                <PolarAngleAxis
                  dataKey="metric"
                  tick={{ fill: "#8E8AA7", fontSize: 11 }}
                />
                <Radar
                  name="Instagram"
                  dataKey="IG"
                  stroke="#EC4899"
                  fill="#EC4899"
                  fillOpacity={0.2}
                  strokeWidth={2}
                />
                <Radar
                  name="TikTok"
                  dataKey="TT"
                  stroke="#22D3EE"
                  fill="#22D3EE"
                  fillOpacity={0.2}
                  strokeWidth={2}
                />
                <Radar
                  name="X"
                  dataKey="X"
                  stroke="#FFFFFF"
                  fill="#FFFFFF"
                  fillOpacity={0.2}
                  strokeWidth={2}
                />
                <Tooltip {...chartTooltipStyle} />
                <Legend wrapperStyle={{ fontSize: "11px", color: "#8E8AA7" }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Score History */}
        <Card className="bg-brand-card border border-brand-border p-5">
          <h3 className="text-sm font-medium text-brand-text mb-4">
            Centi Score History
          </h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={centiScoreHistory}
                margin={{ top: 10, right: 0, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.5} />
                    <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#2A244D"
                />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#8E8AA7", fontSize: 11 }}
                  dy={10}
                />
                <YAxis
                  domain={[50, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#8E8AA7", fontSize: 11 }}
                  dx={-10}
                />
                <Tooltip {...chartTooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="score"
                  stroke="#8B5CF6"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#scoreGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Tabs */}
      <div className="pt-4">
        <div className="flex border-b border-brand-border gap-6 pb-2 mb-6">
          <button
            onClick={() => setActiveTab("X")}
            className={`text-sm font-medium pb-2 transition-all relative ${
              activeTab === "X"
                ? "text-brand-text"
                : "text-brand-muted hover:text-brand-text"
            }`}
          >
            X / Twitter Feed
            {activeTab === "X" && (
              <div className="absolute bottom-[-9px] left-0 right-0 h-0.5 bg-brand-primary" />
            )}
          </button>
          <button
            onClick={() => setActiveTab("IG")}
            className={`text-sm font-medium pb-2 transition-all relative ${
              activeTab === "IG"
                ? "text-brand-text"
                : "text-brand-muted hover:text-brand-text"
            }`}
          >
            Instagram Feed
            {activeTab === "IG" && (
              <div className="absolute bottom-[-9px] left-0 right-0 h-0.5 bg-brand-primary" />
            )}
          </button>
          <button
            onClick={() => setActiveTab("TT")}
            className={`text-sm font-medium pb-2 transition-all relative ${
              activeTab === "TT"
                ? "text-brand-text"
                : "text-brand-muted hover:text-brand-text"
            }`}
          >
            TikTok Feed
            {activeTab === "TT" && (
              <div className="absolute bottom-[-9px] left-0 right-0 h-0.5 bg-brand-primary" />
            )}
          </button>
        </div>

        {isLoadingBenchmarks ? (
          <div className="bg-brand-card border border-brand-border rounded-2xl p-8 text-center text-sm text-brand-muted flex items-center justify-center gap-2">
            <RefreshCw className="animate-spin text-brand-primary" size={16} />
            Loading organic posts feed...
          </div>
        ) : filteredBenchmarks.length === 0 ? (
          <div className="bg-brand-card border border-brand-border rounded-2xl p-8 text-center text-sm text-brand-muted">
            No organic posts found on {activeTab === "IG" ? "Instagram" : activeTab === "TT" ? "TikTok" : "X"}.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredBenchmarks.map((b) => {
              const handle = activeTab === "IG" ? influencer.ig_handle : activeTab === "TT" ? influencer.tiktok_handle : influencer.x_handle;
              return (
                <Card key={b.id} className="bg-brand-card border border-brand-border p-5 space-y-4 flex flex-col justify-between hover:border-brand-primary/40 transition-colors duration-300">
                  <div className="space-y-3">
                    {/* Header: User Profile & Platform Info */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full overflow-hidden bg-brand-border flex-shrink-0">
                          {influencer.avatar_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img 
                              src={influencer.avatar_url} 
                              alt={influencer.display_name} 
                              className="w-full h-full object-cover" 
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = "https://i.pravatar.cc/150?u=fallback";
                              }}
                            />
                          ) : (
                            <div className="w-full h-full bg-brand-primary/10 flex items-center justify-center font-bold text-xs text-brand-primary">
                              {influencer.display_name.substring(0, 2).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-bold text-brand-text truncate leading-tight">
                            {influencer.display_name}
                          </span>
                          <span className="text-[10px] text-brand-muted truncate">
                            @{handle || "creator"}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 flex-shrink-0">
                        <span className="px-2 py-0.5 rounded bg-brand-bg border border-brand-border text-[9px] font-black uppercase text-brand-muted">
                          {activeTab === "X" ? "Twitter/X" : activeTab === "IG" ? "Instagram" : "TikTok"}
                        </span>
                        <span className="text-[9px] text-brand-muted">
                          {new Date(b.post_created_at || b.fetched_at || b.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      </div>
                    </div>

                    {/* Post Text Description */}
                    <div className="space-y-2">
                      <p className="text-xs text-brand-text/95 leading-relaxed line-clamp-3 whitespace-pre-line font-medium">
                        {b.post_text || "Shared an organic deliverable update. Access the original post link below to view comments, replies, and full details."}
                      </p>
                      <div className="pt-1">
                        <a
                          href={b.post_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] text-brand-primary font-bold hover:underline inline-flex items-center gap-1"
                        >
                          View Original Post &rarr;
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Footer Metrics with Icons */}
                  <div className="grid grid-cols-4 gap-2 pt-3 border-t border-brand-border/40 text-center text-brand-muted">
                    <div className="flex flex-col items-center justify-center space-y-0.5">
                      <Eye size={12} className="text-brand-muted/70" />
                      <span className="text-xs font-bold text-brand-text">{b.views ? b.views.toLocaleString() : "0"}</span>
                      <span className="text-[8px] uppercase tracking-wider font-semibold">Views</span>
                    </div>
                    <div className="flex flex-col items-center justify-center space-y-0.5">
                      <Heart size={12} className="text-sentiment-pos/80" />
                      <span className="text-xs font-bold text-brand-text">{b.likes ? b.likes.toLocaleString() : "0"}</span>
                      <span className="text-[8px] uppercase tracking-wider font-semibold">Likes</span>
                    </div>
                    <div className="flex flex-col items-center justify-center space-y-0.5">
                      <MessageSquare size={12} className="text-brand-primary/80" />
                      <span className="text-xs font-bold text-brand-text">{b.comments_count ? b.comments_count.toLocaleString() : "0"}</span>
                      <span className="text-[8px] uppercase tracking-wider font-semibold">Comments</span>
                    </div>
                    <div className="flex flex-col items-center justify-center space-y-0.5">
                      <TrendingUp size={12} className="text-[#3B82F6]" />
                      <span className="text-xs font-bold text-brand-text">{b.shares ? b.shares.toLocaleString() : "0"}</span>
                      <span className="text-[8px] uppercase tracking-wider font-semibold">Shares</span>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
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
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
              X Handle
            </label>
            <input
              type="text"
              value={xHandle}
              onChange={(e) => setXHandle(e.target.value)}
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary"
            />
          </div>
          <Button
            onClick={handleSaveHandles}
            isLoading={isSavingHandles}
            className="w-full mt-4 bg-brand-primary hover:bg-[#7c3aed]"
          >
            Save Profiles
          </Button>
        </div>
      </Modal>
    </div>
  );
}
