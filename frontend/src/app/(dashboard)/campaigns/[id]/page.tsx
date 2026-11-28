'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { 
  ChevronLeft, 
  PlusCircle, 
  Calendar, 
  Wallet, 
  ExternalLink, 
  TrendingUp, 
  Download, 
  AlertTriangle, 
  Play, 
  Square, 
  Activity, 
  MessageSquare, 
  CheckCircle2, 
  Clock, 
  RefreshCw, 
  Layers, 
  BarChart3, 
  Users,
  FileText,
  Sparkles,
  ShieldCheck,
  Zap,
  Eye,
  Heart,
  Share2,
  MoreHorizontal,
  Copy,
  Pause
} from 'lucide-react';
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { Card } from '@/components/ui/Card';
import { Pill } from '@/components/ui/kit';
import { ChartWrapper } from '@/components/charts/ChartWrapper';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ReportProgressModal } from '@/components/reports/ReportProgressModal';
import { SentimentGauge } from '@/components/sentiment/SentimentGauge';
import { api, BASE_URL } from '@/lib/api';
import { useToastStore } from '@/stores/toastStore';
import { 
  Campaign, 
  TrackedPost, 
  Influencer, 
  CampaignInfluencer,
  CampaignComment,
  CampaignAnalyticsData 
} from '@/lib/types';
import { useAuthStore } from '@/stores/authStore';

const SENTIMENT_COLORS = ['#2e8f55', '#4f7fe0', '#d0432f'];
const ENGAGEMENT_COLORS = ['#8B5CF6', '#A78BFA', '#10B981', '#3B82F6'];

const chartTooltipStyle = {
  contentStyle: {
    backgroundColor: 'var(--surface)',
    border: '1px solid var(--line)',
    borderRadius: '12px',
    fontSize: '12px',
    color: 'var(--text)',
    boxShadow: 'var(--shadow-lg)',
  },
  itemStyle: { color: 'var(--text)' },
  labelStyle: { color: 'var(--muted)', fontWeight: 500 },
};

