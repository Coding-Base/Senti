'use client';

import { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api, BASE_URL } from '@/lib/api';
import { useToastStore } from '@/stores/toastStore';
import {
  Campaign,
  Influencer,
  GlobalInfluencerSearchResult,
  CampaignInfluencer,
  CampaignComment,
  CampaignAnalyticsData,
} from '@/lib/types';
import { useAuthStore } from '@/stores/authStore';

/* All data loading, polling and actions for the campaign detail page.
   The page and its sections in ./_components only read from what this returns. */
export function useCampaignDetail() {
  const { id } = useParams();
  const router = useRouter();
  const { token, activeWorkspace } = useAuthStore();
  const { addToast } = useToastStore();

  const [activeTab, setActiveTab] = useState<'proposal' | 'execution' | 'analytics'>('execution');
  const [hasSetDefaultTab, setHasSetDefaultTab] = useState(false);

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [workspaceInfluencers, setWorkspaceInfluencers] = useState<(Influencer | GlobalInfluencerSearchResult)[]>([]);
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

    workspaceInfluencers.forEach(inf => {
      const wsInfId = 'workspace_influencer_id' in inf ? inf.workspace_influencer_id : null;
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
      } catch (err) {
        console.error('Failed to load comparison benchmarks:', err);
        setComparisonData(null);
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
                  const link = document.createElement('a');
                  link.href = dlUrl;
                  link.download = `report_${report.id}.pdf`;
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);
                }
              } catch (dlErr) {
                console.error('Direct download error:', dlErr);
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

  return {
    activeTab,
    setActiveTab,
    hasSetDefaultTab,
    setHasSetDefaultTab,
    campaign,
    setCampaign,
    workspaceInfluencers,
    setWorkspaceInfluencers,
    recentComments,
    setRecentComments,
    analyticsData,
    setAnalyticsData,
    isLoading,
    setIsLoading,
    isLoadingAnalytics,
    setIsLoadingAnalytics,
    isTogglingStatus,
    setIsTogglingStatus,
    isApproving,
    setIsApproving,
    isCompilingReport,
    setIsCompilingReport,
    postTrackingFilter,
    setPostTrackingFilter,
    contentLevelFilter,
    setContentLevelFilter,
    sentimentLevelFilter,
    setSentimentLevelFilter,
    creatorPerformanceFilter,
    setCreatorPerformanceFilter,
    sentimentModalOpen,
    setSentimentModalOpen,
    sentimentModalInfluencerId,
    setSentimentModalInfluencerId,
    sentimentModalType,
    setSentimentModalType,
    sentimentModalComments,
    setSentimentModalComments,
    isLoadingSentimentModalComments,
    setIsLoadingSentimentModalComments,
    isModalOpen,
    setIsModalOpen,
    isStopConfirmOpen,
    setIsStopConfirmOpen,
    moreMenuOpen,
    setMoreMenuOpen,
    campaignInfId,
    setCampaignInfId,
    postUrl,
    setPostUrl,
    isSubmitting,
    setIsSubmitting,
    errorMsg,
    setErrorMsg,
    selectedPostIdForCompare,
    setSelectedPostIdForCompare,
    comparisonData,
    setComparisonData,
    isLoadingCompare,
    setIsLoadingCompare,
    llmSummary,
    setLlmSummary,
    llmPublicOpinion,
    setLlmPublicOpinion,
    llmPrediction,
    setLlmPrediction,
    llmTopPositive,
    setLlmTopPositive,
    llmTopNegative,
    setLlmTopNegative,
    llmPositiveKeywords,
    setLlmPositiveKeywords,
    llmNegativeKeywords,
    setLlmNegativeKeywords,
    llmCreatorsAnalysis,
    setLlmCreatorsAnalysis,
    selectedLlmInfluencerId,
    setSelectedLlmInfluencerId,
    isGeneratingInsights,
    setIsGeneratingInsights,
    isSavingInsights,
    setIsSavingInsights,
    execLlmSummary,
    setExecLlmSummary,
    execLlmPublicOpinion,
    setExecLlmPublicOpinion,
    execLlmNextSteps,
    setExecLlmNextSteps,
    execLlmPositiveKeywords,
    setExecLlmPositiveKeywords,
    execLlmNegativeKeywords,
    setExecLlmNegativeKeywords,
    selectedExecLlmInfluencerId,
    setSelectedExecLlmInfluencerId,
    isGeneratingExecInsights,
    setIsGeneratingExecInsights,
    isSavingExecInsights,
    setIsSavingExecInsights,
    downloadModalOpen,
    setDownloadModalOpen,
    downloadProgress,
    setDownloadProgress,
    downloadStage,
    setDownloadStage,
    downloadElapsed,
    setDownloadElapsed,
    downloadStatus,
    setDownloadStatus,
    downloadReportType,
    setDownloadReportType,
    downloadErrorMessage,
    setDownloadErrorMessage,
    router,
    openSentimentModal,
    currencySymbol,
    loadCampaign,
    loadCampaignAnalytics,
    creatorOptions,
    handleApproveProposal,
    handleToggleCampaignStatus,
    executeStopCampaign,
    handleCaptureLink,
    handleGenerateLLMInsights,
    handleSaveLLMInsights,
    handleGenerateExecLLMInsights,
    handleSaveExecLLMInsights,
    handleUpdateCreatorAnalysis,
    handleUpdateComment,
    handleDownloadPDF,
    id,
    token,
    activeWorkspace,
    addToast,
  };
}
