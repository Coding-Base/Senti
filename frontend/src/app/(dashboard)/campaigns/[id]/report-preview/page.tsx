'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { 
  ChevronLeft, Eye, Save, Download, AlertTriangle, Sparkles, 
  Trash2, Plus, ArrowUpRight, BarChart3, Heart, MessageSquare, 
  TrendingUp, Users, Check
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ReportProgressModal } from '@/components/reports/ReportProgressModal';
import { api, BASE_URL } from '@/lib/api';
import { useToastStore } from '@/stores/toastStore';
import { useAuthStore } from '@/stores/authStore';

interface Recommendation {
  title: string;
  body: string;
  icon?: string;
}

const SECTIONS_LIST = [
  { id: 'summary', name: '01. Executive Summary' },
  { id: 'platforms', name: '02. Platform Stats' },
  { id: 'sentiment', name: '03. Sentiment Themes' },
  { id: 'brand', name: '04. Brand Mentions' },
  { id: 'creators', name: '05. Creator Matrix' },
  { id: 'benchmarks', name: '06. Native comparison' },
  { id: 'intelligence', name: '07. Campaign Intelligence' },
  { id: 'recs', name: '08. Recommendations' }
];

export default function ReportPreviewPage() {
  const { id } = useParams();
  const router = useRouter();
  const { addToast } = useToastStore();

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isCompiling, setIsCompiling] = useState(false);
  const [data, setData] = useState<any>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Report Download Progress Modal State
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadStage, setDownloadStage] = useState('Initializing compilation...');
  const [downloadElapsed, setDownloadElapsed] = useState(0);
  const [downloadStatus, setDownloadStatus] = useState<'compiling' | 'ready' | 'failed'>('compiling');
  const [downloadErrorMessage, setDownloadErrorMessage] = useState<string | undefined>(undefined);

  // Editable Draft States
  const [executiveSummaryInsight, setExecutiveSummaryInsight] = useState('');
  const [platformPerformanceInsight, setPlatformPerformanceInsight] = useState('');
  const [sentimentAnalysisInsight, setSentimentAnalysisInsight] = useState('');
  const [positiveCommentsSummary, setPositiveCommentsSummary] = useState('');
  const [negativeCommentsSummary, setNegativeCommentsSummary] = useState('');
  const [brandMentionsInsight, setBrandMentionsInsight] = useState('');
  const [brandPositiveQualitative, setBrandPositiveQualitative] = useState('');
  const [brandNegativeQualitative, setBrandNegativeQualitative] = useState('');
  const [creatorPerformanceInsight, setCreatorPerformanceInsight] = useState('');
  const [creatorNativeVsCampaignInsight, setCreatorNativeVsCampaignInsight] = useState('');
  const [campaignIntelligenceInsight, setCampaignIntelligenceInsight] = useState('');
  
  // Q&A Strategic Answers State (JSON)
  const [q1, setQ1] = useState('');
  const [q2, setQ2] = useState('');
  const [q3, setQ3] = useState('');
  const [q4, setQ4] = useState('');
  const [q5, setQ5] = useState('');
  const [q6, setQ6] = useState('');
  const [q7, setQ7] = useState('');
  const [q8, setQ8] = useState('');

  // Recommendations State
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);

  // Navigation / active section
  const [activeSection, setActiveSection] = useState('summary');

  useEffect(() => {
    fetchPreviewData();
  }, [id]);

  // Track active section on scroll
  useEffect(() => {
    if (isLoading) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { rootMargin: '-10% 0px -65% 0px', threshold: 0 }
    );

    SECTIONS_LIST.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [isLoading]);

  // Alert on unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const fetchPreviewData = async () => {
    setIsLoading(true);
    try {
      const resp = await api.get<any>(`/reports/preview/${id}/`);
      setData(resp);

      // Load draft or LLM/Mock content
      const draft = resp.draft || {};
      
      setExecutiveSummaryInsight(draft.executive_summary_insight || resp.insight_executive_summary || '');
      setPlatformPerformanceInsight(draft.platform_performance_insight || resp.insight_platform_performance || '');
      setSentimentAnalysisInsight(draft.sentiment_analysis_insight || resp.insight_sentiment_analysis || '');
      setPositiveCommentsSummary(draft.positive_comments_summary || resp.positive_comments_summary || '');
      setNegativeCommentsSummary(draft.negative_comments_summary || resp.negative_comments_summary || '');
      setBrandMentionsInsight(draft.brand_mentions_insight || resp.insight_brand_mentions || '');
      setBrandPositiveQualitative(draft.brand_positive_qualitative || resp.brand_positive_qualitative || '');
      setBrandNegativeQualitative(draft.brand_negative_qualitative || resp.brand_negative_qualitative || '');
      setCreatorPerformanceInsight(draft.creator_performance_insight || resp.insight_creator_performance || '');
      setCreatorNativeVsCampaignInsight(draft.creator_native_vs_campaign_insight || resp.insight_creator_native_vs_campaign || '');
      setCampaignIntelligenceInsight(draft.campaign_intelligence_insight || resp.insight_campaign_intelligence || '');

      // Load Q&A
      const qa = draft.campaign_intelligence_answers || resp.campaign_intelligence || {};
      setQ1(qa.q1 || '');
      setQ2(qa.q2 || '');
      setQ3(qa.q3 || '');
      setQ4(qa.q4 || '');
      setQ5(qa.q5 || '');
      setQ6(qa.q6 || '');
      setQ7(qa.q7 || '');
      setQ8(qa.q8 || '');

      // Recommendations
      setRecommendations(draft.recommendations || resp.recommendations || []);
      setHasUnsavedChanges(false);
    } catch (err: any) {
      console.error(err);
      addToast('Failed to load report preview context.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveDraft = async () => {
    setIsSaving(true);
    try {
      const payload = {
        executive_summary_insight: executiveSummaryInsight,
        platform_performance_insight: platformPerformanceInsight,
        sentiment_analysis_insight: sentimentAnalysisInsight,
        positive_comments_summary: positiveCommentsSummary,
        negative_comments_summary: negativeCommentsSummary,
        brand_mentions_insight: brandMentionsInsight,
        brand_positive_qualitative: brandPositiveQualitative,
        brand_negative_qualitative: brandNegativeQualitative,
        creator_performance_insight: creatorPerformanceInsight,
        creator_native_vs_campaign_insight: creatorNativeVsCampaignInsight,
        campaign_intelligence_insight: campaignIntelligenceInsight,
        campaign_intelligence_answers: { q1, q2, q3, q4, q5, q6, q7, q8 },
        recommendations
      };

      await api.patch(`/reports/preview/${id}/`, payload);
      addToast('Draft changes saved successfully.', 'success');
      setHasUnsavedChanges(false);
    } catch (err: any) {
      console.error(err);
      addToast('Failed to save draft changes.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Compile PDF report
  const handleGeneratePDF = async () => {
    // Proactively save draft first
    setIsSaving(true);
    try {
      const payload = {
        executive_summary_insight: executiveSummaryInsight,
        platform_performance_insight: platformPerformanceInsight,
        sentiment_analysis_insight: sentimentAnalysisInsight,
        positive_comments_summary: positiveCommentsSummary,
        negative_comments_summary: negativeCommentsSummary,
        brand_mentions_insight: brandMentionsInsight,
        brand_positive_qualitative: brandPositiveQualitative,
        brand_negative_qualitative: brandNegativeQualitative,
        creator_performance_insight: creatorPerformanceInsight,
        creator_native_vs_campaign_insight: creatorNativeVsCampaignInsight,
        campaign_intelligence_insight: campaignIntelligenceInsight,
        campaign_intelligence_answers: { q1, q2, q3, q4, q5, q6, q7, q8 },
        recommendations
      };
      await api.patch(`/reports/preview/${id}/`, payload);
      setHasUnsavedChanges(false);
    } catch (err) {
      console.error('Failed to auto-save before generation:', err);
    } finally {
      setIsSaving(false);
    }

    setIsCompiling(true);
    setDownloadProgress(8);
    setDownloadStage('Initiating PDF report compilation on server...');
    setDownloadElapsed(0);
    setDownloadStatus('compiling');
    setDownloadErrorMessage(undefined);
    setDownloadModalOpen(true);

    let seconds = 0;
    const timerInterval = setInterval(() => {
      seconds++;
      setDownloadElapsed(seconds);
      if (seconds === 2) {
        setDownloadProgress(28);
        setDownloadStage('Aggregating campaign metrics & audience benchmarks...');
      } else if (seconds === 4) {
        setDownloadProgress(52);
        setDownloadStage('Generating high-resolution dark-mode analytics charts...');
      } else if (seconds === 7) {
        setDownloadProgress(74);
        setDownloadStage('Synthesizing executive intelligence & qualitative insights...');
      } else if (seconds === 10) {
        setDownloadProgress(88);
        setDownloadStage('Rendering print-ready PDF layout via WeasyPrint...');
      } else if (seconds > 10 && seconds < 25) {
        setDownloadProgress((prev) => Math.min(95, prev + 1));
      }
    }, 1000);

    try {
      // Trigger new compilation
      const reportResp = await api.post<any>('/reports/', {
        campaign_id: Number(id),
        report_type: 'CAMPAIGN_PERFORMANCE',
      });
      
      const reportId = reportResp.id;

      // Poll until completed
      const checkStatus = async (): Promise<string> => {
        return new Promise((resolve, reject) => {
          let attempts = 0;
          const maxAttempts = 90;
          const interval = setInterval(async () => {
            attempts++;
            try {
              const statusData = await api.get<any>(`/reports/${reportId}/status/`);
              if (statusData.status === 'COMPLETED' || statusData.status === 'READY') {
                clearInterval(interval);
                resolve(statusData.file_path || '');
              } else if (statusData.status === 'FAILED' || attempts >= maxAttempts) {
                clearInterval(interval);
                reject(new Error('Compilation failed or timed out.'));
              }
            } catch (err) {
              clearInterval(interval);
              reject(err);
            }
          }, 1200);
        });
      };

      await checkStatus();
      clearInterval(timerInterval);
      setDownloadProgress(100);
      setDownloadStage('PDF compiled successfully! Opening download...');
      setDownloadStatus('ready');
      
      // Trigger download
      const token = useAuthStore.getState().token;
      window.open(`${BASE_URL}/reports/${reportId}/download/?token=${token || ''}`, '_blank');
      addToast('Campaign report compiled and downloaded successfully.', 'success');
      setTimeout(() => {
        setDownloadModalOpen(false);
      }, 2200);
    } catch (err: any) {
      console.error(err);
      clearInterval(timerInterval);
      setDownloadStatus('failed');
      setDownloadErrorMessage(err.message || 'Report compilation failed.');
      addToast(err.message || 'Report compilation failed.', 'error');
    } finally {
      setIsCompiling(false);
    }
  };

  const handleFieldChange = (setter: any, val: string) => {
    setter(val);
    setHasUnsavedChanges(true);
  };

  // Recommendation helpers
  const handleAddRecommendation = () => {
    setRecommendations([...recommendations, { title: 'New Recommendation', body: 'Detail of this action item.' }]);
    setHasUnsavedChanges(true);
  };

  const handleUpdateRecommendation = (index: number, field: keyof Recommendation, val: string) => {
    const updated = [...recommendations];
    updated[index] = { ...updated[index], [field]: val };
    setRecommendations(updated);
    setHasUnsavedChanges(true);
  };

  const handleRemoveRecommendation = (index: number) => {
    setRecommendations(recommendations.filter((_, i) => i !== index));
    setHasUnsavedChanges(true);
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4">
        <div className="w-10 h-10 border-4 border-brand-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm font-semibold text-brand-muted animate-pulse">
          Analyzing campaign metrics and preparing editable preview...
        </p>
      </div>
    );
  }

  return (
    <div className="pb-24">
      {/* Header bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-brand-border/60 pb-6 mb-8 gap-4">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => {
              if (hasUnsavedChanges) {
                if (confirm('You have unsaved report draft edits. Are you sure you want to exit?')) {
                  router.push(`/campaigns/${id}`);
                }
              } else {
                router.push(`/campaigns/${id}`);
              }
            }}
            className="w-10 h-10 rounded-xl bg-brand-card hover:bg-brand-bg border border-brand-border flex items-center justify-center text-brand-muted hover:text-brand-text cursor-pointer transition-colors shadow-sm"
          >
            <ChevronLeft size={20} />
          </button>
          <div className="space-y-1">
            <h1 className="text-2xl font-black text-brand-text flex items-center gap-2">
              Report Preview & Editor
              {hasUnsavedChanges && (
                <span className="text-xxs px-2 py-0.5 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-full font-bold uppercase tracking-wider animate-pulse">
                  Unsaved Draft Edits
                </span>
              )}
            </h1>
            <p className="text-xs text-brand-muted font-bold uppercase tracking-wider flex items-center gap-2">
              <span>{data?.campaign?.name}</span>
              <span className="text-brand-border">•</span>
              <span>Client: {data?.campaign?.brand?.name}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Button 
            variant="secondary" 
            onClick={handleSaveDraft}
            isLoading={isSaving}
            className="border-brand-border bg-brand-card text-brand-text hover:bg-brand-bg font-extrabold text-xs inline-flex items-center gap-2 px-4 py-2.5"
          >
            <Save size={15} /> Save Draft
          </Button>

          <Button 
            onClick={handleGeneratePDF}
            isLoading={isCompiling}
            disabled={isCompiling}
            className="bg-brand-primary text-white hover:bg-brand-primary/95 font-extrabold text-xs inline-flex items-center gap-2 px-4 py-2.5 shadow-md"
          >
            <Download size={15} /> Generate PDF Report
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 relative">
        {/* Sticky Sidebar Navigation Column */}
        <div className="lg:col-span-1 h-full">
          <div className="sticky top-20 z-20 space-y-3 bg-brand-card/95 backdrop-blur-md border border-brand-border/60 p-4 rounded-2xl shadow-md max-h-[calc(100vh-6.5rem)] flex flex-col">
            <div className="flex items-center justify-between px-1 pb-1 border-b border-brand-border/40 shrink-0">
              <h4 className="text-xxs font-black text-brand-muted uppercase tracking-widest">Report Sections</h4>
              <span className="text-[10px] font-bold text-brand-primary bg-brand-primary/10 px-1.5 py-0.5 rounded">
                8 Sections
              </span>
            </div>
            <div className="flex flex-row lg:flex-col overflow-x-auto lg:overflow-x-visible pb-2 lg:pb-0 gap-1.5 scrollbar-none flex-1 overflow-y-auto pr-0.5">
              {SECTIONS_LIST.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setActiveSection(s.id);
                    const el = document.getElementById(s.id);
                    if (el) {
                      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                  }}
                  className={`py-2.5 px-3.5 text-xs font-bold text-left rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-between ${
                    activeSection === s.id
                      ? 'bg-brand-primary text-white shadow-md shadow-brand-primary/20 scale-[1.02]'
                      : 'border border-brand-border/40 hover:bg-brand-bg text-brand-muted hover:text-brand-text'
                  }`}
                >
                  <span>{s.name}</span>
                  {activeSection === s.id && (
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Dynamic Editor Panel */}
        <div className="lg:col-span-3 space-y-8">
          
          {/* 01. EXECUTIVE SUMMARY */}
          <section id="summary" className="scroll-mt-6">
            <Card className="bg-brand-card border border-brand-border p-6 rounded-2xl space-y-6">
              <div className="border-b border-brand-border/60 pb-4">
                <h3 className="text-base font-extrabold text-brand-text uppercase tracking-wide">01 • Executive Performance Summary</h3>
                <p className="text-xs text-brand-muted font-medium mt-1">Configure introduction overview and section qualitative insight.</p>
              </div>

              {/* Editable summary overview */}
              <div className="space-y-2">
                <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block">Campaign Health Summary</label>
                <textarea
                  value={executiveSummaryInsight}
                  onChange={(e) => handleFieldChange(setExecutiveSummaryInsight, e.target.value)}
                  className="w-full bg-brand-bg border border-brand-border rounded-xl p-3 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[100px] resize-y"
                  placeholder="Enter high-level summary..."
                />
              </div>

              {/* Readonly KPIs */}
              <div>
                <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-3">Gross Metrics Cards (Preview)</label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {[
                    { label: 'Total Posts', val: data?.total_posts, sub: 'tracked campaign uploads' },
                    { label: 'Organic Reach', val: data?.total_followers_fmt, sub: 'followers across roster' },
                    { label: 'Total Views', val: data?.total_views_fmt, sub: 'video impressions' },
                    { label: 'Engagement Rate', val: data?.engagement_rate_str, sub: 'resonance rate (CR)' },
                    { label: 'Audience Activeness', val: data?.audience_activeness_str, sub: 'views per follower' },
                    { label: 'Net Sentiment', val: data?.net_sentiment_str, sub: 'positive affinity' },
                  ].map((card, idx) => (
                    <div key={idx} className="bg-brand-bg/50 border border-brand-border/60 rounded-xl p-3 text-center">
                      <span className="text-[10px] font-bold text-brand-muted block uppercase tracking-wider">{card.label}</span>
                      <span className="text-lg font-black text-brand-text block mt-1.5 mb-1">{card.val}</span>
                      <span className="text-[9px] font-semibold text-brand-primary block">{card.sub}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </section>

          {/* 02. PLATFORM PERFORMANCE */}
          <section id="platforms" className="scroll-mt-6">
            <Card className="bg-brand-card border border-brand-border p-6 rounded-2xl space-y-6">
              <div className="border-b border-brand-border/60 pb-4">
                <h3 className="text-base font-extrabold text-brand-text uppercase tracking-wide">02 • Platform Performance</h3>
                <p className="text-xs text-brand-muted font-medium mt-1">Comparative metrics and engagement velocity over time.</p>
              </div>

              {/* Editable Platform Insight */}
              <div className="space-y-2">
                <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block">Platform Performance Insight</label>
                <textarea
                  value={platformPerformanceInsight}
                  onChange={(e) => handleFieldChange(setPlatformPerformanceInsight, e.target.value)}
                  className="w-full bg-brand-bg border border-brand-border rounded-xl p-3 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[90px]"
                  placeholder="Enter platform metrics analysis..."
                />
              </div>

              {/* Readonly metrics table */}
              <div>
                <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-3">Platform Metrics (Read-only)</label>
                <div className="border border-brand-border rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xxs border-collapse">
                    <thead className="bg-brand-bg/80 text-brand-muted uppercase font-bold border-b border-brand-border">
                      <tr>
                        <th className="p-3">Platform</th>
                        <th className="p-3 text-center">Posts</th>
                        <th className="p-3 text-right">Views</th>
                        <th className="p-3 text-right">Engagement</th>
                        <th className="p-3 text-right">ER</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-border/50 text-brand-text font-semibold">
                      {data?.platform_data?.map((p: any, idx: number) => (
                        <tr key={idx}>
                          <td className="p-3">{p.platform_name}</td>
                          <td className="p-3 text-center">{p.posts_count}</td>
                          <td className="p-3 text-right">{p.views_fmt}</td>
                          <td className="p-3 text-right">{p.engagement_fmt}</td>
                          <td className="p-3 text-right text-brand-primary font-bold">{p.engagement_rate_str}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Daily timeline preview */}
              {data?.charts?.engagement_velocity && (
                <div className="bg-brand-bg border border-brand-border rounded-xl p-4 text-center">
                  <span className="text-[10px] font-bold text-brand-muted uppercase tracking-wider block mb-3">Engagement Velocity Chart</span>
                  <img src={`data:image/png;base64,${data.charts.engagement_velocity}`} alt="Timeline chart" className="max-h-[180px] mx-auto rounded-lg" />
                </div>
              )}
            </Card>
          </section>

          {/* 03. SENTIMENT ANALYSIS */}
          <section id="sentiment" className="scroll-mt-6">
            <Card className="bg-brand-card border border-brand-border p-6 rounded-2xl space-y-6">
              <div className="border-b border-brand-border/60 pb-4">
                <h3 className="text-base font-extrabold text-brand-text uppercase tracking-wide">03 • Sentiment Analysis</h3>
                <p className="text-xs text-brand-muted font-medium mt-1">NLP analysis of comment stream and emotional summaries.</p>
              </div>

              {/* Insight */}
              <div className="space-y-2">
                <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block">Sentiment Section Insight</label>
                <textarea
                  value={sentimentAnalysisInsight}
                  onChange={(e) => handleFieldChange(setSentimentAnalysisInsight, e.target.value)}
                  className="w-full bg-brand-bg border border-brand-border rounded-xl p-3 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[90px]"
                />
              </div>

              {/* Side by side summaries */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xxs uppercase tracking-wider text-emerald-400 font-bold block">Positive Comment Themes Summary</label>
                  <textarea
                    value={positiveCommentsSummary}
                    onChange={(e) => handleFieldChange(setPositiveCommentsSummary, e.target.value)}
                    className="w-full bg-brand-bg border border-brand-border rounded-xl p-3 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[110px]"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xxs uppercase tracking-wider text-rose-400 font-bold block">Negative Comment Themes Summary</label>
                  <textarea
                    value={negativeCommentsSummary}
                    onChange={(e) => handleFieldChange(setNegativeCommentsSummary, e.target.value)}
                    className="w-full bg-brand-bg border border-brand-border rounded-xl p-3 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[110px]"
                  />
                </div>
              </div>

              {/* Donut preview */}
              {data?.charts?.sentiment_donut && (
                <div className="bg-brand-bg border border-brand-border rounded-xl p-4 text-center">
                  <span className="text-[10px] font-bold text-brand-muted uppercase tracking-wider block mb-3">Donut Chart Preview</span>
                  <img src={`data:image/png;base64,${data.charts.sentiment_donut}`} alt="Donut chart" className="max-h-[180px] mx-auto rounded-lg" />
                </div>
              )}
            </Card>
          </section>

          {/* 04. CAMPAIGN BRAND MENTIONS */}
          <section id="brand" className="scroll-mt-6">
            <Card className="bg-brand-card border border-brand-border p-6 rounded-2xl space-y-6">
              <div className="border-b border-brand-border/60 pb-4">
                <h3 className="text-base font-extrabold text-brand-text uppercase tracking-wide">04 • Campaign Brand Mentions</h3>
                <p className="text-xs text-brand-muted font-medium mt-1">Analysis of direct brand name mentions in user feedback.</p>
              </div>

              <div className="space-y-2">
                <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block">Mentions Section Insight</label>
                <textarea
                  value={brandMentionsInsight}
                  onChange={(e) => handleFieldChange(setBrandMentionsInsight, e.target.value)}
                  className="w-full bg-brand-bg border border-brand-border rounded-xl p-3 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[90px]"
                />
              </div>

              {/* Qualitative mention summaries */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xxs uppercase tracking-wider text-emerald-400 font-bold block">Positive Brand Perception Detail</label>
                  <textarea
                    value={brandPositiveQualitative}
                    onChange={(e) => handleFieldChange(setBrandPositiveQualitative, e.target.value)}
                    className="w-full bg-brand-bg border border-brand-border rounded-xl p-3 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[90px]"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xxs uppercase tracking-wider text-rose-400 font-bold block">Negative Brand Friction Detail</label>
                  <textarea
                    value={brandNegativeQualitative}
                    onChange={(e) => handleFieldChange(setBrandNegativeQualitative, e.target.value)}
                    className="w-full bg-brand-bg border border-brand-border rounded-xl p-3 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[90px]"
                  />
                </div>
              </div>
            </Card>
          </section>

          {/* 05. CREATOR PERFORMANCE */}
          <section id="creators" className="scroll-mt-6">
            <Card className="bg-brand-card border border-brand-border p-6 rounded-2xl space-y-6">
              <div className="border-b border-brand-border/60 pb-4">
                <h3 className="text-base font-extrabold text-brand-text uppercase tracking-wide">05 • Creator Performance</h3>
                <p className="text-xs text-brand-muted font-medium mt-1">Creator rankings, output breakdown, and resonance score comparison.</p>
              </div>

              <div className="space-y-2">
                <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block">Creator Performance Insight</label>
                <textarea
                  value={creatorPerformanceInsight}
                  onChange={(e) => handleFieldChange(setCreatorPerformanceInsight, e.target.value)}
                  className="w-full bg-brand-bg border border-brand-border rounded-xl p-3 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[90px]"
                />
              </div>

              {/* Creator Matrix Table */}
              <div>
                <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-3">Lineup Detailed Metrics (Read-only)</label>
                <div className="border border-brand-border rounded-xl overflow-hidden overflow-x-auto">
                  <table className="w-full text-left text-xxs border-collapse min-w-[700px]">
                    <thead className="bg-brand-bg/80 text-brand-muted uppercase font-bold border-b border-brand-border">
                      <tr>
                        <th className="p-3">Creator</th>
                        <th className="p-3 text-right">Posts</th>
                        <th className="p-3 text-right">Views</th>
                        <th className="p-3 text-right">Engagement</th>
                        <th className="p-3 text-right">ER</th>
                        <th className="p-3 text-right">Activeness</th>
                        <th className="p-3 text-right">Resonance Eff</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-border/50 text-brand-text font-semibold">
                      {data?.influencers?.map((inf: any, idx: number) => (
                        <tr key={idx}>
                          <td className="p-3 text-brand-text font-bold">{inf.name}</td>
                          <td className="p-3 text-right">{inf.posts_count}</td>
                          <td className="p-3 text-right">{inf.views_fmt}</td>
                          <td className="p-3 text-right">{inf.engagement_fmt}</td>
                          <td className="p-3 text-right">{inf.engagement_rate_str}</td>
                          <td className="p-3 text-right">{inf.audience_activeness_str}</td>
                          <td className="p-3 text-right text-brand-primary">{inf.resonance_efficiency_str}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </Card>
          </section>

          {/* 06. NATIVE COMPARISON */}
          <section id="benchmarks" className="scroll-mt-6">
            <Card className="bg-brand-card border border-brand-border p-6 rounded-2xl space-y-6">
              <div className="border-b border-brand-border/60 pb-4">
                <h3 className="text-base font-extrabold text-brand-text uppercase tracking-wide">06 • Creator Insights (Native vs Campaign)</h3>
                <p className="text-xs text-brand-muted font-medium mt-1">Sponsored integration vs organic non-sponsored historical benchmarks.</p>
              </div>

              <div className="space-y-2">
                <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block">Native vs. Campaign Insight</label>
                <textarea
                  value={creatorNativeVsCampaignInsight}
                  onChange={(e) => handleFieldChange(setCreatorNativeVsCampaignInsight, e.target.value)}
                  className="w-full bg-brand-bg border border-brand-border rounded-xl p-3 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[90px]"
                />
              </div>

              {/* Grouped bar chart preview */}
              {data?.charts?.native_vs_campaign && (
                <div className="bg-brand-bg border border-brand-border rounded-xl p-4 text-center">
                  <span className="text-[10px] font-bold text-brand-muted uppercase tracking-wider block mb-3">Grouped Comparison Chart Preview</span>
                  <img src={`data:image/png;base64,${data.charts.native_vs_campaign}`} alt="Native vs Campaign chart" className="max-h-[220px] mx-auto rounded-lg" />
                </div>
              )}
            </Card>
          </section>

          {/* 07. CAMPAIGN INTELLIGENCE */}
          <section id="intelligence" className="scroll-mt-6">
            <Card className="bg-brand-card border border-brand-border p-6 rounded-2xl space-y-6">
              <div className="border-b border-brand-border/60 pb-4">
                <h3 className="text-base font-extrabold text-brand-text uppercase tracking-wide">07 • Campaign Intelligence (Strategic Q&A)</h3>
                <p className="text-xs text-brand-muted font-medium mt-1">Deep Qualitative strategic insights answering critical campaign questions.</p>
              </div>

              {/* Insight */}
              <div className="space-y-2">
                <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block">Intelligence Section Insight Override</label>
                <textarea
                  value={campaignIntelligenceInsight}
                  onChange={(e) => handleFieldChange(setCampaignIntelligenceInsight, e.target.value)}
                  className="w-full bg-brand-bg border border-brand-border rounded-xl p-3 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[70px]"
                />
              </div>

              {/* 8 Questions */}
              <div className="space-y-4 pt-2">
                <div className="space-y-1.5">
                  <label className="text-xxs font-bold text-brand-text block">1. Which content formats are performing best (tutorials, lifestyle, storytelling)?</label>
                  <textarea
                    value={q1}
                    onChange={(e) => handleFieldChange(setQ1, e.target.value)}
                    className="w-full bg-brand-bg border border-brand-border rounded-xl p-2.5 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[70px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xxs font-bold text-brand-text block">2. Which videos drive highest watch time, engagement, and completion?</label>
                  <textarea
                    value={q2}
                    onChange={(e) => handleFieldChange(setQ2, e.target.value)}
                    className="w-full bg-brand-bg border border-brand-border rounded-xl p-2.5 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[70px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xxs font-bold text-brand-text block">3. Where viewers typically drop off and recurring patterns?</label>
                  <textarea
                    value={q3}
                    onChange={(e) => handleFieldChange(setQ3, e.target.value)}
                    className="w-full bg-brand-bg border border-brand-border rounded-xl p-2.5 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[70px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xxs font-bold text-brand-text block">4. Whether product integration feels natural or needs adjustment?</label>
                  <textarea
                    value={q4}
                    onChange={(e) => handleFieldChange(setQ4, e.target.value)}
                    className="w-full bg-brand-bg border border-brand-border rounded-xl p-2.5 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[70px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xxs font-bold text-brand-text block">5. Which creators, hooks, styles, captions deliver best results?</label>
                  <textarea
                    value={q5}
                    onChange={(e) => handleFieldChange(setQ5, e.target.value)}
                    className="w-full bg-brand-bg border border-brand-border rounded-xl p-2.5 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[70px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xxs font-bold text-brand-text block">6. Common patterns in lower-performing content?</label>
                  <textarea
                    value={q6}
                    onChange={(e) => handleFieldChange(setQ6, e.target.value)}
                    className="w-full bg-brand-bg border border-brand-border rounded-xl p-2.5 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[70px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xxs font-bold text-brand-text block">7. Platform-specific TikTok insights?</label>
                  <textarea
                    value={q7}
                    onChange={(e) => handleFieldChange(setQ7, e.target.value)}
                    className="w-full bg-brand-bg border border-brand-border rounded-xl p-2.5 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[70px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xxs font-bold text-brand-text block">8. Other observations/recommendations to improve content performance?</label>
                  <textarea
                    value={q8}
                    onChange={(e) => handleFieldChange(setQ8, e.target.value)}
                    className="w-full bg-brand-bg border border-brand-border rounded-xl p-2.5 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[70px]"
                  />
                </div>
              </div>
            </Card>
          </section>

          {/* 08. RECOMMENDATIONS */}
          <section id="recs" className="scroll-mt-6">
            <Card className="bg-brand-card border border-brand-border p-6 rounded-2xl space-y-6">
              <div className="border-b border-brand-border/60 pb-4 flex justify-between items-center">
                <div>
                  <h3 className="text-base font-extrabold text-brand-text uppercase tracking-wide">08 • Strategic Recommendations</h3>
                  <p className="text-xs text-brand-muted font-medium mt-1">Detailed action items for subsequent marketing execution.</p>
                </div>
                <Button 
                  onClick={handleAddRecommendation}
                  className="bg-brand-primary/10 hover:bg-brand-primary/20 text-brand-primary border border-brand-primary/30 font-bold text-xs py-1.5 px-3 rounded-lg flex items-center gap-1 shrink-0"
                >
                  <Plus size={14} /> Add Rec
                </Button>
              </div>

              {/* Editable Recommendation items */}
              <div className="space-y-4 pt-2">
                {recommendations.map((rec, idx) => (
                  <div key={idx} className="bg-brand-bg/50 border border-brand-border rounded-xl p-4 relative space-y-3">
                    <button 
                      onClick={() => handleRemoveRecommendation(idx)}
                      className="absolute top-4 right-4 text-rose-400 hover:text-rose-500 cursor-pointer p-1"
                      title="Remove Recommendation"
                    >
                      <Trash2 size={16} />
                    </button>
                    
                    <div className="space-y-1.5 pr-8">
                      <label className="text-[10px] uppercase font-bold text-brand-muted block">Rec Title</label>
                      <input
                        type="text"
                        value={rec.title}
                        onChange={(e) => handleUpdateRecommendation(idx, 'title', e.target.value)}
                        className="w-full bg-brand-bg border border-brand-border rounded-lg px-3 py-1.5 text-xs text-brand-text font-bold focus:outline-none focus:border-brand-primary"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-bold text-brand-muted block">Rec Body Text</label>
                      <textarea
                        value={rec.body}
                        onChange={(e) => handleUpdateRecommendation(idx, 'body', e.target.value)}
                        className="w-full bg-brand-bg border border-brand-border rounded-lg p-3 text-xs text-brand-text focus:outline-none focus:border-brand-primary min-h-[70px]"
                      />
                    </div>
                  </div>
                ))}

                {recommendations.length === 0 && (
                  <p className="text-xs text-brand-muted text-center py-6">
                    No recommendations specified. Click "Add Rec" to create one.
                  </p>
                )}
              </div>
            </Card>
          </section>

        </div>
      </div>

      {/* Floating Action Bar */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-brand-card/90 backdrop-blur-md border border-brand-border rounded-2xl py-3 px-6 shadow-2xl flex items-center gap-6 z-40 shrink-0">
        <span className="text-xxs font-bold text-brand-muted uppercase tracking-wider hidden sm:inline">Report Compiler Status</span>
        <div className="flex items-center gap-3">
          <Button 
            variant="secondary" 
            onClick={handleSaveDraft}
            isLoading={isSaving}
            className="border-brand-border bg-brand-card text-brand-text hover:bg-brand-bg font-extrabold text-xs inline-flex items-center gap-2 px-4 py-2"
          >
            <Save size={14} /> Save Draft
          </Button>

          <Button 
            onClick={handleGeneratePDF}
            isLoading={isCompiling}
            disabled={isCompiling}
            className="bg-brand-primary text-white hover:bg-brand-primary/95 font-extrabold text-xs inline-flex items-center gap-2 px-4 py-2 shadow-md animate-pulse"
          >
            <Download size={14} /> Generate & Download Final PDF
          </Button>
        </div>
      </div>

      {/* Interactive Report Download Progress Modal */}
      <ReportProgressModal
        isOpen={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        reportType="CAMPAIGN_PERFORMANCE"
        progress={downloadProgress}
        stage={downloadStage}
        elapsedSeconds={downloadElapsed}
        status={downloadStatus}
        errorMessage={downloadErrorMessage}
      />
    </div>
  );
}