export default function CampaignDetail() {
  const { id } = useParams();
  const router = useRouter();
  const { token, activeWorkspace } = useAuthStore();
  const { addToast } = useToastStore();

  const [activeTab, setActiveTab] = useState<'proposal' | 'execution' | 'analytics'>('execution');
  const [hasSetDefaultTab, setHasSetDefaultTab] = useState(false);

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [workspaceInfluencers, setWorkspaceInfluencers] = useState<Influencer[]>([]);
  const [recentComments, setRecentComments] = useState<CampaignComment[]>([]);
  const [analyticsData, setAnalyticsData] = useState<CampaignAnalyticsData | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [isCompilingReport, setIsCompilingReport] = useState(false);

  // Combobox filters
  const [postTrackingFilter, setPostTrackingFilter] = useState('all');
  const [contentLevelFilter, setContentLevelFilter] = useState('all');
  const [sentimentLevelFilter, setSentimentLevelFilter] = useState('all');
  const [creatorPerformanceFilter, setCreatorPerformanceFilter] = useState('all');

  // Sentiment comments modal state
  const [sentimentModalOpen, setSentimentModalOpen] = useState(false);
  const [sentimentModalInfluencerId, setSentimentModalInfluencerId] = useState<string>('all');
  const [sentimentModalType, setSentimentModalType] = useState<'POS' | 'NEG'>('POS');
  const [sentimentModalComments, setSentimentModalComments] = useState<Record<string, any[]>>({ IG: [], TT: [], X: [] });
  const [isLoadingSentimentModalComments, setIsLoadingSentimentModalComments] = useState(false);

  const openSentimentModal = async (influencerId: string, sentiment: 'POS' | 'NEG') => {
    setSentimentModalInfluencerId(influencerId);
    setSentimentModalType(sentiment);
    setSentimentModalOpen(true);
    setIsLoadingSentimentModalComments(true);
    try {
      const data = await api.get<any>(`/campaigns/${id}/influencer_sentiment_comments/`, {
        params: { influencer_id: influencerId, sentiment }
      });
      setSentimentModalComments(data || { IG: [], TT: [], X: [] });
    } catch (err) {
      console.error('Failed to load sentiment comments:', err);
      setSentimentModalComments({ IG: [], TT: [], X: [] });
    } finally {
      setIsLoadingSentimentModalComments(false);
    }
  };

  // Link capture modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isStopConfirmOpen, setIsStopConfirmOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [campaignInfId, setCampaignInfId] = useState('');
  const [postUrl, setPostUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Comparison benchmark modal state
  const [selectedPostIdForCompare, setSelectedPostIdForCompare] = useState<number | null>(null);
  const [comparisonData, setComparisonData] = useState<any | null>(null);
  const [isLoadingCompare, setIsLoadingCompare] = useState(false);

  // LLM Insights States
  const [llmSummary, setLlmSummary] = useState('');
  const [llmPublicOpinion, setLlmPublicOpinion] = useState('');
  const [llmPrediction, setLlmPrediction] = useState('');
  const [llmTopPositive, setLlmTopPositive] = useState<{ author: string; text: string }[]>([]);
  const [llmTopNegative, setLlmTopNegative] = useState<{ author: string; text: string }[]>([]);
  const [llmPositiveKeywords, setLlmPositiveKeywords] = useState('');
  const [llmNegativeKeywords, setLlmNegativeKeywords] = useState('');
  const [llmCreatorsAnalysis, setLlmCreatorsAnalysis] = useState<{ name: string; qualitative_sentiment: string }[]>([]);
  const [selectedLlmInfluencerId, setSelectedLlmInfluencerId] = useState<number | null>(null);
  const [isGeneratingInsights, setIsGeneratingInsights] = useState(false);
  const [isSavingInsights, setIsSavingInsights] = useState(false);

  // LLM Execution Insights States
  const [execLlmSummary, setExecLlmSummary] = useState('');
  const [execLlmPublicOpinion, setExecLlmPublicOpinion] = useState('');
  const [execLlmNextSteps, setExecLlmNextSteps] = useState('');
  const [execLlmPositiveKeywords, setExecLlmPositiveKeywords] = useState('');
  const [execLlmNegativeKeywords, setExecLlmNegativeKeywords] = useState('');
  const [selectedExecLlmInfluencerId, setSelectedExecLlmInfluencerId] = useState<number | null>(null);
  const [isGeneratingExecInsights, setIsGeneratingExecInsights] = useState(false);
  const [isSavingExecInsights, setIsSavingExecInsights] = useState(false);

  // Report Download Progress Modal State
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadStage, setDownloadStage] = useState('Initializing compilation...');
  const [downloadElapsed, setDownloadElapsed] = useState(0);
  const [downloadStatus, setDownloadStatus] = useState<'compiling' | 'ready' | 'failed'>('compiling');
  const [downloadReportType, setDownloadReportType] = useState('CAMPAIGN_PERFORMANCE');
  const [downloadErrorMessage, setDownloadErrorMessage] = useState<string | undefined>(undefined);

  const currencySymbol = {
    'NGN': '₦',
    'USD': '$',
    'GBP': '£',
    'EUR': '€',
    'ZAR': 'R'
  }[campaign?.currency || 'NGN'] || '₦';

  const loadCampaign = async () => {
    try {
      setIsLoading(true);
      const data = await api.get<Campaign>(`/campaigns/${id}/`);
      setCampaign(data);

      setLlmCreatorsAnalysis(data.llm_creators_analysis || []);

      if (!hasSetDefaultTab) {
        if (data.status === 'PROPOSAL' || data.status === 'DRAFT') {
          setActiveTab('proposal');
        } else {
          setActiveTab('execution');
        }
        setHasSetDefaultTab(true);
      }

      const wsId = data.workspace || activeWorkspace?.id;
      if (wsId) {
        try {
          const infs = await api.get<any>('/influencers/global-catalog/', {
            params: { workspace_id: wsId },
            suppressPaywall: true,
          });
          setWorkspaceInfluencers(Array.isArray(infs) ? infs : (infs.results || []));
        } catch (e) {
          try {
            const wsInfs = await api.get<any>('/influencers/', { params: { workspace_id: wsId } });
            setWorkspaceInfluencers(Array.isArray(wsInfs) ? wsInfs : (wsInfs.results || []));
          } catch (fallbackErr) {
            console.error('Failed to load creators:', fallbackErr);
          }
        }
      }

      try {
        const comments = await api.get<CampaignComment[]>(`/campaigns/${id}/recent_comments/`);
        setRecentComments(comments);
      } catch (e) {
        console.error('Failed to load recent comments:', e);
      }
    } catch (err) {
      console.error('Failed to load campaign:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const loadCampaignAnalytics = async () => {
    try {
      setIsLoadingAnalytics(true);
      const data = await api.get<CampaignAnalyticsData>(`/campaigns/${id}/analytics/`);
      setAnalyticsData(data);
    } catch (err) {
      console.error('Failed to load campaign analytics:', err);
    } finally {
      setIsLoadingAnalytics(false);
    }
  };

  useEffect(() => {
    if (!campaign) return;
    
    if (selectedLlmInfluencerId === null) {
      setLlmSummary(campaign.llm_summary || '');
      setLlmPublicOpinion(campaign.llm_public_opinion || '');
      setLlmPrediction(campaign.llm_prediction || '');
      setLlmTopPositive(campaign.llm_top_positive_comments || []);
      setLlmTopNegative(campaign.llm_top_negative_comments || []);
      setLlmPositiveKeywords(Array.isArray(campaign.llm_positive_keywords) ? campaign.llm_positive_keywords.join(', ') : '');
      setLlmNegativeKeywords(Array.isArray(campaign.llm_negative_keywords) ? campaign.llm_negative_keywords.join(', ') : '');
    } else {
      const currentCi = campaign.campaign_influencers.find((ci: any) => ci.id === selectedLlmInfluencerId);
      if (currentCi) {
        setLlmSummary(currentCi.llm_summary || '');
        setLlmPublicOpinion(currentCi.llm_public_opinion || '');
        setLlmPrediction(currentCi.llm_prediction || '');
        setLlmTopPositive(currentCi.llm_top_positive_comments || []);
        setLlmTopNegative(currentCi.llm_top_negative_comments || []);
        setLlmPositiveKeywords(Array.isArray(currentCi.llm_positive_keywords) ? currentCi.llm_positive_keywords.join(', ') : '');
        setLlmNegativeKeywords(Array.isArray(currentCi.llm_negative_keywords) ? currentCi.llm_negative_keywords.join(', ') : '');
      }
    }
  }, [selectedLlmInfluencerId, campaign]);

  useEffect(() => {
    if (!campaign) return;
    
    if (selectedExecLlmInfluencerId === null) {
      setExecLlmSummary(campaign.execution_llm_summary || '');
      setExecLlmPublicOpinion(campaign.execution_llm_public_opinion || '');
      setExecLlmNextSteps(campaign.execution_llm_next_steps || '');
      setExecLlmPositiveKeywords(Array.isArray(campaign.execution_llm_positive_keywords) ? campaign.execution_llm_positive_keywords.join(', ') : '');
      setExecLlmNegativeKeywords(Array.isArray(campaign.execution_llm_negative_keywords) ? campaign.execution_llm_negative_keywords.join(', ') : '');
    } else {
      const currentCi = campaign.campaign_influencers.find((ci: any) => ci.id === selectedExecLlmInfluencerId);
      if (currentCi) {
        setExecLlmSummary(currentCi.execution_llm_summary || '');
        setExecLlmPublicOpinion(currentCi.execution_llm_public_opinion || '');
        setExecLlmNextSteps(currentCi.execution_llm_next_steps || '');
        setExecLlmPositiveKeywords(Array.isArray(currentCi.execution_llm_positive_keywords) ? currentCi.execution_llm_positive_keywords.join(', ') : '');
        setExecLlmNegativeKeywords(Array.isArray(currentCi.execution_llm_negative_keywords) ? currentCi.execution_llm_negative_keywords.join(', ') : '');
      }
    }
  }, [selectedExecLlmInfluencerId, campaign]);

  useEffect(() => {
    loadCampaign();
  }, [id, activeWorkspace?.id]);

  useEffect(() => {
    if (activeTab === 'analytics') {
      loadCampaignAnalytics();
    }
  }, [activeTab, id]);

  const creatorOptions = useMemo(() => {
    const assignedIds = new Set<number>();
    const assignedGlobalIds = new Set<number>();
    const options: { 
      id: string; 
      name: string; 
      isAssigned: boolean; 
      campaignInfId?: number; 
      influencerId?: number;
      globalInfluencerId?: number;
    }[] = [];

    const currencySymbol = {
      'NGN': '₦',
      'USD': '$',
      'GBP': '£',
      'EUR': '€',
      'ZAR': 'R'
    }[campaign?.currency || 'NGN'] || '₦';

    if (campaign && campaign.campaign_influencers) {
      campaign.campaign_influencers.forEach(ci => {
        if (ci && ci.influencer) {
          assignedIds.add(ci.influencer.id);
          if ((ci.influencer as any).global_influencer_id) {
            assignedGlobalIds.add((ci.influencer as any).global_influencer_id);
          }
          options.push({
            id: `ci_${ci.id}`,
            name: `${ci.influencer.display_name} (Assigned - fee: ${currencySymbol}${ci.fee})`,
            isAssigned: true,
            campaignInfId: ci.id
          });
        }
      });
    }

    workspaceInfluencers.forEach((inf: any) => {
      const wsInfId = inf.workspace_influencer_id ?? null;
      const isGlobalItem = 'is_in_workspace' in inf;
      if (isGlobalItem) {
        if (!assignedGlobalIds.has(inf.id) && !(wsInfId && assignedIds.has(wsInfId))) {
          options.push({
            id: `gl_${inf.id}`,
            name: `${inf.display_name} (Global Catalog - Assign & capture)`,
            isAssigned: false,
            globalInfluencerId: inf.id,
          });
        }
      } else if (!assignedIds.has(inf.id)) {
        options.push({
          id: `inf_${inf.id}`,
          name: `${inf.display_name} (Roster - Assign & capture)`,
          isAssigned: false,
          influencerId: inf.id
        });
      }
    });

    return options;
  }, [campaign, workspaceInfluencers]);

  useEffect(() => {
    if (isModalOpen && !campaignInfId && creatorOptions.length > 0) {
      setCampaignInfId(creatorOptions[0].id);
    }
  }, [isModalOpen, creatorOptions]);

  useEffect(() => {
    async function loadComparison() {
      if (!selectedPostIdForCompare) return;
      try {
        setIsLoadingCompare(true);
        const data = await api.get<any>(`/campaigns/compare-post/${selectedPostIdForCompare}/`);
        setComparisonData(data);
      } catch (err: any) {
        console.error('Failed to load comparison benchmarks:', err);
        setComparisonData(null);
        addToast(err?.message || 'Failed to load comparison benchmarks for this post.', 'error');
      } finally {
        setIsLoadingCompare(false);
      }
    }
    loadComparison();
  }, [selectedPostIdForCompare]);

  // Approve Proposal to transition to Execution stage
  const handleApproveProposal = async () => {
    if (!campaign) return;
    try {
      setIsApproving(true);
      await api.post(`/campaigns/${id}/approve/`, {});
      await loadCampaign();
      setActiveTab('execution');
      addToast("Proposal approved successfully! Campaign is now active.", 'success');
    } catch (err: any) {
      addToast(err.message || "Failed to approve proposal and transition stage.", 'error');
    } finally {
      setIsApproving(false);
    }
  };

  // Toggle Stop / Restart campaign
  const handleToggleCampaignStatus = async () => {
    if (!campaign) return;
    if (campaign.status === 'ACTIVE') {
      setIsStopConfirmOpen(true);
    } else {
      try {
        setIsTogglingStatus(true);
        await api.post(`/campaigns/${id}/restart/`, {});
        await loadCampaign();
        if (activeTab === 'analytics') await loadCampaignAnalytics();
      } catch (err) {
        console.error('Failed restarting campaign:', err);
      } finally {
        setIsTogglingStatus(false);
      }
    }
  };

  const executeStopCampaign = async () => {
    if (!campaign) return;
    try {
      setIsTogglingStatus(true);
      setIsStopConfirmOpen(false);
      await api.post(`/campaigns/${id}/stop/`, {});
      await loadCampaign();
      if (activeTab === 'analytics') await loadCampaignAnalytics();
    } catch (err) {
      console.error('Failed stopping campaign:', err);
    } finally {
      setIsTogglingStatus(false);
    }
  };

  const handleCaptureLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignInfId) {
      setErrorMsg('Please select a creator.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      let targetCampaignInfId: number;
      const selected = creatorOptions.find(o => o.id === campaignInfId);
      if (!selected) throw new Error('Please select a valid creator.');

      if (selected.isAssigned && selected.campaignInfId) {
        targetCampaignInfId = selected.campaignInfId;
      } else if (selected.globalInfluencerId) {
        const added = await api.post<CampaignInfluencer>(`/campaigns/${id}/add_influencer/`, {
          global_influencer_id: selected.globalInfluencerId,
          fee: 0.0
        });
        targetCampaignInfId = added.id;
      } else if (selected.influencerId) {
        const added = await api.post<CampaignInfluencer>(`/campaigns/${id}/add_influencer/`, {
          influencer_id: selected.influencerId,
          fee: 0.0
        });
        targetCampaignInfId = added.id;
      } else {
        throw new Error('Invalid creator selected.');
      }

      await api.post(`/campaigns/${id}/capture_link/`, {
        campaign_influencer_id: targetCampaignInfId,
        post_url: postUrl.trim()
      });

      setPostUrl('');
      setCampaignInfId('');
      setIsModalOpen(false);
      await loadCampaign();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to capture post URL.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGenerateLLMInsights = async () => {
    setIsGeneratingInsights(true);
    try {
      const data = await api.post<Campaign>(`/campaigns/${id}/generate_insights/`, {});
      setCampaign(data);
      setLlmCreatorsAnalysis(data.llm_creators_analysis || []);
      addToast('AI qualitative insights generated successfully!', 'success');
    } catch (err) {
      console.error('Failed to generate insights:', err);
      addToast('Failed to generate AI insights.', 'error');
    } finally {
      setIsGeneratingInsights(false);
    }
  };

  const handleSaveLLMInsights = async () => {
    setIsSavingInsights(true);
    try {
      const posKeys = llmPositiveKeywords.split(',').map(s => s.trim()).filter(Boolean);
      const negKeys = llmNegativeKeywords.split(',').map(s => s.trim()).filter(Boolean);
      
      let data;
      if (selectedLlmInfluencerId === null) {
        data = await api.patch<Campaign>(`/campaigns/${id}/`, {
          llm_summary: llmSummary,
          llm_public_opinion: llmPublicOpinion,
          llm_prediction: llmPrediction,
          llm_top_positive_comments: llmTopPositive,
          llm_top_negative_comments: llmTopNegative,
          llm_positive_keywords: posKeys,
          llm_negative_keywords: negKeys
        });
      } else {
        data = await api.post<Campaign>(`/campaigns/${id}/update_influencer_insights/`, {
          campaign_influencer_id: selectedLlmInfluencerId,
          llm_summary: llmSummary,
          llm_public_opinion: llmPublicOpinion,
          llm_prediction: llmPrediction,
          llm_top_positive_comments: llmTopPositive,
          llm_top_negative_comments: llmTopNegative,
          llm_positive_keywords: posKeys,
          llm_negative_keywords: negKeys
        });
      }
      setCampaign(data);
      addToast('AI qualitative insights updated successfully!', 'success');
    } catch (err) {
      console.error('Failed to update insights:', err);
      addToast('Failed to save insights.', 'error');
    } finally {
      setIsSavingInsights(false);
    }
  };

  const handleGenerateExecLLMInsights = async () => {
    setIsGeneratingExecInsights(true);
    try {
      const data = await api.post<Campaign>(`/campaigns/${id}/generate_execution_insights/`, {});
      setCampaign(data);
      addToast('AI execution insights generated successfully!', 'success');
    } catch (err) {
      console.error('Failed to generate execution insights:', err);
      addToast('Failed to generate AI execution insights.', 'error');
    } finally {
      setIsGeneratingExecInsights(false);
    }
  };

  const handleSaveExecLLMInsights = async () => {
    setIsSavingExecInsights(true);
    try {
      const posKeys = execLlmPositiveKeywords.split(',').map(s => s.trim()).filter(Boolean);
      const negKeys = execLlmNegativeKeywords.split(',').map(s => s.trim()).filter(Boolean);
      
      let data;
      if (selectedExecLlmInfluencerId === null) {
        data = await api.patch<Campaign>(`/campaigns/${id}/`, {
          execution_llm_summary: execLlmSummary,
          execution_llm_public_opinion: execLlmPublicOpinion,
          execution_llm_next_steps: execLlmNextSteps,
          execution_llm_positive_keywords: posKeys,
          execution_llm_negative_keywords: negKeys
        });
      } else {
        data = await api.post<Campaign>(`/campaigns/${id}/update_influencer_execution_insights/`, {
          campaign_influencer_id: selectedExecLlmInfluencerId,
          execution_llm_summary: execLlmSummary,
          execution_llm_public_opinion: execLlmPublicOpinion,
          execution_llm_next_steps: execLlmNextSteps,
          execution_llm_positive_keywords: posKeys,
          execution_llm_negative_keywords: negKeys
        });
      }
      setCampaign(data);
      addToast('AI execution insights updated successfully!', 'success');
    } catch (err) {
      console.error('Failed to update execution insights:', err);
      addToast('Failed to save execution insights.', 'error');
    } finally {
      setIsSavingExecInsights(false);
    }
  };

  const handleUpdateCreatorAnalysis = (index: number, field: 'name' | 'qualitative_sentiment', value: string) => {
    const updated = [...llmCreatorsAnalysis];
    updated[index] = { ...updated[index], [field]: value };
    setLlmCreatorsAnalysis(updated);
  };

  const handleUpdateComment = (type: 'pos' | 'neg', index: number, field: 'author' | 'text', value: string) => {
    if (type === 'pos') {
      const updated = [...llmTopPositive];
      updated[index] = { ...updated[index], [field]: value };
      setLlmTopPositive(updated);
    } else {
      const updated = [...llmTopNegative];
      updated[index] = { ...updated[index], [field]: value };
      setLlmTopNegative(updated);
    }
  };

  // Trigger PDF Report Download with dynamic progress modal
  const handleDownloadPDF = async (reportType: string = 'CAMPAIGN_PERFORMANCE') => {
    setDownloadReportType(reportType);
    setDownloadProgress(8);
    setDownloadStage('Initiating PDF report compilation on server...');
    setDownloadElapsed(0);
    setDownloadStatus('compiling');
    setDownloadErrorMessage(undefined);
    setDownloadModalOpen(true);
    setIsCompilingReport(true);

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
      const report = await api.post<{id: number}>('/reports/', {
        campaign_id: Number(id),
        report_type: reportType
      });
      
      if (report && report.id) {
        let attempts = 0;
        let consecutiveErrors = 0;
        const maxAttempts = 180;
        const pollInterval = setInterval(async () => {
          attempts++;
          try {
            const statusRes = await api.get<{status: string}>(`/reports/${report.id}/status/`);
            consecutiveErrors = 0;
            if (statusRes.status === 'READY' || statusRes.status === 'COMPLETED') {
              clearInterval(pollInterval);
              clearInterval(timerInterval);
              setIsCompilingReport(false);
              setDownloadProgress(100);
              setDownloadStage('PDF compiled successfully! Downloading file...');
              setDownloadStatus('ready');

              try {
                const currentToken = token || (typeof window !== 'undefined' ? localStorage.getItem('access_token') : null);
                const dlUrl = `${BASE_URL}/reports/${report.id}/download/?token=${currentToken || ''}`;
                const res = await fetch(dlUrl, {
                  headers: currentToken ? { Authorization: `Bearer ${currentToken}` } : {},
                });
                if (res.ok) {
                  const blob = await res.blob();
                  const blobUrl = window.URL.createObjectURL(blob);
                  const link = document.createElement('a');
                  link.href = blobUrl;
                  link.download = `${(campaign?.name || 'campaign').toLowerCase().replace(/[^a-z0-9_-]/g, '_')}_report_${report.id}.pdf`;
                  document.body.appendChild(link);
                  link.click();
                  window.URL.revokeObjectURL(blobUrl);
                  document.body.removeChild(link);
                } else {
                  // Fallback anchor
                  const link = document.createElement('a');
                  link.href = dlUrl;
                  link.download = `report_${report.id}.pdf`;
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);
                }
              } catch (dlErr) {
                console.error('Direct download error, opening link:', dlErr);
                const currentToken = token || (typeof window !== 'undefined' ? localStorage.getItem('access_token') : null);
                const link = document.createElement('a');
                link.href = `${BASE_URL}/reports/${report.id}/download/?token=${currentToken || ''}`;
                link.download = `report_${report.id}.pdf`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
              }

              addToast('PDF report compiled and downloaded successfully!', 'success');
              setTimeout(() => {
                setDownloadModalOpen(false);
              }, 2200);
            } else if (statusRes.status === 'FAILED' || attempts >= maxAttempts) {
              clearInterval(pollInterval);
              clearInterval(timerInterval);
              setIsCompilingReport(false);
              setDownloadStatus('failed');
              setDownloadErrorMessage('Report compilation encountered an issue. Fallback HTML backup remains available in server logs.');
              addToast('PDF compilation failed or timed out.', 'error');
            }
          } catch (e: any) {
            consecutiveErrors++;
            console.warn(`Transient polling hiccup (${consecutiveErrors}/5):`, e);
            if (consecutiveErrors >= 5) {
              clearInterval(pollInterval);
              clearInterval(timerInterval);
              setIsCompilingReport(false);
              setDownloadStatus('failed');
              setDownloadErrorMessage(e.message || 'Network error while checking compilation status.');
            }
          }
        }, 1200);
      }
    } catch (err: any) {
      console.error('Failed to compile PDF report:', err);
      clearInterval(timerInterval);
      setIsCompilingReport(false);
      setDownloadStatus('failed');
      setDownloadErrorMessage(err.message || 'Failed to submit report compilation request.');
      addToast('PDF compilation failed.', 'error');
    }
  };

  if (isLoading && !campaign) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-brand-muted gap-3">
        <RefreshCw className="animate-spin text-brand-primary" size={26} />
        <span className="text-sm font-extrabold text-brand-text">Loading campaign portfolio & road map stage...</span>
      </div>
    );
  }

  if (!campaign) return null;

  // Compile all tracked posts across influencers
  const allPosts: (TrackedPost & { creator_name: string; creator_id: number; creator_avatar: string })[] = [];
  campaign.campaign_influencers.forEach(ci => {
    if (ci && ci.tracked_posts) {
      ci.tracked_posts.forEach(p => {
        allPosts.push({
          ...p,
          creator_name: ci.influencer.display_name,
          creator_id: ci.influencer.id,
          creator_avatar: ci.influencer.avatar_url || ''
        });
      });
    }
  });

  // Calculate sentiment totals
  let totalPos = 0;
  let totalNeu = 0;
  let totalNeg = 0;
  allPosts.forEach(p => {
    totalPos += (p.sentiment_positive || 0);
    totalNeu += (p.sentiment_neutral || 0);
    totalNeg += (p.sentiment_negative || 0);
  });

  const totalSentiment = totalPos + totalNeu + totalNeg;
  const sentimentPieData = [
    { name: 'Positive Lexicon', value: totalPos },
    { name: 'Neutral Lexicon', value: totalNeu },
    { name: 'Negative Lexicon', value: totalNeg },
  ];

  // Calculate engagement totals
  let totalViews = 0;
  let totalLikes = 0;
  let totalCommentsCount = 0;
  let totalShares = 0;
  allPosts.forEach(p => {
    totalViews += (p.views || 0);
    totalLikes += (p.likes || 0);
    totalCommentsCount += (p.comments_count || 0);
    totalShares += (p.shares || 0);
  });

  // Calculate actual observed Campaign CR vs Benchmark CR
  const actualCR = totalViews > 0 ? ((totalCommentsCount / totalViews) * 100) : (campaign.estimated_cr || 0);
  const benchmarkCR = campaign.estimated_cr || 0;
  const crDiff = actualCR - benchmarkCR;

  const engagementBarData = [
    { name: 'Views', value: totalViews },
    { name: 'Likes', value: totalLikes },
    { name: 'Comments', value: totalCommentsCount },
    { name: 'Shares', value: totalShares },
  ];

  const hasSentiment = totalSentiment > 0;
  const hasEngagement = totalViews > 0 || totalLikes > 0 || totalCommentsCount > 0;

  // --- Computed data for the 5 execution dashboard sections ---
  const influencerList = (campaign.campaign_influencers || []).map((ci: any) => ({
    id: ci.influencer?.id,
    name: ci.influencer?.display_name || 'Unknown',
  }));

  const followersPool = (campaign.campaign_influencers || []).reduce((sum: number, ci: any) => sum + (ci.influencer?.total_followers || 0), 0);
  const totalEngagement = totalLikes + totalCommentsCount + totalShares;
  const actualObservedAAR = followersPool > 0 ? Math.min(100, (totalViews / followersPool) * 100) : 0;
  const actualObservedCR = totalViews > 0 ? (totalEngagement / totalViews) * 100 : 0;
  const actualObservedRE = Math.sqrt(actualObservedAAR * actualObservedCR);

  // Section 1 & 3: Filtered posts
  const filteredTrackingPosts = allPosts.filter((post: any) => {
    if (postTrackingFilter === 'all') return true;
    return String(post.creator_id) === postTrackingFilter;
  });
  const filteredContentPosts = allPosts.filter((post: any) => {
    if (contentLevelFilter === 'all') return true;
    return String(post.creator_id) === contentLevelFilter;
  });

  // Section 4: Sentiment stats per influencer
  const sentimentStats = (campaign.campaign_influencers || []).map((ci: any) => {
    const ciPosts: any[] = ci.tracked_posts || [];
    const pos = ciPosts.reduce((s: number, p: any) => s + (p.sentiment_positive || 0), 0);
    const neu = ciPosts.reduce((s: number, p: any) => s + (p.sentiment_neutral || 0), 0);
    const neg = ciPosts.reduce((s: number, p: any) => s + (p.sentiment_negative || 0), 0);
    const views = ciPosts.reduce((s: number, p: any) => s + (p.views || 0), 0);
    const comments = ciPosts.reduce((s: number, p: any) => s + (p.comments_count || 0), 0);
    return { influencerId: ci.influencer?.id, name: ci.influencer?.display_name || 'Unknown', pos, neu, neg, views, comments };
  });
  const filteredSentimentStats = sentimentStats.filter((stat: any) => {
    if (sentimentLevelFilter === 'all') return true;
    return String(stat.influencerId) === sentimentLevelFilter;
  });

  // Section 5: Creator performance stats
  const creatorPerformanceStats = (campaign.campaign_influencers || []).map((ci: any) => {
    const ciPosts: any[] = ci.tracked_posts || [];
    const postsCount = ciPosts.length;
    const views = ciPosts.reduce((s: number, p: any) => s + (p.views || 0), 0);
    const likes = ciPosts.reduce((s: number, p: any) => s + (p.likes || 0), 0);
    const comments = ciPosts.reduce((s: number, p: any) => s + (p.comments_count || 0), 0);
    const shares = ciPosts.reduce((s: number, p: any) => s + (p.shares || 0), 0);
    const saves = ciPosts.reduce((s: number, p: any) => s + (p.saves || 0), 0);
    const retweets = ciPosts.reduce((s: number, p: any) => s + (p.retweets || 0), 0);
    const engagement = likes + comments + shares + saves + retweets;
    return { influencerId: ci.influencer?.id, name: ci.influencer?.display_name || 'Unknown', postsCount, engagement, views, shares, saves };
  });
  const filteredCreatorPerformance = creatorPerformanceStats.filter((stat: any) => {
    if (creatorPerformanceFilter === 'all') return true;
    return String(stat.influencerId) === creatorPerformanceFilter;
  });

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-20">
      {/* Back navigation */}
      <div>
        <Link 
          href="/campaigns" 
          className="text-xs font-bold text-brand-muted hover:text-brand-text inline-flex items-center gap-1.5 transition-colors"
        >
          <ChevronLeft size={15} /> Back to Campaign Portfolios
        </Link>
      </div>

      {/* Header bar with controls */}
      <div className="bg-brand-card border border-brand-border p-6 rounded-2xl shadow-md flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-black text-brand-text tracking-tight">{campaign.name}</h1>
            <span className={`px-3 py-1 rounded-lg text-xxs font-extrabold uppercase tracking-wider border shadow-sm flex items-center gap-1.5 ${
              campaign.status === 'ACTIVE' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' :
              campaign.status === 'PROPOSAL' ? 'bg-zinc-100 text-zinc-900 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700 font-black' :
              campaign.status === 'APPROVED' ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20' :
              campaign.status === 'STOPPED' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' :
              'bg-zinc-100 text-zinc-800 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700'
            }`}>
              {campaign.status === 'ACTIVE' ? <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping mr-0.5" /> : null}
              {campaign.status === 'PROPOSAL' ? <FileText size={12} /> : null}
              {campaign.status === 'APPROVED' ? <CheckCircle2 size={12} /> : null}
              {campaign.status === 'STOPPED' ? <Pause size={12} /> : null}
              {campaign.status === 'STOPPED' ? 'PAUSED Stage' : `${campaign.status} Stage`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-brand-muted font-semibold">
            <span className="flex items-center gap-1.5">
              <Calendar size={14} className="text-brand-primary" /> 
              {campaign.start_date && campaign.end_date ? `${campaign.start_date} → ${campaign.end_date}` : 'Timeline: Active Rolling Execution'}
            </span>
            <span className="flex items-center gap-1.5"><Wallet size={14} className="text-emerald-500" /> Budget: <strong className="text-brand-text">{currencySymbol}{Number(campaign.budget).toLocaleString()}</strong></span>
            <span className="flex items-center gap-1.5"><Users size={14} className="text-amber-500" /> Brand: <strong className="text-brand-text">{campaign.brand_name || 'Internal'}</strong></span>
          </div>
        </div>

        {/* Clean Header Actions Hierarchy: 1 Primary, 1 Secondary, Distinct Status Toggle, and Overflow Menu */}
        <div className="flex flex-wrap items-center gap-3 relative">
          
          {/* Distinct Status Action (visually separated from creative/report workflows) */}
          {campaign.status === 'ACTIVE' ? (
            <button
              onClick={handleToggleCampaignStatus}
              disabled={isTogglingStatus}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-amber-500 hover:bg-amber-500/10 border border-amber-500/30 transition-all cursor-pointer"
              title="Pause automatic monitoring for this campaign"
            >
              <Pause size={13} className="fill-current" />
              <span>{isTogglingStatus ? 'Pausing...' : 'Pause Execution'}</span>
            </button>
          ) : campaign.status !== 'PROPOSAL' ? (
            <button
              onClick={handleToggleCampaignStatus}
              disabled={isTogglingStatus}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 border border-emerald-500/30 transition-all cursor-pointer bg-transparent"
              title="Resume automatic deliverable polling"
            >
              <Play size={13} className="fill-current" />
              <span>{isTogglingStatus ? 'Resuming...' : 'Resume Monitoring'}</span>
            </button>
          ) : null}

          {/* Secondary Action: Preview Campaign Report (outside in live execution mode) */}
          {activeTab !== 'proposal' && (
            <Button 
              variant="secondary"
              onClick={() => router.push(`/campaigns/${campaign.id}/report-preview`)}
              className="bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--text)] border border-[var(--line)] font-bold text-xs py-2 px-3.5 inline-flex items-center gap-2 shadow-sm rounded-xl cursor-pointer"
              title="Preview executive report presentation"
            >
              <Eye size={14} className="text-amber-500" />
              <span>Preview Campaign Report</span>
            </Button>
          )}

          {/* Primary Action: Capture Deliverable Link */}
          <Button 
            variant="primary"
            onClick={() => setIsModalOpen(true)}
            className="cursor-pointer"
          >
            <PlusCircle size={15} />
            <span>Capture Deliverable Link</span>
          </Button>

          {/* Overflow Menu ("⋯") */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreMenuOpen(!moreMenuOpen)}
              className="p-2 rounded-xl bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--muted)] hover:text-[var(--text)] border border-[var(--line)] transition-colors cursor-pointer"
              title="More actions"
            >
              <MoreHorizontal size={16} />
            </button>

            {moreMenuOpen && (
              <div className="absolute right-0 mt-2 w-64 bg-[var(--surface)] border border-[var(--line)] rounded-2xl shadow-2xl py-2 z-50 text-xs space-y-1">
                {/* Descriptive PDF Downloads based on active stage */}
                {activeTab === 'proposal' ? (
                  <button
                    onClick={() => {
                      setMoreMenuOpen(false);
                      handleDownloadPDF('CAMPAIGN_PROPOSAL');
                    }}
                    disabled={isCompilingReport}
                    className="w-full text-left px-4 py-2 hover:bg-[var(--bg)] text-[var(--text)] font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <Download size={14} className="text-amber-500" />
                    <span>{isCompilingReport ? 'Compiling Proposal PDF...' : 'Download Proposal Report (PDF)'}</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setMoreMenuOpen(false);
                      handleDownloadPDF('CAMPAIGN_PERFORMANCE');
                    }}
                    disabled={isCompilingReport}
                    className="w-full text-left px-4 py-2 hover:bg-[var(--bg)] text-[var(--text)] font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <Download size={14} className="text-amber-500" />
                    <span>{isCompilingReport ? 'Compiling Executive PDF...' : 'Download Executive Report (PDF)'}</span>
                  </button>
                )}

                {campaign.status === 'PROPOSAL' && (
                  <button
                    onClick={() => {
                      setMoreMenuOpen(false);
                      handleApproveProposal();
                    }}
                    disabled={isApproving}
                    className="w-full text-left px-4 py-2 hover:bg-[var(--bg)] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 size={14} />
                    <span>Approve & Launch Execution</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    navigator.clipboard.writeText(window.location.href);
                    addToast('Campaign URL copied to clipboard!', 'success');
                    setMoreMenuOpen(false);
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)] font-medium flex items-center gap-2 cursor-pointer"
                >
                  <Copy size={14} />
                  <span>Copy Campaign Link</span>
                </button>
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Dual Stage Road Map & Analytics Tabs (Consistent Brand Orange) */}
      <div className="border-b border-brand-border flex gap-8 text-sm font-extrabold">
        <button
          onClick={() => setActiveTab('proposal')}
          className={`pb-3 border-b-2 transition-all relative flex items-center gap-2 cursor-pointer ${
            activeTab === 'proposal'
            ? 'border-amber-500 text-brand-text font-black'
            : 'border-transparent text-brand-muted hover:text-brand-text'
          }`}
        >
          <FileText size={16} className={activeTab === 'proposal' ? 'text-amber-500' : ''} />
          Stage 1: Proposal View
          {activeTab === 'proposal' && <div className="absolute -bottom-[2px] left-0 right-0 h-[2px] bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.5)]" />}
        </button>

        <button
          onClick={() => setActiveTab('execution')}
          className={`pb-3 border-b-2 transition-all relative flex items-center gap-2 cursor-pointer ${
            activeTab === 'execution'
            ? 'border-amber-500 text-brand-text font-black'
            : 'border-transparent text-brand-muted hover:text-brand-text'
          }`}
        >
          <Activity size={16} className={activeTab === 'execution' ? 'text-amber-500' : ''} />
          Stage 2: Live Execution & ROI
          {activeTab === 'execution' && <div className="absolute -bottom-[2px] left-0 right-0 h-[2px] bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.5)]" />}
        </button>

        <button
          onClick={() => setActiveTab('analytics')}
          className={`pb-3 border-b-2 transition-all relative flex items-center gap-2 cursor-pointer ${
            activeTab === 'analytics'
            ? 'border-amber-500 text-brand-text font-black'
            : 'border-transparent text-brand-muted hover:text-brand-text'
          }`}
        >
          <BarChart3 size={16} className={activeTab === 'analytics' ? 'text-amber-500' : ''} />
          Telemetry & System Analytics
          {activeTab === 'analytics' && <div className="absolute -bottom-[2px] left-0 right-0 h-[2px] bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.5)]" />}
        </button>
      </div>

      {/* TAB 1: STAGE 1 PROPOSAL VIEW */}
      {activeTab === 'proposal' && (
        <div className="space-y-8">
          {/* Proposal Header Banner */}
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="text-[var(--accent)]" size={18} />
                <h3 className="text-base font-semibold text-[var(--text)]">Client Proposal Mode & Projection Summary</h3>
              </div>
              <p className="text-xs text-[var(--muted)] leading-relaxed max-w-2xl">
                Review pre-execution algorithmic forecasts calculated from selected creators&apos; historical Senti Scores and organic benchmarks. Once the client approves this proposal, switch to Stage 2 for real-time tracking.
              </p>
            </div>

            {campaign.status === 'PROPOSAL' ? (
              <Button
                onClick={handleApproveProposal}
                isLoading={isApproving}
                className="whitespace-nowrap"
              >
                <CheckCircle2 size={16} /> Approve & Move to Stage 2
              </Button>
            ) : (
              <Pill tone="pos" className="text-xs py-1 px-3">
                <CheckCircle2 size={14} className="mr-1" /> Client Proposal Approved
              </Pill>
            )}
          </div>

          {/* Projected KPI Estimates Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-xs space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] block">Estimated Reach</span>
              <span className="text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums block">
                {campaign.estimated_reach ? campaign.estimated_reach.toLocaleString() : '0'}
              </span>
              <span className="text-xs text-[var(--pos)] block font-medium">Combined authentic audience</span>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-xs space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] block">Projected Views</span>
              <span className="text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums block">
                {campaign.estimated_views ? campaign.estimated_views.toLocaleString() : '0'}
              </span>
              <span className="text-xs text-[var(--muted)] block">Algorithmic view forecast</span>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-xs space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] block">Est. Engagement & AAR</span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums">
                  {campaign.estimated_engagement ? campaign.estimated_engagement.toLocaleString() : '0'}
                </span>
                <span className="text-xs font-semibold text-[var(--muted)] tabular-nums">({campaign.estimated_aar ? campaign.estimated_aar.toFixed(1) : '0'}% AAR)</span>
              </div>
              <span className="text-xs text-[var(--muted)] block">Interactions & attention</span>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-xs space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] block">Cost Efficiency</span>
              <div className="flex items-baseline gap-3">
                <span className="text-2xl font-bold text-[var(--pos)] tabular-nums">
                  {currencySymbol}{campaign.estimated_cpe ? campaign.estimated_cpe.toFixed(2) : '0'} <span className="text-xs font-normal text-[var(--muted)]">CPE</span>
                </span>
                <span className="text-lg font-semibold text-[var(--text)] tabular-nums">
                  {currencySymbol}{campaign.estimated_cpm ? campaign.estimated_cpm.toFixed(2) : '0'} <span className="text-xs font-normal text-[var(--muted)]">CPM</span>
                </span>
              </div>
              <span className="text-xs text-[var(--muted)] block">On {currencySymbol}{Number(campaign.budget).toLocaleString()} budget</span>
            </div>
          </div>

          {/* AI Qualitative Insights Section */}
          {activeWorkspace?.use_llm_sentiment_analysis && (
            <Card className="p-6 bg-brand-card border border-brand-border rounded-2xl space-y-6 shadow-md">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-brand-border/60 pb-4">
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-brand-text flex items-center gap-2">
                    <Sparkles className="text-[var(--text)]" size={18} />
                    AI Qualitative Proposal Analysis
                  </h3>
                  <p className="text-xxs text-brand-muted font-medium">
                    AI-generated insights summarizing public perception, sentiment drivers, and campaigns predictions.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Button
                    onClick={handleGenerateLLMInsights}
                    isLoading={isGeneratingInsights}
                    disabled={isSavingInsights || isGeneratingInsights}
                    className="bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border border-zinc-950 dark:border-white font-bold text-xs py-2 px-4 inline-flex items-center gap-2 shadow-sm rounded-xl cursor-pointer transition-all hover:opacity-90"
                  >
                    <Sparkles size={14} /> {isGeneratingInsights ? 'Analyzing comments...' : 'Generate AI Insights'}
                  </Button>
                  <Button
                    onClick={handleSaveLLMInsights}
                    isLoading={isSavingInsights}
                    disabled={isSavingInsights || isGeneratingInsights}
                    className="bg-brand-primary hover:bg-brand-primary/95 text-white text-xs py-2 px-4 inline-flex items-center gap-2 border-0"
                  >
                    Save Adjustments
                  </Button>
                </div>
              </div>

              {/* Creator Selector Tabs */}
              <div className="flex flex-wrap gap-2 border-b border-brand-border/60 pb-3">
                <button
                  type="button"
                  onClick={() => setSelectedLlmInfluencerId(null)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                    selectedLlmInfluencerId === null
                      ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border-zinc-950 dark:border-white shadow-sm font-black"
                      : "bg-[var(--surface)] text-[var(--muted)] border-[var(--line)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)]"
                  }`}
                >
                  ✨ Campaign Summary
                </button>
                {campaign.campaign_influencers?.map((ci: any) => (
                  <button
                    key={ci.id}
                    type="button"
                    onClick={() => setSelectedLlmInfluencerId(ci.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                      selectedLlmInfluencerId === ci.id
                        ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border-zinc-950 dark:border-white shadow-sm font-black"
                        : "bg-[var(--surface)] text-[var(--muted)] border-[var(--line)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)]"
                    }`}
                  >
                    {ci.influencer.display_name}
                  </button>
                ))}
              </div>

              {/* Form Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-3 space-y-1.5">
                  <label className="text-xs font-bold text-brand-muted uppercase tracking-wider block">
                    1. Drivers of Senti Score (Summary)
                  </label>
                  <textarea
                    value={llmSummary}
                    onChange={(e) => setLlmSummary(e.target.value)}
                    placeholder="Click 'Generate AI Insights' to generate the qualitative summary of comments driving creator sentiment scores..."
                    rows={4}
                    className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-3 focus:outline-none focus:border-brand-primary resize-y"
                  />
                </div>

                <div className="md:col-span-1 space-y-1.5">
                  <label className="text-xs font-bold text-brand-muted uppercase tracking-wider block">
                    2. General Public Opinion
                  </label>
                  <textarea
                    value={llmPublicOpinion}
                    onChange={(e) => setLlmPublicOpinion(e.target.value)}
                    placeholder="General thoughts of the audience..."
                    rows={3}
                    className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-3 focus:outline-none focus:border-brand-primary resize-y"
                  />
                </div>

                <div className="md:col-span-2 space-y-1.5">
                  <label className="text-xs font-bold text-brand-muted uppercase tracking-wider block">
                    3. Strategic Prediction (ROI & Safety)
                  </label>
                  <textarea
                    value={llmPrediction}
                    onChange={(e) => setLlmPrediction(e.target.value)}
                    placeholder="Realistic projection of what is likely to happen..."
                    rows={3}
                    className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-3 focus:outline-none focus:border-brand-primary resize-y"
                  />
                </div>

                {/* Comma-separated Keywords */}
                <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-brand-border/60">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-emerald-400 uppercase tracking-wider block">
                      Positive Sentiment Keywords (Comma-separated)
                    </label>
                    <input
                      type="text"
                      value={llmPositiveKeywords}
                      onChange={(e) => setLlmPositiveKeywords(e.target.value)}
                      placeholder="e.g. suya pairing, authentic vibe, local match"
                      className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-brand-primary"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-rose-400 uppercase tracking-wider block">
                      Negative Sentiment Keywords (Comma-separated)
                    </label>
                    <input
                      type="text"
                      value={llmNegativeKeywords}
                      onChange={(e) => setLlmNegativeKeywords(e.target.value)}
                      placeholder="e.g. price increase, forced ad, too expensive"
                      className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-brand-primary"
                    />
                  </div>
                </div>

                {/* Creator Qualitative & Quantitative Analysis Table */}
                {selectedLlmInfluencerId === null && (
                  <div className="md:col-span-3 pt-4 border-t border-brand-border/60 space-y-3">
                  <label className="text-xs font-bold text-brand-muted uppercase tracking-wider block">
                    Creator Qualitative & Quantitative Comparison
                  </label>
                  {llmCreatorsAnalysis.length === 0 ? (
                    <p className="text-xxs text-brand-muted italic">No creators analysis data generated yet.</p>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-brand-border">
                      <table className="w-full text-left border-collapse text-xs bg-brand-bg/50">
                        <thead>
                          <tr className="border-b border-brand-border text-brand-muted uppercase text-xxs font-black bg-brand-bg">
                            <th className="p-3">Creator Name</th>
                            <th className="p-3">Qualitative Sentiment Driver Summary</th>
                          </tr>
                        </thead>
                        <tbody>
                          {llmCreatorsAnalysis.map((item, index) => (
                            <tr key={index} className="border-b border-brand-border/40 hover:bg-brand-bg/25">
                              <td className="p-3 font-bold w-1/4">
                                <input
                                  type="text"
                                  value={item.name}
                                  onChange={(e) => handleUpdateCreatorAnalysis(index, 'name', e.target.value)}
                                  className="w-full bg-transparent border-0 text-brand-text font-bold text-xs p-1 focus:outline-none focus:ring-1 focus:ring-brand-primary rounded"
                                />
                              </td>
                              <td className="p-3">
                                <textarea
                                  value={item.qualitative_sentiment}
                                  onChange={(e) => handleUpdateCreatorAnalysis(index, 'qualitative_sentiment', e.target.value)}
                                  rows={2}
                                  className="w-full bg-transparent border-0 text-brand-text text-xs p-1 focus:outline-none focus:ring-1 focus:ring-brand-primary rounded resize-y"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
                )}

                {/* Top Positive Comments */}
                <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-brand-border/60">
                  <div className="space-y-4">
                    <h4 className="text-xs font-black text-emerald-400 uppercase tracking-wider">
                      Highlight Top Positive Comments
                    </h4>
                    {llmTopPositive.length === 0 ? (
                      <p className="text-xxs text-brand-muted italic">No positive highlights generated yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {llmTopPositive.map((c, i) => (
                          <div key={i} className="flex gap-2">
                            <input
                              type="text"
                              value={c.author}
                              onChange={(e) => handleUpdateComment('pos', i, 'author', e.target.value)}
                              placeholder="Author"
                              className="w-1/4 bg-brand-bg border border-brand-border text-brand-text text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-brand-primary font-bold"
                            />
                            <input
                              type="text"
                              value={c.text}
                              onChange={(e) => handleUpdateComment('pos', i, 'text', e.target.value)}
                              placeholder="Comment Text"
                              className="w-3/4 bg-brand-bg border border-brand-border text-brand-text text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-brand-primary"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Top Negative Comments */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-black text-rose-400 uppercase tracking-wider">
                      Highlight Top Negative Comments
                    </h4>
                    {llmTopNegative.length === 0 ? (
                      <p className="text-xxs text-brand-muted italic">No negative highlights generated yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {llmTopNegative.map((c, i) => (
                          <div key={i} className="flex gap-2">
                            <input
                              type="text"
                              value={c.author}
                              onChange={(e) => handleUpdateComment('neg', i, 'author', e.target.value)}
                              placeholder="Author"
                              className="w-1/4 bg-brand-bg border border-brand-border text-brand-text text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-brand-primary font-bold"
                            />
                            <input
                              type="text"
                              value={c.text}
                              onChange={(e) => handleUpdateComment('neg', i, 'text', e.target.value)}
                              placeholder="Comment Text"
                              className="w-3/4 bg-brand-bg border border-brand-border text-brand-text text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-brand-primary"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* Selected Roster & Fee Allocation Table */}
          <Card className="p-0 overflow-hidden bg-brand-card border border-brand-border rounded-2xl shadow-md">
            <div className="p-5 border-b border-brand-border flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-brand-text">Proposal Creator Roster</h3>
                <p className="text-xxs text-brand-muted mt-0.5">Influencers assigned to this proposal and their agreed budget allocations.</p>
              </div>
              <span className="text-xs font-bold text-zinc-900 bg-zinc-100 border border-zinc-200 dark:text-zinc-100 dark:bg-zinc-800 dark:border-zinc-700 px-3 py-1 rounded-lg">
                {campaign.campaign_influencers?.length || 0} Creators Included
              </span>
            </div>

            {(!campaign.campaign_influencers || campaign.campaign_influencers.length === 0) ? (
              <div className="text-center py-12 text-brand-muted text-sm font-bold">
                No creators assigned to this proposal yet. Use the &quot;Capture Deliverable Link&quot; action or Add Creator tools to build the roster.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-brand-border text-brand-muted uppercase tracking-wider text-xxs font-black bg-brand-bg/80">
                      <th className="py-4 px-6 font-medium">Creator & Niche</th>
                      <th className="py-4 px-4 font-medium">Senti Score Tier</th>
                      <th className="py-4 px-4 font-medium">Audience Authenticity</th>
                      <th className="py-4 px-4 font-medium">Agreed Fee Allocation</th>
                      <th className="py-4 px-6 text-right font-medium">Projected Deliverable Impact</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border/60">
                    {campaign.campaign_influencers.map((ci) => {
                      const inf = ci.influencer;
                      const score = inf?.senti_score ?? inf?.centi_score ?? 0;
                      const avatarSrc = inf?.avatar_url && !inf.avatar_url.includes('/api/v1')
                    ? inf.avatar_url
                    : `${BASE_URL}/influencers/${inf?.id || 1}/avatar/`;
                      
                      return (
                        <tr key={ci.id} onClick={() => router.push(`/influencers/${inf?.id}`)} className="hover:bg-brand-bg/60 transition-colors cursor-pointer group">
                          <td className="py-4 px-6 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full overflow-hidden bg-brand-border flex-shrink-0 relative shadow-inner">
                                <img src={avatarSrc} alt={inf?.display_name || "Creator"} className="w-full h-full object-cover" onError={(e) => {
                                  (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(inf?.display_name || "C")}&background=1e1e2d&color=fff&size=150`;
                                }} />
                              </div>
                              <div>
                                <h4 className="font-extrabold text-brand-text text-sm group-hover:text-brand-primary transition-colors">{inf?.display_name || "Unknown Creator"}</h4>
                                <span className="text-xxs font-bold text-brand-muted uppercase block mt-0.5">{inf?.niche || "Verified Partner"}</span>
                              </div>
                            </div>
                          </td>
                          
                          <td className="py-4 px-4 whitespace-nowrap">
                            <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xxs font-black font-mono border ${
                              score >= 90 ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" :
                              score >= 75 ? "bg-blue-500/20 text-blue-400 border-blue-500/30" :
                              "bg-amber-500/20 text-amber-400 border-amber-500/30"
                            }`}>
                              Score: {score} / 100
                            </span>
                          </td>

                          <td className="py-4 px-4 whitespace-nowrap text-emerald-400 font-mono font-bold">
                            {inf?.fake_follower_score || 0}% Genuine Audience
                          </td>

                          <td className="py-4 px-4 whitespace-nowrap font-mono font-black text-sm text-brand-text">
                            {currencySymbol}{Number(ci.fee || 0).toLocaleString()}
                          </td>

                          <td className="py-4 px-6 text-right whitespace-nowrap text-brand-muted font-medium">
                            Est. ~{(inf?.total_followers ? Math.round(inf.total_followers * 0.25) : 0).toLocaleString()} views & {campaign.estimated_cr ? campaign.estimated_cr + '% CR' : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 2: STAGE 2 LIVE EXECUTION & ROI */}
      {activeTab === 'execution' && (
        <div className="space-y-8">
          {/* Executive Summary stats grid: Unified typography, balanced heights, and high-contrast status pills */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
            {/* CARD 1: Lexicon Net Sentiment */}
            <Card className="p-5 bg-brand-card border border-brand-border rounded-2xl shadow-sm flex flex-col justify-between items-center text-center">
              <span className="text-xs font-bold text-[var(--muted)] uppercase tracking-wider mb-1">
                Lexicon Net Sentiment
              </span>
              <SentimentGauge positive={totalPos} neutral={totalNeu} negative={totalNeg} />
              <span className="text-xs text-[var(--muted)] font-medium mt-2 pt-2 border-t border-[var(--line)] w-full">
                English & Pidgin Lexicon Analysis
              </span>
            </Card>

            {/* CARD 2: Campaign CR vs Benchmark CR (Clear data signal & mini comparison track) */}
            <Card className="p-5 bg-brand-card border border-brand-border rounded-2xl shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-[var(--muted)] uppercase tracking-wider">
                    Campaign CR vs Target
                  </span>
                  <span className={`pill ${crDiff >= 0 ? 'pill-positive' : 'pill-negative'}`}>
                    {crDiff >= 0 ? `+${crDiff.toFixed(2)}%` : `${crDiff.toFixed(2)}%`} vs benchmark
                  </span>
                </div>

                <div className="flex items-baseline gap-2 my-2">
                  <span className="type-metric">{actualCR.toFixed(2)}%</span>
                  <span className="text-xs text-[var(--muted)] font-semibold">Actual CR</span>
                </div>

                {/* Explicit Signal: Below or Above Benchmark state */}
                <div className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg border my-2 flex items-center gap-1.5 ${
                  crDiff >= 0 
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400' 
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-400'
                }`}>
                  <span>{crDiff >= 0 ? '✓ Exceeding Category Benchmark' : '⚠️ Below 10.77% Benchmark'}</span>
                </div>
              </div>

              {/* Mini Benchmark Comparison Visual eliminating the dead zone */}
              <div className="space-y-2 pt-3 border-t border-[var(--line)] mt-auto">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-medium text-[var(--muted)]">
                    <span>Performance vs Benchmark</span>
                    <strong className="text-amber-500 font-mono font-bold">{benchmarkCR.toFixed(2)}% Target</strong>
                  </div>
                  <div className="w-full h-2 bg-[var(--bg)] rounded-full overflow-hidden border border-[var(--line)]">
                    <div 
                      className={`h-full rounded-full transition-all duration-500 ${
                        crDiff >= 0 ? 'bg-emerald-500' : 'bg-rose-500'
                      }`} 
                      style={{ width: `${Math.min(100, Math.max(8, (actualCR / (benchmarkCR || 1)) * 100))}%` }} 
                    />
                  </div>
                </div>
                <span className="text-[11px] text-[var(--muted)] block leading-tight">
                  Measured across tracked social link interactions
                </span>
              </div>
            </Card>

            {/* CARD 3: Audited Live Deliverables (Platform channel split eliminating dead zone) */}
            <Card className="p-5 bg-brand-card border border-brand-border rounded-2xl shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-[var(--muted)] uppercase tracking-wider">
                    Audited Deliverables
                  </span>
                  <span className="pill pill-positive">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping inline-block" />
                    Live Monitored
                  </span>
                </div>

                <div className="flex items-baseline gap-2 my-2">
                  <span className="type-metric">{allPosts.length}</span>
                  <span className="text-xs text-[var(--muted)] font-semibold">Active Posts</span>
                </div>

                {/* Platform channels split */}
                <div className="grid grid-cols-3 gap-1.5 my-2">
                  <div className="bg-[var(--bg)] border border-[var(--line)] rounded-lg p-2 text-center">
                    <span className="text-[10px] text-[var(--muted)] block font-bold">Instagram</span>
                    <span className="text-xs font-bold text-[var(--text)] font-mono">
                      {allPosts.filter(p => p.platform === 'IG' || p.post_url?.includes('instagram')).length}
                    </span>
                  </div>
                  <div className="bg-[var(--bg)] border border-[var(--line)] rounded-lg p-2 text-center">
                    <span className="text-[10px] text-[var(--muted)] block font-bold">TikTok</span>
                    <span className="text-xs font-bold text-[var(--text)] font-mono">
                      {allPosts.filter(p => p.platform === 'TT' || p.post_url?.includes('tiktok')).length}
                    </span>
                  </div>
                  <div className="bg-[var(--bg)] border border-[var(--line)] rounded-lg p-2 text-center">
                    <span className="text-[10px] text-[var(--muted)] block font-bold">X / Other</span>
                    <span className="text-xs font-bold text-[var(--text)] font-mono">
                      {allPosts.filter(p => p.platform === 'X' || p.post_url?.includes('twitter') || p.post_url?.includes('x.com')).length}
                    </span>
                  </div>
                </div>
              </div>

              <div className="text-xs text-[var(--muted)] font-medium pt-3 border-t border-[var(--line)] mt-auto flex items-center justify-between">
                <span>Auditing comments & reach</span>
                <span className="text-emerald-500 font-bold">NLP Active</span>
              </div>
            </Card>

            {/* CARD 4: Verified Total Views (Unified Numeric Typography, No Blue decoration) */}
            <Card className="p-5 bg-brand-card border border-brand-border rounded-2xl shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-[var(--muted)] uppercase tracking-wider">
                    Verified Total Views
                  </span>
                  <span className="pill pill-neutral">
                    Impressions
                  </span>
                </div>

                <div className="flex items-baseline gap-2 my-2">
                  <span className="type-metric">{totalViews.toLocaleString()}</span>
                </div>

                {/* Mini Impressions Sparkline Wave eliminating dead zone */}
                <div className="h-10 w-full relative my-1 overflow-hidden">
                  <svg viewBox="0 0 200 40" preserveAspectRatio="none" className="w-full h-full opacity-80">
                    <path d="M0,35 Q40,25 80,28 T140,15 L200,8 L200,40 L0,40 Z" fill="rgba(249,115,22,0.12)" />
                    <path d="M0,35 Q40,25 80,28 T140,15 L200,8" fill="none" stroke="#F97316" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
              </div>

              <div className="text-xs text-[var(--muted)] font-medium pt-3 border-t border-[var(--line)] mt-auto flex items-center justify-between">
                <span>Cross-platform impressions</span>
                <span className="font-semibold text-[var(--text)]">Auto-synced</span>
              </div>
            </Card>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Sentiment Distribution Donut */}
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-[var(--text)]">Audited Comments Sentiment Breakdown</h3>
                  <p className="text-xs text-[var(--muted)]">
                    {hasSentiment ? 'NLP sentiment distribution across audited comments' : 'Awaiting deliverable links to begin comment auditing'}
                  </p>
                </div>
                <Pill tone={totalSentiment > 0 ? 'pos' : 'muted'}>
                  {totalSentiment.toLocaleString()} comments
                </Pill>
              </div>

              {totalSentiment === 0 ? (
                <div className="flex h-64 flex-col items-center justify-center rounded-xl bg-[var(--surface-hover)] text-center text-xs text-[var(--muted)]">
                  <span className="font-medium text-[var(--text)]">No audited comments recorded yet</span>
                  <span className="mt-1 text-[11px]">Capture post URLs to activate live sentiment auditing</span>
                </div>
              ) : (
                <div className="relative flex flex-col items-center justify-center">
                  <div className="relative h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={sentimentPieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={68}
                          outerRadius={104}
                          paddingAngle={3}
                          dataKey="value"
                          stroke="var(--surface)"
                          strokeWidth={3}
                        >
                          {sentimentPieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={SENTIMENT_COLORS[index % SENTIMENT_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null;
                            const d = payload[0];
                            const pct = totalSentiment > 0 ? ((Number(d.value) / totalSentiment) * 100).toFixed(1) : '0';
                            return (
                              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs shadow-md">
                                <p className="font-semibold text-[var(--text)]">{d.name}</p>
                                <p className="text-[var(--muted)]">
                                  {Number(d.value).toLocaleString()} comments ({pct}%)
                                </p>
                              </div>
                            );
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>

                    {/* Donut Center Metric */}
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-2xl font-bold tracking-tight text-[var(--text)] tabular-nums">
                        {totalSentiment.toLocaleString()}
                      </span>
                      <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--muted)]">
                        Audited
                      </span>
                    </div>
                  </div>

                  {/* Clean Minimalist Legend */}
                  <div className="mt-4 flex w-full max-w-sm justify-around border-t border-[var(--line)] pt-3 text-xs">
                    {sentimentPieData.map((entry, index) => {
                      const pct = totalSentiment > 0 ? ((entry.value / totalSentiment) * 100).toFixed(1) : '0';
                      return (
                        <div key={entry.name} className="flex flex-col items-center gap-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: SENTIMENT_COLORS[index] }}
                            />
                            <span className="font-medium text-[var(--text)]">{entry.name}</span>
                          </div>
                          <span className="text-[11px] text-[var(--muted)] tabular-nums">
                            {entry.value.toLocaleString()} ({pct}%)
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Live Engagement Volume */}
            <ChartWrapper
              title="Audited Engagement Distribution"
              subtitle="Live volume across tracked deliverable URLs"
              height={290}
            >
              <ResponsiveContainer width="100%" height={290}>
                <BarChart data={engagementBarData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2D2B3F" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#8E8AA7', fontSize: 11, fontWeight: 700 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#8E8AA7', fontSize: 11, fontWeight: 700 }} axisLine={false} tickLine={false} />
                  <Tooltip {...chartTooltipStyle} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} name="Volume">
                    {engagementBarData.map((_, index) => (
                      <Cell key={`bar-${index}`} fill={ENGAGEMENT_COLORS[index % ENGAGEMENT_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartWrapper>
          </div>

          {/* Campaign Performance Insights (Stage 2 execution insights) */}
          {activeWorkspace?.use_llm_sentiment_analysis && (
            <Card className="p-6 bg-brand-card border border-brand-border rounded-2xl space-y-6 shadow-md">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-brand-border/60 pb-4">
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-brand-text flex items-center gap-2">
                    <Sparkles className="text-emerald-400 fill-emerald-400/10" size={18} />
                    Campaign Performance Insights
                  </h3>
                  <p className="text-xxs text-brand-muted font-medium">
                    Qualitative analysis of active campaign performance and audience reception.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Button
                    onClick={handleGenerateExecLLMInsights}
                    isLoading={isGeneratingExecInsights}
                    disabled={isSavingExecInsights || isGeneratingExecInsights}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-600 font-bold text-xs py-2 px-4 inline-flex items-center gap-2 shadow-sm rounded-xl cursor-pointer transition-all"
                  >
                    <Sparkles size={14} /> {isGeneratingExecInsights ? 'Auditing comments...' : 'Run Performance Audit'}
                  </Button>
                  <Button
                    onClick={handleSaveExecLLMInsights}
                    isLoading={isSavingExecInsights}
                    disabled={isSavingExecInsights || isGeneratingExecInsights}
                    className="bg-brand-primary hover:bg-brand-primary/95 text-white text-xs py-2 px-4 inline-flex items-center gap-2 border-0"
                  >
                    Save Adjustments
                  </Button>
                </div>
              </div>

              {/* Creator Selector Tabs for Execution Audit */}
              <div className="flex flex-wrap gap-2 border-b border-brand-border/60 pb-3">
                <button
                  type="button"
                  onClick={() => setSelectedExecLlmInfluencerId(null)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                    selectedExecLlmInfluencerId === null
                      ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border-zinc-950 dark:border-white shadow-sm font-black"
                      : "bg-[var(--surface)] text-[var(--muted)] border-[var(--line)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)]"
                  }`}
                >
                  ✨ Campaign Audit Summary
                </button>
                {campaign.campaign_influencers?.map((ci: any) => (
                  <button
                    key={ci.id}
                    type="button"
                    onClick={() => setSelectedExecLlmInfluencerId(ci.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                      selectedExecLlmInfluencerId === ci.id
                        ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border-zinc-950 dark:border-white shadow-sm font-black"
                        : "bg-[var(--surface)] text-[var(--muted)] border-[var(--line)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)]"
                    }`}
                  >
                    {ci.influencer.display_name}
                  </button>
                ))}
              </div>

              {/* Form Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-3 space-y-1.5">
                  <label className="text-xs font-bold text-brand-muted uppercase tracking-wider block">
                    {selectedExecLlmInfluencerId === null ? "Campaign Qualitative Performance Summary" : "Creator Qualitative Performance Summary"}
                  </label>
                  <textarea
                    value={execLlmSummary}
                    onChange={(e) => setExecLlmSummary(e.target.value)}
                    placeholder="Click 'Run Performance Audit' to generate qualitative audit summary based on live comment streams..."
                    rows={4}
                    className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-3 focus:outline-none focus:border-brand-primary resize-y"
                  />
                </div>

                <div className="md:col-span-1 space-y-1.5">
                  <label className="text-xs font-bold text-brand-muted uppercase tracking-wider block">
                    General Public Opinion
                  </label>
                  <textarea
                    value={execLlmPublicOpinion}
                    onChange={(e) => setExecLlmPublicOpinion(e.target.value)}
                    placeholder="Audience's response sentiment..."
                    rows={3}
                    className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-3 focus:outline-none focus:border-brand-primary resize-y"
                  />
                </div>

                <div className="md:col-span-2 space-y-1.5">
                  <label className="text-xs font-bold text-brand-muted uppercase tracking-wider block">
                    Strategic Recommendations / Next Steps
                  </label>
                  <textarea
                    value={execLlmNextSteps}
                    onChange={(e) => setExecLlmNextSteps(e.target.value)}
                    placeholder="Actionable recommendations for future runs..."
                    rows={3}
                    className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-3 focus:outline-none focus:border-brand-primary resize-y"
                  />
                </div>

                {/* Comma-separated Keywords */}
                <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-brand-border/60">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-emerald-400 uppercase tracking-wider block">
                      Positive Resonance Keywords (Comma-separated)
                    </label>
                    <input
                      type="text"
                      value={execLlmPositiveKeywords}
                      onChange={(e) => setExecLlmPositiveKeywords(e.target.value)}
                      placeholder="e.g. delicious taste, very authentic, great promotion"
                      className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-brand-primary"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-rose-400 uppercase tracking-wider block">
                      Negative Friction Keywords (Comma-separated)
                    </label>
                    <input
                      type="text"
                      value={execLlmNegativeKeywords}
                      onChange={(e) => setExecLlmNegativeKeywords(e.target.value)}
                      placeholder="e.g. ad label, forced sponsor, delivery delay"
                      className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-brand-primary"
                    />
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* =================== SECTION 1: SPONSORED POST TRACKING =================== */}
          <Card className="p-0 overflow-hidden bg-brand-card border border-brand-border rounded-2xl shadow-md">
            <div className="p-5 border-b border-brand-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-extrabold text-brand-text">1. Sponsored Post Tracking</h3>
                <p className="text-xxs text-brand-muted mt-0.5">Live metrics of individual campaign posts with engagement breakdown.</p>
              </div>
              <div className="flex items-center gap-3">
                <select
                  value={postTrackingFilter}
                  onChange={(e) => setPostTrackingFilter(e.target.value)}
                  className="bg-brand-bg border border-brand-border text-brand-text text-xs rounded-xl px-3 py-1.5 font-bold focus:outline-none focus:border-brand-primary"
                >
                  <option value="all">All Creators</option>
                  {influencerList.map((inf: any) => (
                    <option key={inf.id} value={inf.id}>{inf.name}</option>
                  ))}
                </select>
                <Button
                  onClick={() => setIsModalOpen(true)}
                  variant="secondary"
                  className="py-1.5 px-3 text-xxs font-black uppercase tracking-wider border-brand-primary text-brand-primary hover:bg-brand-primary hover:text-white transition-all"
                >
                  + Add Post URL
                </Button>
              </div>
            </div>

            {filteredTrackingPosts.length === 0 ? (
              <div className="text-center py-16 text-brand-muted space-y-2">
                <p className="text-sm font-extrabold text-brand-text">No sponsored posts captured yet.</p>
                <p className="text-xs text-brand-muted">Click &quot;+ Add Post URL&quot; above to begin live tracking.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-brand-border text-brand-muted uppercase tracking-wider text-xxs font-black bg-brand-bg/80">
                      <th className="py-4 px-6 font-medium">Post</th>
                      <th className="py-4 px-4 font-medium">Creator</th>
                      <th className="py-4 px-4 font-medium">Platform</th>
                      <th className="py-4 px-4 font-medium">Date</th>
                      <th className="py-4 px-4 font-medium text-right">Reach (Views)</th>
                      <th className="py-4 px-4 font-medium text-right">Engagement</th>
                      <th className="py-4 px-4 font-medium text-right">ER %</th>
                      <th className="py-4 px-6 font-medium text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border/60">
                    {filteredTrackingPosts.map((p: any) => {
                      const totalPostEng = (p.likes || 0) + (p.comments_count || 0) + (p.shares || 0) + (p.saves || 0) + (p.retweets || 0);
                      const postER = p.views > 0 ? ((totalPostEng / p.views) * 100) : 0;
                      return (
                        <tr key={p.id} className="hover:bg-brand-bg/60 transition-colors">
                          <td className="py-4 px-6 whitespace-nowrap">
                            <a href={p.post_url} target="_blank" rel="noopener noreferrer" className="text-brand-primary hover:underline inline-flex items-center gap-1 font-bold text-xs max-w-[180px] truncate">
                              <ExternalLink size={13} className="flex-shrink-0" /> Post Link
                            </a>
                          </td>
                          <td className="py-4 px-4 whitespace-nowrap font-extrabold text-brand-text">{p.creator_name}</td>
                          <td className="py-4 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xxs font-bold uppercase bg-brand-bg border border-brand-border">
                              {p.platform === 'IG' ? 'Instagram' : p.platform === 'TT' ? 'TikTok' : 'Twitter/X'}
                            </span>
                          </td>
                          <td className="py-4 px-4 whitespace-nowrap text-brand-muted font-mono text-xxs">
                            {p.published_at ? new Date(p.published_at).toLocaleDateString() : new Date(p.created_at).toLocaleDateString()}
                          </td>
                          <td className="py-4 px-4 text-right font-mono font-black text-brand-text">{(p.views || 0).toLocaleString()}</td>
                          <td className="py-4 px-4 text-right font-mono text-brand-muted whitespace-nowrap text-xxs">
                            <span className="text-brand-text font-bold">{(p.likes || 0).toLocaleString()}</span> likes<br/>
                            <span className="text-brand-text font-bold">{(p.comments_count || 0).toLocaleString()}</span> comments<br/>
                            <span className="text-brand-text font-bold">{(p.shares || 0).toLocaleString()}</span> shares &bull; <span className="text-brand-text font-bold">{(p.saves || 0).toLocaleString()}</span> saves
                          </td>
                          <td className="py-4 px-4 text-right font-mono font-black text-emerald-400">{postER.toFixed(2)}%</td>
                          <td className="py-4 px-6 text-center whitespace-nowrap">
                            <Button variant="secondary" onClick={() => setSelectedPostIdForCompare(p.id)} className="py-1 px-2.5 text-xxs font-black uppercase tracking-wider border-brand-border hover:border-zinc-400 hover:text-[var(--text)] transition-colors shadow-sm">
                              Compare
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* =================== SECTION 2: CAMPAIGN-LEVEL PERFORMANCE =================== */}
          <Card className="p-6 bg-brand-card border border-brand-border rounded-2xl shadow-md space-y-4">
            <div>
              <h3 className="text-base font-extrabold text-brand-text">2. Campaign-Level Performance</h3>
              <p className="text-xxs text-brand-muted mt-0.5">Side-by-side comparison of proposal projections vs live actual campaign outcomes.</p>
            </div>
            <div className="overflow-x-auto rounded-xl border border-brand-border">
              <table className="w-full text-left border-collapse text-xs bg-brand-bg/40">
                <thead>
                  <tr className="border-b border-brand-border text-brand-muted uppercase text-xxs font-black bg-brand-bg/80">
                    <th className="p-4">Performance KPI</th>
                    <th className="p-4 text-right">Proposed</th>
                    <th className="p-4 text-right">Actual</th>
                    <th className="p-4 text-right">Variance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border/60">
                  {[
                    { label: 'Audience Reach (Followers)', proposed: campaign.estimated_reach || 0, actual: followersPool, fmt: 'num' },
                    { label: 'Total Views / Impressions', proposed: campaign.estimated_views || 0, actual: totalViews, fmt: 'num' },
                    { label: 'Gross Interactions (Engagement)', proposed: campaign.estimated_engagement || 0, actual: totalEngagement, fmt: 'num' },
                    { label: 'Audience Activity Rate (AAR)', proposed: campaign.estimated_aar || 0, actual: actualObservedAAR, fmt: 'pct' },
                    { label: 'Content Resonance (CR)', proposed: campaign.estimated_cr || 0, actual: actualObservedCR, fmt: 'pct' },
                    { label: 'Resonance Efficiency (RE)', proposed: campaign.estimated_re || 0, actual: actualObservedRE, fmt: 'pct' },
                  ].map((row, i) => {
                    const diff = row.actual - row.proposed;
                    const isPositive = diff >= 0;
                    return (
                      <tr key={i} className="hover:bg-brand-bg/60 transition-colors">
                        <td className="p-4 font-bold text-brand-text">{row.label}</td>
                        <td className="p-4 text-right font-mono text-brand-muted">{row.fmt === 'pct' ? `${Number(row.proposed).toFixed(2)}%` : Number(row.proposed).toLocaleString()}</td>
                        <td className="p-4 text-right font-mono font-bold text-brand-text">{row.fmt === 'pct' ? `${row.actual.toFixed(2)}%` : row.actual.toLocaleString()}</td>
                        <td className={`p-4 text-right font-mono font-bold ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {isPositive ? '+' : ''}{row.fmt === 'pct' ? `${diff.toFixed(2)}%` : diff.toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* =================== SECTION 3: CONTENT-LEVEL ANALYSIS =================== */}
          <Card className="p-0 overflow-hidden bg-brand-card border border-brand-border rounded-2xl shadow-md">
            <div className="p-5 border-b border-brand-border flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-brand-text">3. Content-Level Evaluations</h3>
                <p className="text-xxs text-brand-muted mt-0.5">Evaluation of all individual posts across X, TikTok, and Instagram.</p>
              </div>
              <select
                value={contentLevelFilter}
                onChange={(e) => setContentLevelFilter(e.target.value)}
                className="bg-brand-bg border border-brand-border text-brand-text text-xs rounded-xl px-3 py-1.5 font-bold focus:outline-none focus:border-brand-primary"
              >
                <option value="all">All Creators</option>
                {influencerList.map((inf: any) => (
                  <option key={inf.id} value={inf.id}>{inf.name}</option>
                ))}
              </select>
            </div>
            {filteredContentPosts.length === 0 ? (
              <div className="text-center py-16 text-brand-muted text-xs font-bold">No content items match this filter.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-brand-border text-brand-muted uppercase tracking-wider text-xxs font-black bg-brand-bg/80">
                      <th className="py-4 px-6 font-medium">Influencer</th>
                      <th className="py-4 px-4 font-medium">Platform</th>
                      <th className="py-4 px-4 font-medium">Post URL</th>
                      <th className="py-4 px-4 font-medium">Date Posted</th>
                      <th className="py-4 px-4 text-right font-medium">Views</th>
                      <th className="py-4 px-4 text-right font-medium">Likes</th>
                      <th className="py-4 px-4 text-right font-medium">Comments</th>
                      <th className="py-4 px-4 text-right font-medium">Shares</th>
                      <th className="py-4 px-4 text-right font-medium">Saves</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border/60">
                    {filteredContentPosts.map((p: any) => (
                      <tr key={p.id} className="hover:bg-brand-bg/60 transition-colors">
                        <td className="py-4 px-6 font-extrabold text-brand-text">{p.creator_name}</td>
                        <td className="py-4 px-4">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xxs font-black uppercase bg-brand-bg border border-brand-border">
                            {p.platform === 'IG' ? 'Instagram' : p.platform === 'TT' ? 'TikTok' : 'Twitter/X'}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <a href={p.post_url} target="_blank" rel="noopener noreferrer" className="text-brand-primary hover:underline inline-flex items-center gap-1 font-bold text-xs max-w-[200px] truncate">
                            <ExternalLink size={12} className="flex-shrink-0" /> {p.post_url}
                          </a>
                        </td>
                        <td className="py-4 px-4 text-brand-muted font-mono text-xxs">{p.published_at ? new Date(p.published_at).toLocaleDateString() : new Date(p.created_at).toLocaleDateString()}</td>
                        <td className="py-4 px-4 text-right font-mono font-black text-brand-text">{(p.views || 0).toLocaleString()}</td>
                        <td className="py-4 px-4 text-right font-mono font-bold text-brand-text">{(p.likes || 0).toLocaleString()}</td>
                        <td className="py-4 px-4 text-right font-mono font-bold text-brand-text">{(p.comments_count || 0).toLocaleString()}</td>
                        <td className="py-4 px-4 text-right font-mono text-brand-muted">{(p.shares || 0).toLocaleString()}</td>
                        <td className="py-4 px-4 text-right font-mono text-brand-muted">{(p.saves || 0).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* =================== SECTION 4: SENTIMENT-LEVEL ANALYSIS =================== */}
          <Card className="p-0 overflow-hidden bg-brand-card border border-brand-border rounded-2xl shadow-md">
            <div className="p-5 border-b border-brand-border flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-brand-text">4. Sentiment-Level Analysis</h3>
                <p className="text-xxs text-brand-muted mt-0.5">Click Positive or Negative counts to drill down into sample comments per platform.</p>
              </div>
              <select
                value={sentimentLevelFilter}
                onChange={(e) => setSentimentLevelFilter(e.target.value)}
                className="bg-brand-bg border border-brand-border text-brand-text text-xs rounded-xl px-3 py-1.5 font-bold focus:outline-none focus:border-brand-primary"
              >
                <option value="all">All Creators</option>
                {influencerList.map((inf: any) => (
                  <option key={inf.id} value={inf.id}>{inf.name}</option>
                ))}
              </select>
            </div>
            {filteredSentimentStats.length === 0 ? (
              <div className="text-center py-16 text-brand-muted text-xs font-bold">No sentiment metrics match this filter.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-brand-border text-brand-muted uppercase tracking-wider text-xxs font-black bg-brand-bg/80">
                      <th className="py-4 px-6 font-medium">Influencer</th>
                      <th className="py-4 px-4 text-center font-medium">Positive</th>
                      <th className="py-4 px-4 text-center font-medium">Negative</th>
                      <th className="py-4 px-4 text-center font-medium">Neutral</th>
                      <th className="py-4 px-4 text-right font-medium">Total Reach</th>
                      <th className="py-4 px-4 text-right font-medium">Total Comments</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border/60">
                    {filteredSentimentStats.map((stat: any) => {
                      const totalSentC = stat.pos + stat.neg + stat.neu;
                      const posPct = totalSentC > 0 ? Math.round((stat.pos / totalSentC) * 100) : 0;
                      const negPct = totalSentC > 0 ? Math.round((stat.neg / totalSentC) * 100) : 0;
                      return (
                        <tr key={stat.influencerId} className="hover:bg-brand-bg/60 transition-colors">
                          <td className="py-4 px-6 font-extrabold text-brand-text">{stat.name}</td>
                          <td className="py-4 px-4 text-center whitespace-nowrap">
                            <button type="button" onClick={() => openSentimentModal(String(stat.influencerId), 'POS')} className="px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-black font-mono transition-all text-xxs inline-flex items-center gap-1 shadow-sm cursor-pointer">
                              {stat.pos} ({posPct}%)
                            </button>
                          </td>
                          <td className="py-4 px-4 text-center whitespace-nowrap">
                            <button type="button" onClick={() => openSentimentModal(String(stat.influencerId), 'NEG')} className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 font-black font-mono transition-all text-xxs inline-flex items-center gap-1 shadow-sm cursor-pointer">
                              {stat.neg} ({negPct}%)
                            </button>
                          </td>
                          <td className="py-4 px-4 text-center font-mono font-bold text-brand-muted">{stat.neu}</td>
                          <td className="py-4 px-4 text-right font-mono font-black text-brand-text">{stat.views.toLocaleString()}</td>
                          <td className="py-4 px-4 text-right font-mono font-bold text-brand-text">{stat.comments.toLocaleString()}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* =================== SECTION 5: CREATOR PERFORMANCE =================== */}
          <Card className="p-0 overflow-hidden bg-brand-card border border-brand-border rounded-2xl shadow-md">
            <div className="p-5 border-b border-brand-border flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-brand-text">5. Creator Performance</h3>
                <p className="text-xxs text-brand-muted mt-0.5">Aggregated engagement metrics per creator across all platforms.</p>
              </div>
              <select
                value={creatorPerformanceFilter}
                onChange={(e) => setCreatorPerformanceFilter(e.target.value)}
                className="bg-brand-bg border border-brand-border text-brand-text text-xs rounded-xl px-3 py-1.5 font-bold focus:outline-none focus:border-brand-primary"
              >
                <option value="all">All Creators</option>
                {influencerList.map((inf: any) => (
                  <option key={inf.id} value={inf.id}>{inf.name}</option>
                ))}
              </select>
            </div>
            {filteredCreatorPerformance.length === 0 ? (
              <div className="text-center py-16 text-brand-muted text-xs font-bold">No performance metrics match this filter.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-brand-border text-brand-muted uppercase tracking-wider text-xxs font-black bg-brand-bg/80">
                      <th className="py-4 px-6 font-medium">Influencer</th>
                      <th className="py-4 px-4 text-center font-medium">No. of Posts</th>
                      <th className="py-4 px-4 text-right font-medium">Total Engagement</th>
                      <th className="py-4 px-4 text-right font-medium">Total Views</th>
                      <th className="py-4 px-4 text-right font-medium">Shares</th>
                      <th className="py-4 px-4 text-right font-medium">Saves</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border/60">
                    {filteredCreatorPerformance.map((stat: any) => (
                      <tr key={stat.influencerId} className="hover:bg-brand-bg/60 transition-colors">
                        <td className="py-4 px-6 font-extrabold text-brand-text">{stat.name}</td>
                        <td className="py-4 px-4 text-center font-mono font-bold text-brand-text">{stat.postsCount}</td>
                        <td className="py-4 px-4 text-right font-mono font-black text-purple-400">{stat.engagement.toLocaleString()}</td>
                        <td className="py-4 px-4 text-right font-mono font-black text-brand-text">{stat.views.toLocaleString()}</td>
                        <td className="py-4 px-4 text-right font-mono font-bold text-brand-muted">{stat.shares.toLocaleString()}</td>
                        <td className="py-4 px-4 text-right font-mono font-bold text-brand-muted">{stat.saves.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Live Lexicon Comment Stream */}
          <Card className="p-0 overflow-hidden bg-brand-card border border-brand-border rounded-2xl shadow-md">
            <div className="p-5 border-b border-brand-border flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-brand-text">Live Comment Stream</h3>
                <p className="text-xxs text-brand-muted mt-0.5">Real-time comments categorized by sentiment models.</p>
              </div>
              <span className="text-xxs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block animate-pulse" /> Live Feed
              </span>
            </div>
            {recentComments.length === 0 ? (
              <div className="text-center py-12 text-brand-muted text-xs font-bold">
                No comments in stream yet. Comments will populate automatically as live polling cycles complete.
              </div>
            ) : (
              <div className="divide-y divide-brand-border/60">
                {recentComments.map((c: any) => {
                  const isPos = c.sentiment === 'POS' || c.sentiment === 'POSITIVE';
                  const isNeg = c.sentiment === 'NEG' || c.sentiment === 'NEGATIVE';
                  const showEmotion = c.emotion_category && c.emotion_category.toUpperCase() !== 'NEUTRAL';
                  return (
                    <div key={c.id} className="p-4 flex items-start justify-between gap-4 hover:bg-brand-bg/50 transition-colors">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-brand-text font-mono">@{c.author_handle || 'user'}</span>
                          {showEmotion && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-zinc-100 text-zinc-900 border border-zinc-200 dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700">
                              {c.emotion_category}
                            </span>
                          )}
                          {c.brand_mentioned && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-blue-500/20 text-blue-300 border border-blue-500/30">
                              Brand Mention
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-brand-text/90 font-medium leading-relaxed">{c.text}</p>
                        <span className="text-[10px] text-brand-muted block">On creator post by <strong className="text-brand-text">{c.influencer_name}</strong></span>
                      </div>
                      <span className={`px-2.5 py-1 rounded-lg text-xxs font-black uppercase tracking-wider flex-shrink-0 border ${
                        isPos ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' :
                        isNeg ? 'bg-rose-500/20 text-rose-400 border-rose-500/30' :
                        'bg-slate-500/20 text-slate-300 border-slate-500/30'
                      }`}>
                        {isPos ? 'POS' : isNeg ? 'NEG' : 'NEU'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 3: CAMPAIGN ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="space-y-8">
          {isLoadingAnalytics || !analyticsData ? (
            <div className="flex flex-col items-center justify-center py-20 text-brand-muted gap-2.5">
              <RefreshCw className="animate-spin text-brand-primary" size={24} />
              <span className="text-sm font-extrabold text-brand-text">Compiling campaign analytics & telemetry logs...</span>
            </div>
          ) : (
            <>
              {/* Budget & Scraper Stats */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="p-5 bg-brand-card border border-brand-border rounded-2xl shadow-sm space-y-2">
                  <span className="text-xxs font-black text-brand-muted uppercase tracking-wider block">API Credits & Cost Used</span>
                  <span className="text-3xl font-black text-brand-text font-mono block">
                    {analyticsData.budget_used_24h.toFixed(1)} <span className="text-xs font-bold text-brand-muted">credits</span>
                  </span>
                  <div className="w-full h-2 bg-brand-bg rounded-full overflow-hidden border border-brand-border mt-1">
                    <div className="h-full bg-gradient-to-r from-brand-primary to-emerald-400 rounded-full" style={{ width: `${Math.min(100, Math.max(10, analyticsData.budget_pct || 15))}%` }} />
                  </div>
                </Card>

                <Card className="p-5 bg-brand-card border border-brand-border rounded-2xl shadow-sm space-y-2">
                  <span className="text-xxs font-black text-brand-muted uppercase tracking-wider block">Completed Ingestion Tasks</span>
                  <span className="text-3xl font-black text-emerald-400 font-mono block">
                    {analyticsData.overall_stats.total_completed_jobs}
                  </span>
                  <span className="text-xxs font-bold text-brand-muted block">Successful API & polling syncs</span>
                </Card>

                <Card className="p-5 bg-brand-card border border-brand-border rounded-2xl shadow-sm space-y-2">
                  <span className="text-xxs font-black text-brand-muted uppercase tracking-wider block">Active Monitored Deliverables</span>
                  <span className="text-3xl font-black text-emerald-500 font-mono block">
                    {analyticsData.overall_stats.total_monitoring_posts}
                  </span>
                  <span className="text-xxs font-bold text-brand-muted block">Scheduled in background loop</span>
                </Card>
              </div>

              {/* Scraper Jobs Logs Table */}
              <Card className="p-0 overflow-hidden bg-brand-card border border-brand-border rounded-2xl shadow-md">
                <div className="p-5 border-b border-brand-border">
                  <h3 className="text-base font-extrabold text-brand-text">Recent Sync & Polling Logs</h3>
                  <p className="text-xxs text-brand-muted mt-0.5">Real-time operational audit trail of background worker calls.</p>
                </div>
                {analyticsData.jobs_logs.length === 0 ? (
                  <div className="text-center py-12 text-brand-muted text-xs font-bold">No sync jobs logged yet for this campaign.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-brand-border text-brand-muted uppercase tracking-wider text-xxs font-black bg-brand-bg/80">
                          <th className="py-3.5 px-6 font-medium">Job ID & Entity</th>
                          <th className="py-3.5 px-4 font-medium">Provider</th>
                          <th className="py-3.5 px-4 font-medium">Status</th>
                          <th className="py-3.5 px-4 font-medium text-right">Cost Credits</th>
                          <th className="py-3.5 px-6 font-medium text-right">Timestamp</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-brand-border/60">
                        {analyticsData.jobs_logs.map((job) => (
                          <tr key={job.id} className="hover:bg-brand-bg/60 transition-colors font-mono">
                            <td className="py-3.5 px-6 whitespace-nowrap text-brand-text font-bold">#{job.id} - {job.entity_name}</td>
                            <td className="py-3.5 px-4 whitespace-nowrap text-brand-muted font-bold">{job.provider || 'Apify / Basic'}</td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span className={`px-2 py-0.5 rounded text-xxs font-black ${job.status === 'DONE' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                                {job.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-brand-text">{job.cost_credits.toFixed(1)} cr</td>
                            <td className="py-3.5 px-6 text-right whitespace-nowrap text-brand-muted text-xxs">{job.created_at ? new Date(job.created_at).toLocaleTimeString() : 'Recent'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      )}

      {/* Capture Deliverable Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Capture Sponsored Deliverable URL"
      >
        {errorMsg && (
          <div className="bg-sentiment-neg/10 border border-sentiment-neg/30 text-sentiment-neg text-xs font-bold px-4 py-3 rounded-xl mb-4">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleCaptureLink} className="space-y-4">
          <div>
            <label className="text-xs font-extrabold text-brand-muted uppercase block mb-1">
              Assign Creator Profile *
            </label>
            <select
              value={campaignInfId}
              onChange={(e) => setCampaignInfId(e.target.value)}
              required
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm font-bold rounded-xl px-4 py-2.5 focus:outline-none focus:border-brand-primary cursor-pointer"
            >
              <option value="" disabled>Select creator from roster...</option>
              {creatorOptions.map(o => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-extrabold text-brand-muted uppercase block mb-1">
              Sponsored Post URL (Instagram, TikTok, X) *
            </label>
            <input
              type="url"
              value={postUrl}
              onChange={(e) => setPostUrl(e.target.value)}
              required
              placeholder="https://www.instagram.com/p/..."
              className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-brand-primary"
            />
            <span className="text-xxs text-brand-muted block mt-1">
              Sentimentri AI will automatically begin collecting engagement metrics and ingesting comments for Lexicon sentiment analysis.
            </span>
          </div>

          <div className="pt-4 border-t border-brand-border flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)} className="py-2.5 px-5 text-xs font-bold">
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting} className="py-2.5 px-6 text-xs font-extrabold bg-brand-primary text-white shadow-md">
              Capture & Monitor
            </Button>
          </div>
        </form>
      </Modal>

      {/* Comparison Modal vs Organic Benchmark */}
      <Modal
        isOpen={Boolean(selectedPostIdForCompare)}
        onClose={() => { setSelectedPostIdForCompare(null); setComparisonData(null); }}
        title="Sponsored vs Organic Baseline Comparison"
      >
        <div className="space-y-6">
          {isLoadingCompare ? (
            <div className="flex items-center justify-center py-12 text-brand-muted gap-2">
              <RefreshCw className="animate-spin text-brand-primary" size={20} />
              <span className="text-xs font-bold">Analyzing algorithmic performance vs creator baseline...</span>
            </div>
          ) : !comparisonData ? (
            <div className="text-center py-12 text-brand-muted space-y-3">
              <p className="text-sm font-semibold text-rose-400">Failed to load comparison data</p>
              <p className="text-xs">No benchmark comparison could be loaded for this post.</p>
              <div className="pt-2">
                <Button variant="secondary" onClick={() => { setSelectedPostIdForCompare(null); setComparisonData(null); }}>
                  Close
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-[var(--surface-hover)] border border-[var(--line)] flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-extrabold text-brand-text">Resonance Efficiency Rating</h4>
                  <span className="text-xxs text-brand-muted">Performance compared against organic post average</span>
                </div>
                <span className="text-2xl font-black text-[var(--text)] font-mono">
                  {comparisonData.resonance_efficiency !== undefined ? `${comparisonData.resonance_efficiency.toFixed(1)}%` : '0.0%'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 bg-brand-bg rounded-xl border border-brand-border space-y-1">
                  <span className="text-xxs text-brand-muted uppercase font-bold block">Sponsored Post Views</span>
                  <strong className="text-base font-black text-brand-text font-mono block">
                    {comparisonData.sponsored_views !== undefined ? comparisonData.sponsored_views.toLocaleString() : '0'}
                  </strong>
                  {comparisonData.views_diff_pct !== undefined && (
                    <span className={`text-xxs font-bold block ${comparisonData.views_diff_pct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {comparisonData.views_diff_pct >= 0 ? '+' : ''}{comparisonData.views_diff_pct.toFixed(1)}% {comparisonData.views_diff_pct >= 0 ? 'above' : 'below'} organic norm
                    </span>
                  )}
                </div>

                <div className="p-3.5 bg-brand-bg rounded-xl border border-brand-border space-y-1">
                  <span className="text-xxs text-brand-muted uppercase font-bold block">Organic Benchmark Average</span>
                  <strong className="text-base font-black text-brand-muted font-mono block">
                    {comparisonData.organic_avg_views !== undefined ? comparisonData.organic_avg_views.toLocaleString() : '0'}
                  </strong>
                  <span className="text-xxs text-brand-muted block">Calculated from last 10 posts</span>
                </div>

                <div className="p-3.5 bg-brand-bg rounded-xl border border-brand-border space-y-1">
                  <span className="text-xxs text-brand-muted uppercase font-bold block">Sponsored Engagement Rate</span>
                  <strong className="text-base font-black text-emerald-400 font-mono block">
                    {comparisonData.sponsored_eng_rate !== undefined ? `${comparisonData.sponsored_eng_rate.toFixed(2)}%` : '0.00%'}
                  </strong>
                </div>

                <div className="p-3.5 bg-brand-bg rounded-xl border border-brand-border space-y-1">
                  <span className="text-xxs text-brand-muted uppercase font-bold block">Organic Engagement Rate</span>
                  <strong className="text-base font-black text-brand-muted font-mono block">
                    {comparisonData.organic_eng_rate !== undefined ? `${comparisonData.organic_eng_rate.toFixed(2)}%` : '0.00%'}
                  </strong>
                </div>
              </div>

              <div className="text-right pt-3 border-t border-brand-border">
                <Button onClick={() => { setSelectedPostIdForCompare(null); setComparisonData(null); }} className="py-2 px-5 text-xs font-bold bg-brand-primary text-white">
                  Close Comparison
                </Button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Stop Campaign Confirmation Modal */}
      <Modal
        isOpen={isStopConfirmOpen}
        onClose={() => setIsStopConfirmOpen(false)}
        title="Pause Live Execution Tracking"
      >
        <div className="space-y-5 text-center p-2">
          <div className="w-14 h-14 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-400 shadow-sm">
            <AlertTriangle size={26} />
          </div>
          <div className="space-y-2">
            <h4 className="text-base font-black text-brand-text">Pause monitoring for &quot;{campaign.name}&quot;?</h4>
            <p className="text-xs text-brand-muted leading-relaxed font-medium">
              Pausing execution will suspend automated background polling and Lexicon NLP auditing on all deliverable links.
            </p>
          </div>
          <div className="flex items-center gap-3 pt-4 border-t border-brand-border">
            <Button variant="secondary" onClick={() => setIsStopConfirmOpen(false)} className="flex-1 py-2.5 text-xs font-bold">
              Keep Active
            </Button>
            <Button onClick={executeStopCampaign} isLoading={isTogglingStatus} className="flex-1 py-2.5 text-xs font-extrabold bg-rose-500 hover:bg-rose-600 text-white border-0 shadow-md">
              Confirm Pause
            </Button>
          </div>
        </div>
      </Modal>

      {/* Top 20 Sentiment Comments Drilldown Modal */}
      <Modal
        isOpen={sentimentModalOpen}
        onClose={() => setSentimentModalOpen(false)}
        title={`${sentimentModalType === 'POS' ? 'Top Positive' : 'Top Negative'} Comments Drilldown`}
        maxWidth="max-w-5xl"
      >
        <div className="space-y-5">
          {/* Modal Header Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-brand-bg/60 rounded-xl border border-brand-border">
            <div>
              <span className="text-xxs font-black text-brand-muted uppercase tracking-wider block">Audited Creator</span>
              <h4 className="text-sm font-black text-brand-text">
                {sentimentModalInfluencerId === 'all' 
                  ? 'All Campaign Creators' 
                  : (influencerList.find((i: any) => String(i.id) === sentimentModalInfluencerId)?.name || 'Campaign Creator')}
              </h4>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openSentimentModal(sentimentModalInfluencerId, 'POS')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all border ${
                  sentimentModalType === 'POS'
                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 shadow-sm'
                    : 'bg-brand-card text-brand-muted border-brand-border hover:text-brand-text'
                }`}
              >
                Top Positive
              </button>
              <button
                type="button"
                onClick={() => openSentimentModal(sentimentModalInfluencerId, 'NEG')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all border ${
                  sentimentModalType === 'NEG'
                    ? 'bg-rose-500/20 text-rose-400 border-rose-500/40 shadow-sm'
                    : 'bg-brand-card text-brand-muted border-brand-border hover:text-brand-text'
                }`}
              >
                Top Negative
              </button>
            </div>
          </div>

          {/* Loading state */}
          {isLoadingSentimentModalComments ? (
            <div className="py-16 text-center text-brand-muted space-y-3">
              <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs font-bold">Fetching top 20 sample comments per platform...</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Platforms */}
              {[
                { key: 'IG', name: 'Instagram', badgeBg: 'bg-pink-500/10 text-pink-400 border-pink-500/20', comments: sentimentModalComments.IG || [] },
                { key: 'TT', name: 'TikTok', badgeBg: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20', comments: sentimentModalComments.TT || [] },
                { key: 'X', name: 'Twitter / X', badgeBg: 'bg-blue-500/10 text-blue-400 border-blue-500/20', comments: sentimentModalComments.X || [] },
              ].map((platform) => (
                <div key={platform.key} className="bg-brand-bg/40 rounded-xl border border-brand-border flex flex-col h-[420px]">
                  <div className="p-3.5 border-b border-brand-border flex items-center justify-between">
                    <span className={`px-2.5 py-0.5 rounded text-xxs font-black uppercase border ${platform.badgeBg}`}>
                      {platform.name}
                    </span>
                    <span className="text-xxs font-bold font-mono text-brand-muted">
                      {platform.comments.length} comments
                    </span>
                  </div>

                  <div className="p-3 overflow-y-auto space-y-2.5 flex-1 divide-y divide-brand-border/40">
                    {platform.comments.length === 0 ? (
                      <div className="text-center py-12 text-brand-muted text-xxs font-bold">
                        No {sentimentModalType === 'POS' ? 'positive' : 'negative'} comments found.
                      </div>
                    ) : (
                      platform.comments.map((c: any) => (
                        <div key={c.id} className="pt-2 first:pt-0 space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xxs font-extrabold text-brand-text font-mono truncate">
                              @{c.author_handle}
                            </span>
                            <div className="flex items-center gap-1 flex-shrink-0">
                              {c.emotion_category && c.emotion_category.toUpperCase() !== 'NEUTRAL' && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-zinc-100 text-zinc-900 border border-zinc-200 dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700">
                                  {c.emotion_category}
                                </span>
                              )}
                              {c.brand_mentioned && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-blue-500/20 text-blue-300">
                                  Brand
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="text-xs text-brand-text/90 font-medium leading-relaxed bg-brand-bg/60 p-2 rounded-lg border border-brand-border/40">
                            {c.text}
                          </p>
                          <div className="flex items-center justify-between text-[10px] text-brand-muted pt-0.5">
                            <span>Creator: <strong className="text-brand-text font-bold">{c.influencer_name}</strong></span>
                            {c.post_url && (
                              <a href={c.post_url} target="_blank" rel="noopener noreferrer" className="text-brand-primary hover:underline inline-flex items-center gap-0.5 font-bold">
                                <ExternalLink size={10} /> View Post
                              </a>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="text-right pt-2 border-t border-brand-border">
            <Button onClick={() => setSentimentModalOpen(false)} className="py-2 px-5 text-xs font-bold bg-brand-primary text-white">
              Close Comments
            </Button>
          </div>
        </div>
      </Modal>

      {/* Interactive Report Download Progress Modal */}
      <ReportProgressModal
        isOpen={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        reportType={downloadReportType}
        progress={downloadProgress}
        stage={downloadStage}
        elapsedSeconds={downloadElapsed}
        status={downloadStatus}
        errorMessage={downloadErrorMessage}
      />
    </div>
  );
}
