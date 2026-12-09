'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { 
  ChevronLeft, Save, Download, AlertTriangle, Sparkles, 
  Trash2, Plus, ArrowUpRight, BarChart3, Heart, MessageSquare, 
  TrendingUp, Users, Check
} from 'lucide-react';
import { ReportProgressModal } from '@/components/reports/ReportProgressModal';
import { Modal } from '@/components/ui/Modal';
import { Panel, PanelHeader, Pill, buttonClass, cx } from '@/components/ui/kit';
import { BASE_URL } from '@/lib/api';
import { useToastStore } from '@/stores/toastStore';
import { useAuthStore } from '@/stores/authStore';
import { useCampaignReport } from '@/hooks/queries/useCampaigns';
import { useUpdateReportPreview } from '@/hooks/mutations/useCampaignMutations';
import { useCompileReport } from '@/hooks/mutations/useReportMutations';
import { fetchReportStatus } from '@/hooks/queries/useReports';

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

const TEXTAREA = 'w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 text-xs text-[var(--text)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--accent)] resize-y';
const INPUT = 'h-9 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-xs text-[var(--text)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--accent)]';
const LABEL = 'mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]';

export default function ReportPreviewPage() {
  const { id } = useParams();
  const router = useRouter();
  const { addToast } = useToastStore();

  const reportId = Array.isArray(id) ? id[0] : id;
  const { data, isLoading } = useCampaignReport(reportId);
  const updateReportMutation = useUpdateReportPreview(reportId);
  const compileReportMutation = useCompileReport();
  const isSaving = updateReportMutation.isPending;

  const [isCompiling, setIsCompiling] = useState(false);
  const [isExitModalOpen, setIsExitModalOpen] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Interval cleanup reference to prevent leaks on unmount
  const activeIntervalsRef = useRef<NodeJS.Timeout[]>([]);
  const compileSessionIdRef = useRef(0);

  const handleCancelDownload = () => {
    compileSessionIdRef.current += 1;
    activeIntervalsRef.current.forEach(clearInterval);
    activeIntervalsRef.current = [];
    setIsCompiling(false);
    setDownloadModalOpen(false);
    addToast('Report download cancelled.', 'info');
  };
  useEffect(() => {
    return () => {
      activeIntervalsRef.current.forEach(clearInterval);
    };
  }, []);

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

  // Sync draft states when report preview data loads or refreshes
  useEffect(() => {
    if (!data) return;
    if (hasUnsavedChanges) return;
    const draft = data.draft || {};
    
    setExecutiveSummaryInsight(draft.executive_summary_insight || data.insight_executive_summary || '');
    setPlatformPerformanceInsight(draft.platform_performance_insight || data.insight_platform_performance || '');
    setSentimentAnalysisInsight(draft.sentiment_analysis_insight || data.insight_sentiment_analysis || '');
    setPositiveCommentsSummary(draft.positive_comments_summary || data.positive_comments_summary || '');
    setNegativeCommentsSummary(draft.negative_comments_summary || data.negative_comments_summary || '');
    setBrandMentionsInsight(draft.brand_mentions_insight || data.insight_brand_mentions || '');
    setBrandPositiveQualitative(draft.brand_positive_qualitative || data.brand_positive_qualitative || '');
    setBrandNegativeQualitative(draft.brand_negative_qualitative || data.brand_negative_qualitative || '');
    setCreatorPerformanceInsight(draft.creator_performance_insight || data.insight_creator_performance || '');
    setCreatorNativeVsCampaignInsight(draft.creator_native_vs_campaign_insight || data.insight_creator_native_vs_campaign || '');
    setCampaignIntelligenceInsight(draft.campaign_intelligence_insight || data.insight_campaign_intelligence || '');

    const qa = draft.campaign_intelligence_answers || data.campaign_intelligence || {};
    setQ1(qa.q1 || '');
    setQ2(qa.q2 || '');
    setQ3(qa.q3 || '');
    setQ4(qa.q4 || '');
    setQ5(qa.q5 || '');
    setQ6(qa.q6 || '');
    setQ7(qa.q7 || '');
    setQ8(qa.q8 || '');

    setRecommendations(draft.recommendations || data.recommendations || []);
    setHasUnsavedChanges(false);
  }, [data]);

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

  const handleSaveDraft = async () => {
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
        recommendations,
      };

      await updateReportMutation.mutateAsync(payload);
      addToast('Draft changes saved successfully.', 'success');
      setHasUnsavedChanges(false);
    } catch (err: any) {
      console.error(err);
      addToast('Failed to save draft changes.', 'error');
    }
  };

  // Compile PDF report
  const handleGeneratePDF = async () => {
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
        recommendations,
      };
      await updateReportMutation.mutateAsync(payload);
      setHasUnsavedChanges(false);
    } catch (err) {
      console.error('Failed to auto-save before generation:', err);
    }

    const sessionId = ++compileSessionIdRef.current;
    setIsCompiling(true);
    setDownloadProgress(8);
    setDownloadStage('Initiating PDF report compilation on server...');
    setDownloadElapsed(0);
    setDownloadStatus('compiling');
    setDownloadErrorMessage(undefined);
    setDownloadModalOpen(true);

    let seconds = 0;
    const timerInterval = setInterval(() => {
      if (sessionId !== compileSessionIdRef.current) {
        clearInterval(timerInterval);
        return;
      }
      seconds++;
      setDownloadElapsed(seconds);
      if (seconds === 2) {
        setDownloadProgress(28);
        setDownloadStage('Aggregating campaign metrics & audience benchmarks...');
      } else if (seconds === 4) {
        setDownloadProgress(52);
        setDownloadStage('Generating high-resolution analytics charts...');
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
    activeIntervalsRef.current.push(timerInterval);

    try {
      const reportResp = await compileReportMutation.mutateAsync({
        campaign_id: Number(id),
        report_type: 'CAMPAIGN_PERFORMANCE',
      });
      if (sessionId !== compileSessionIdRef.current) return;
      
      const reportId = reportResp.id;

      const checkStatus = async (): Promise<string> => {
        return new Promise((resolve, reject) => {
          let attempts = 0;
          let consecutiveErrors = 0;
          const maxAttempts = 180;
          const interval = setInterval(async () => {
            if (sessionId !== compileSessionIdRef.current) {
              clearInterval(interval);
              return;
            }
            attempts++;
            try {
              const statusData = await fetchReportStatus(reportId);
              if (sessionId !== compileSessionIdRef.current) {
                clearInterval(interval);
                return;
              }
              consecutiveErrors = 0;
              if (statusData.status === 'COMPLETED' || statusData.status === 'READY') {
                clearInterval(interval);
                activeIntervalsRef.current = activeIntervalsRef.current.filter((i) => i !== interval);
                resolve(statusData.file_path || '');
              } else if (statusData.status === 'FAILED' || attempts >= maxAttempts) {
                clearInterval(interval);
                activeIntervalsRef.current = activeIntervalsRef.current.filter((i) => i !== interval);
                reject(new Error('Compilation failed or timed out.'));
              }
            } catch (err) {
              if (sessionId !== compileSessionIdRef.current) {
                clearInterval(interval);
                return;
              }
              consecutiveErrors++;
              console.warn(`Transient polling hiccup (${consecutiveErrors}/5):`, err);
              if (consecutiveErrors >= 5) {
                clearInterval(interval);
                activeIntervalsRef.current = activeIntervalsRef.current.filter((i) => i !== interval);
                reject(err);
              }
            }
          }, 1200);
          activeIntervalsRef.current.push(interval);
        });
      };

      await checkStatus();
      if (sessionId !== compileSessionIdRef.current) return;
      clearInterval(timerInterval);
      activeIntervalsRef.current = activeIntervalsRef.current.filter((i) => i !== timerInterval);
      setDownloadProgress(100);
      setDownloadStage('PDF compiled successfully! Downloading file...');
      setDownloadStatus('ready');
      
      const currentToken = useAuthStore.getState().token || (typeof window !== 'undefined' ? localStorage.getItem('access_token') : null);
      try {
        const dlUrl = `${BASE_URL}/reports/${reportId}/download/`;
        const res = await fetch(dlUrl, {
          headers: currentToken ? { Authorization: `Bearer ${currentToken}` } : {},
        });
        if (sessionId !== compileSessionIdRef.current) return;
        if (!res.ok) {
          throw new Error(`Download failed with status ${res.status}`);
        }
        const blob = await res.blob();
        if (sessionId !== compileSessionIdRef.current) return;
        const blobUrl = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = `campaign_executive_report_${reportId}.pdf`;
        document.body.appendChild(link);
        link.click();
        window.URL.revokeObjectURL(blobUrl);
        document.body.removeChild(link);
      } catch (dlErr) {
        if (sessionId !== compileSessionIdRef.current) return;
        console.error('Download error:', dlErr);
        throw dlErr;
      }
      addToast('Campaign report compiled and downloaded successfully.', 'success');
      setTimeout(() => {
        if (sessionId === compileSessionIdRef.current) {
          setDownloadModalOpen(false);
        }
      }, 2200);
    } catch (err: any) {
      if (sessionId !== compileSessionIdRef.current) return;
      console.error(err);
      clearInterval(timerInterval);
      activeIntervalsRef.current.forEach(clearInterval);
      activeIntervalsRef.current = [];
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
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <div className="h-8 w-8 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
        <p className="text-sm text-[var(--muted)]">
          Preparing editable preview...
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl pb-24 space-y-6">
      {/* Header bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-[var(--line)] pb-5 gap-4">
        <div className="flex items-center gap-3">
          <button 
            type="button"
            onClick={() => {
              if (hasUnsavedChanges) {
                setIsExitModalOpen(true);
              } else {
                router.push(`/campaigns/${id}`);
              }
            }}
            className="w-9 h-9 rounded-xl bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--line)] flex items-center justify-center text-[var(--muted)] hover:text-[var(--text)] cursor-pointer transition-colors"
          >
            <ChevronLeft size={18} />
          </button>
          <div className="min-w-0 space-y-0.5">
            <h1 className="text-xl font-bold tracking-tight text-[var(--text)] flex flex-wrap items-center gap-2">
              Report Preview & Editor
              {hasUnsavedChanges && (
                <Pill tone="warn">Unsaved Edits</Pill>
              )}
            </h1>
            <p className="text-xs text-[var(--muted)] flex flex-wrap items-center gap-2">
              <span>{data?.campaign?.name}</span>
              <span>•</span>
              <span>Client: {data?.campaign?.brand?.name}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button 
            type="button"
            onClick={() => {
              if (hasUnsavedChanges) {
                addToast('Save or discard your draft edits before opening Slide Studio.', 'info');
                setIsExitModalOpen(true);
                return;
              }
              router.push(`/campaigns/${id}/slide-studio`);
            }}
            className={buttonClass({ variant: 'secondary', size: 'sm' })}
          >
            <Sparkles size={14} /> Customize Slides (.pptx)
          </button>

          <button 
            type="button"
            onClick={handleSaveDraft}
            disabled={isSaving}
            className={buttonClass({ variant: 'secondary', size: 'sm' })}
          >
            <Save size={14} /> Save Draft
          </button>

          <button 
            type="button"
            onClick={handleGeneratePDF}
            disabled={isCompiling}
            className={buttonClass({ variant: 'primary', size: 'sm' })}
          >
            <Download size={14} /> Generate PDF Report
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 relative">
        {/* Sticky Sidebar Navigation Column */}
        <div className="lg:col-span-1 h-full">
          <Panel className="sticky top-20 z-20 space-y-2.5 p-3.5 max-h-[calc(100vh-6.5rem)] flex flex-col">
            <div className="flex items-center justify-between px-1 pb-2 border-b border-[var(--line)] shrink-0">
              <h4 className="text-[10px] font-semibold text-[var(--muted)] uppercase tracking-wider">Sections</h4>
              <Pill tone="muted">8 Sections</Pill>
            </div>
            <div className="flex flex-row lg:flex-col overflow-x-auto lg:overflow-x-visible gap-1 flex-1 overflow-y-auto pr-0.5">
              {SECTIONS_LIST.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(s.id);
                    const el = document.getElementById(s.id);
                    if (el) {
                      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                  }}
                  className={cx(
                    'py-2 px-3 text-xs font-medium text-left rounded-xl transition-colors whitespace-nowrap shrink-0 flex items-center justify-between',
                    activeSection === s.id
                      ? 'bg-[var(--surface-hover)] text-[var(--text)] shadow-sm'
                      : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)]'
                  )}
                >
                  <span>{s.name}</span>
                  {activeSection === s.id && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
                  )}
                </button>
              ))}
            </div>
          </Panel>
        </div>

        {/* Dynamic Editor Panel */}
        <div className="lg:col-span-3 space-y-6">
          {/* 01. EXECUTIVE SUMMARY */}
          <section id="summary" className="scroll-mt-6">
            <Panel className="space-y-5">
              <PanelHeader
                title="01 • Executive Performance Summary"
                subtitle="Configure introduction overview and section qualitative insight."
              />

              <div className="space-y-1.5">
                <label className={LABEL}>Campaign Health Summary</label>
                <textarea
                  value={executiveSummaryInsight}
                  onChange={(e) => handleFieldChange(setExecutiveSummaryInsight, e.target.value)}
                  className={cx(TEXTAREA, 'min-h-[100px]')}
                  placeholder="Enter high-level summary..."
                />
              </div>

              <div>
                <label className={LABEL}>Gross Metrics (Preview)</label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {[
                    { label: 'Total Posts', val: data?.total_posts, sub: 'tracked uploads' },
                    { label: 'Organic Reach', val: data?.total_followers_fmt, sub: 'followers pool' },
                    { label: 'Total Views', val: data?.total_views_fmt, sub: 'video impressions' },
                    { label: 'Engagement Rate', val: data?.engagement_rate_str, sub: 'resonance rate (CR)' },
                    { label: 'Audience Activeness', val: data?.audience_activeness_str, sub: 'views per follower' },
                    { label: 'Net Sentiment', val: data?.net_sentiment_str, sub: 'positive affinity' },
                  ].map((card, idx) => (
                    <div key={idx} className="bg-[var(--surface-hover)] border border-[var(--line)] rounded-xl p-3 text-center">
                      <span className="text-[10px] font-medium text-[var(--muted)] block uppercase tracking-wider">{card.label}</span>
                      <span className="text-base font-bold text-[var(--text)] block mt-1 mb-0.5">{card.val}</span>
                      <span className="text-[10px] text-[var(--accent-text)] block">{card.sub}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Panel>
          </section>

          {/* 02. PLATFORM PERFORMANCE */}
          <section id="platforms" className="scroll-mt-6">
            <Panel className="space-y-5">
              <PanelHeader
                title="02 • Platform Performance"
                subtitle="Comparative metrics and engagement velocity over time."
              />

              <div className="space-y-1.5">
                <label className={LABEL}>Platform Performance Insight</label>
                <textarea
                  value={platformPerformanceInsight}
                  onChange={(e) => handleFieldChange(setPlatformPerformanceInsight, e.target.value)}
                  className={cx(TEXTAREA, 'min-h-[90px]')}
                  placeholder="Enter platform metrics analysis..."
                />
              </div>

              <div>
                <label className={LABEL}>Platform Metrics (Read-only)</label>
                <div className="border border-[var(--line)] rounded-xl overflow-x-auto">
                  <table className="w-full min-w-[460px] text-left text-xs border-collapse">
                    <thead className="bg-[var(--surface-hover)] text-[var(--muted)] uppercase font-semibold text-[10px] border-b border-[var(--line)]">
                      <tr>
                        <th className="p-2.5">Platform</th>
                        <th className="p-2.5 text-center">Posts</th>
                        <th className="p-2.5 text-right">Views</th>
                        <th className="p-2.5 text-right">Engagement</th>
                        <th className="p-2.5 text-right">ER</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)] text-[var(--text)]">
                      {data?.platform_data?.map((p: any, idx: number) => (
                        <tr key={idx} className="hover:bg-[var(--surface-hover)] transition-colors">
                          <td className="p-2.5 font-medium">{p.platform_name}</td>
                          <td className="p-2.5 text-center">{p.posts_count}</td>
                          <td className="p-2.5 text-right font-mono">{p.views_fmt}</td>
                          <td className="p-2.5 text-right font-mono">{p.engagement_fmt}</td>
                          <td className="p-2.5 text-right text-[var(--accent-text)] font-semibold font-mono">{p.engagement_rate_str}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {data?.charts?.engagement_velocity && (
                <div className="bg-[var(--surface-hover)] border border-[var(--line)] rounded-xl p-4 text-center">
                  <span className="text-[10px] font-semibold text-[var(--muted)] uppercase tracking-wider block mb-2">Engagement Velocity Chart</span>
                  <img src={`data:image/png;base64,${data.charts.engagement_velocity}`} alt="Timeline chart" className="max-h-[180px] mx-auto rounded-lg" />
                </div>
              )}
            </Panel>
          </section>

          {/* 03. SENTIMENT ANALYSIS */}
          <section id="sentiment" className="scroll-mt-6">
            <Panel className="space-y-5">
              <PanelHeader
                title="03 • Sentiment Analysis"
                subtitle="NLP analysis of comment stream and emotional summaries."
              />

              <div className="space-y-1.5">
                <label className={LABEL}>Sentiment Section Insight</label>
                <textarea
                  value={sentimentAnalysisInsight}
                  onChange={(e) => handleFieldChange(setSentimentAnalysisInsight, e.target.value)}
                  className={cx(TEXTAREA, 'min-h-[90px]')}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className={LABEL}><span className="text-[var(--pos)]">●</span> Positive Comment Themes</label>
                  <textarea
                    value={positiveCommentsSummary}
                    onChange={(e) => handleFieldChange(setPositiveCommentsSummary, e.target.value)}
                    className={cx(TEXTAREA, 'min-h-[110px]')}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className={LABEL}><span className="text-[var(--neg)]">●</span> Negative Comment Themes</label>
                  <textarea
                    value={negativeCommentsSummary}
                    onChange={(e) => handleFieldChange(setNegativeCommentsSummary, e.target.value)}
                    className={cx(TEXTAREA, 'min-h-[110px]')}
                  />
                </div>
              </div>

              {data?.charts?.sentiment_donut && (
                <div className="bg-[var(--surface-hover)] border border-[var(--line)] rounded-xl p-4 text-center">
                  <span className="text-[10px] font-semibold text-[var(--muted)] uppercase tracking-wider block mb-2">Donut Chart Preview</span>
                  <img src={`data:image/png;base64,${data.charts.sentiment_donut}`} alt="Donut chart" className="max-h-[180px] mx-auto rounded-lg" />
                </div>
              )}
            </Panel>
          </section>

          {/* 04. CAMPAIGN BRAND MENTIONS */}
          <section id="brand" className="scroll-mt-6">
            <Panel className="space-y-5">
              <PanelHeader
                title="04 • Campaign Brand Mentions"
                subtitle="Analysis of direct brand name mentions in user feedback."
              />

              <div className="space-y-1.5">
                <label className={LABEL}>Mentions Section Insight</label>
                <textarea
                  value={brandMentionsInsight}
                  onChange={(e) => handleFieldChange(setBrandMentionsInsight, e.target.value)}
                  className={cx(TEXTAREA, 'min-h-[90px]')}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className={LABEL}>Positive Brand Perception</label>
                  <textarea
                    value={brandPositiveQualitative}
                    onChange={(e) => handleFieldChange(setBrandPositiveQualitative, e.target.value)}
                    className={cx(TEXTAREA, 'min-h-[90px]')}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className={LABEL}>Negative Brand Friction</label>
                  <textarea
                    value={brandNegativeQualitative}
                    onChange={(e) => handleFieldChange(setBrandNegativeQualitative, e.target.value)}
                    className={cx(TEXTAREA, 'min-h-[90px]')}
                  />
                </div>
              </div>
            </Panel>
          </section>

          {/* 05. CREATOR PERFORMANCE */}
          <section id="creators" className="scroll-mt-6">
            <Panel className="space-y-5">
              <PanelHeader
                title="05 • Creator Performance"
                subtitle="Creator rankings, output breakdown, and resonance score comparison."
              />

              <div className="space-y-1.5">
                <label className={LABEL}>Creator Performance Insight</label>
                <textarea
                  value={creatorPerformanceInsight}
                  onChange={(e) => handleFieldChange(setCreatorPerformanceInsight, e.target.value)}
                  className={cx(TEXTAREA, 'min-h-[90px]')}
                />
              </div>

              <div>
                <label className={LABEL}>Lineup Detailed Metrics (Read-only)</label>
                <div className="border border-[var(--line)] rounded-xl overflow-hidden overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse min-w-[650px]">
                    <thead className="bg-[var(--surface-hover)] text-[var(--muted)] uppercase font-semibold text-[10px] border-b border-[var(--line)]">
                      <tr>
                        <th className="p-2.5">Creator</th>
                        <th className="p-2.5 text-right">Posts</th>
                        <th className="p-2.5 text-right">Views</th>
                        <th className="p-2.5 text-right">Engagement</th>
                        <th className="p-2.5 text-right">ER</th>
                        <th className="p-2.5 text-right">Activeness</th>
                        <th className="p-2.5 text-right">Resonance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)] text-[var(--text)]">
                      {data?.influencers?.map((inf: any, idx: number) => (
                        <tr key={idx} className="hover:bg-[var(--surface-hover)] transition-colors">
                          <td className="p-2.5 font-medium">{inf.name}</td>
                          <td className="p-2.5 text-right font-mono">{inf.posts_count}</td>
                          <td className="p-2.5 text-right font-mono">{inf.views_fmt}</td>
                          <td className="p-2.5 text-right font-mono">{inf.engagement_fmt}</td>
                          <td className="p-2.5 text-right font-mono">{inf.engagement_rate_str}</td>
                          <td className="p-2.5 text-right font-mono">{inf.audience_activeness_str}</td>
                          <td className="p-2.5 text-right font-mono text-[var(--accent-text)] font-semibold">{inf.resonance_efficiency_str}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </Panel>
          </section>

          {/* 06. NATIVE COMPARISON */}
          <section id="benchmarks" className="scroll-mt-6">
            <Panel className="space-y-5">
              <PanelHeader
                title="06 • Creator Insights (Native vs Campaign)"
                subtitle="Sponsored integration vs organic non-sponsored historical benchmarks."
              />

              <div className="space-y-1.5">
                <label className={LABEL}>Native vs. Campaign Insight</label>
                <textarea
                  value={creatorNativeVsCampaignInsight}
                  onChange={(e) => handleFieldChange(setCreatorNativeVsCampaignInsight, e.target.value)}
                  className={cx(TEXTAREA, 'min-h-[90px]')}
                />
              </div>

              {data?.charts?.native_vs_campaign && (
                <div className="bg-[var(--surface-hover)] border border-[var(--line)] rounded-xl p-4 text-center">
                  <span className="text-[10px] font-semibold text-[var(--muted)] uppercase tracking-wider block mb-2">Grouped Comparison Chart Preview</span>
                  <img src={`data:image/png;base64,${data.charts.native_vs_campaign}`} alt="Native vs Campaign chart" className="max-h-[200px] mx-auto rounded-lg" />
                </div>
              )}
            </Panel>
          </section>

          {/* 07. CAMPAIGN INTELLIGENCE */}
          <section id="intelligence" className="scroll-mt-6">
            <Panel className="space-y-5">
              <PanelHeader
                title="07 • Campaign Intelligence (Strategic Q&A)"
                subtitle="Deep qualitative strategic insights answering critical campaign questions."
              />

              <div className="space-y-1.5">
                <label className={LABEL}>Intelligence Section Insight Override</label>
                <textarea
                  value={campaignIntelligenceInsight}
                  onChange={(e) => handleFieldChange(setCampaignIntelligenceInsight, e.target.value)}
                  className={cx(TEXTAREA, 'min-h-[70px]')}
                />
              </div>

              {/* 8 Questions */}
              <div className="space-y-3.5 pt-1">
                {[
                  { q: '1. Which content formats are performing best (tutorials, lifestyle, storytelling)?', val: q1, set: setQ1 },
                  { q: '2. Which videos drive highest watch time, engagement, and completion?', val: q2, set: setQ2 },
                  { q: '3. Where viewers typically drop off and recurring patterns?', val: q3, set: setQ3 },
                  { q: '4. Whether product integration feels natural or needs adjustment?', val: q4, set: setQ4 },
                  { q: '5. Which creators, hooks, styles, captions deliver best results?', val: q5, set: setQ5 },
                  { q: '6. Common patterns in lower-performing content?', val: q6, set: setQ6 },
                  { q: '7. Platform-specific TikTok insights?', val: q7, set: setQ7 },
                  { q: '8. Other observations/recommendations to improve content performance?', val: q8, set: setQ8 },
                ].map((item, idx) => (
                  <div key={idx} className="space-y-1">
                    <label className="text-xs font-medium text-[var(--text)] block">{item.q}</label>
                    <textarea
                      value={item.val}
                      onChange={(e) => handleFieldChange(item.set, e.target.value)}
                      className={cx(TEXTAREA, 'min-h-[65px]')}
                    />
                  </div>
                ))}
              </div>
            </Panel>
          </section>

          {/* 08. RECOMMENDATIONS */}
          <section id="recs" className="scroll-mt-6">
            <Panel className="space-y-5">
              <div className="border-b border-[var(--line)] pb-4 flex justify-between items-center">
                <div>
                  <h3 className="text-base font-semibold text-[var(--text)]">08 • Strategic Recommendations</h3>
                  <p className="text-xs text-[var(--muted)] mt-0.5">Detailed action items for subsequent marketing execution.</p>
                </div>
                <button 
                  type="button"
                  onClick={handleAddRecommendation}
                  className={buttonClass({ variant: 'secondary', size: 'sm' })}
                >
                  <Plus size={14} /> Add Rec
                </button>
              </div>

              <div className="space-y-3 pt-1">
                {recommendations.map((rec, idx) => (
                  <div key={idx} className="bg-[var(--surface-hover)] border border-[var(--line)] rounded-xl p-3.5 relative space-y-2.5">
                    <button 
                      type="button"
                      onClick={() => handleRemoveRecommendation(idx)}
                      className="absolute top-3 right-3 text-[var(--muted)] hover:text-[var(--neg)] cursor-pointer p-1 transition-colors"
                      title="Remove Recommendation"
                    >
                      <Trash2 size={15} />
                    </button>
                    
                    <div className="space-y-1 pr-7">
                      <label className="text-[10px] uppercase font-semibold text-[var(--muted)] block">Rec Title</label>
                      <input
                        type="text"
                        value={rec.title}
                        onChange={(e) => handleUpdateRecommendation(idx, 'title', e.target.value)}
                        className={INPUT}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-semibold text-[var(--muted)] block">Rec Body Text</label>
                      <textarea
                        value={rec.body}
                        onChange={(e) => handleUpdateRecommendation(idx, 'body', e.target.value)}
                        className={cx(TEXTAREA, 'min-h-[70px]')}
                      />
                    </div>
                  </div>
                ))}

                {recommendations.length === 0 && (
                  <p className="text-xs text-[var(--muted)] text-center py-6">
                    No recommendations specified. Click &ldquo;Add Rec&rdquo; to create one.
                  </p>
                )}
              </div>
            </Panel>
          </section>
        </div>
      </div>

      {/* Floating Action Bar */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-[var(--surface)] border border-[var(--line)] rounded-2xl py-2.5 px-5 shadow-[var(--shadow-xl)] flex items-center gap-4 z-40 shrink-0">
        <span className="text-xs text-[var(--muted)] hidden sm:inline">Report Compiler</span>
        <div className="flex items-center gap-2.5">
          <button 
            type="button"
            onClick={() => router.push(`/campaigns/${id}/slide-studio`)}
            className={buttonClass({ variant: 'secondary', size: 'sm' })}
          >
            <Sparkles size={14} /> Customize Slides (.pptx)
          </button>

          <button 
            type="button"
            onClick={handleSaveDraft}
            disabled={isSaving}
            className={buttonClass({ variant: 'secondary', size: 'sm' })}
          >
            <Save size={14} /> Save Draft
          </button>

          <button 
            type="button"
            onClick={handleGeneratePDF}
            disabled={isCompiling}
            className={buttonClass({ variant: 'primary', size: 'sm' })}
          >
            <Download size={14} /> Generate & Download PDF
          </button>
        </div>
      </div>

      {/* Interactive Report Download Progress Modal */}
      <ReportProgressModal
        isOpen={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        onCancel={handleCancelDownload}
        reportType="CAMPAIGN_PERFORMANCE"
        progress={downloadProgress}
        stage={downloadStage}
        elapsedSeconds={downloadElapsed}
        status={downloadStatus}
        errorMessage={downloadErrorMessage}
      />

      {/* Unsaved Changes Confirmation Modal */}
      {isExitModalOpen && (
        <Modal isOpen={isExitModalOpen} onClose={() => setIsExitModalOpen(false)} title="Unsaved report changes">
          <div className="space-y-4">
            <p className="text-sm text-[var(--muted)] leading-relaxed">
              You have unsaved draft edits in this report. If you exit now, any modifications made since your last save will be discarded.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setIsExitModalOpen(false)} className={buttonClass()}>
                Keep editing
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsExitModalOpen(false);
                  addToast('Unsaved report draft edits discarded.', 'info');
                  router.push(`/campaigns/${id}`);
                }}
                className={buttonClass({ variant: 'danger' })}
              >
                Discard & exit
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
