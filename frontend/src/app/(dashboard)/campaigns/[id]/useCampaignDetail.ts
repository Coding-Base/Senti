'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api, BASE_URL, InsufficientCreditsError } from '@/lib/api';
import { useToastStore } from '@/stores/toastStore';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { usePaywallStore } from '@/stores/paywallStore';
import { compileReportApi } from '@/hooks/mutations/useReportMutations';
import { fetchReportStatus } from '@/hooks/queries/useReports';
import {
  Campaign,
  Influencer,
  CampaignInfluencer,
  CampaignComment,
  CampaignAnalyticsData,
  TrackedPost,
  UpdateCampaignPayload,
} from '@/lib/types';
import {
  useCampaign,
  useCampaignAnalytics,
  useCampaignComments,
  useCampaignPostComparison,
  useSentimentModalComments,
} from '@/hooks/queries/useCampaigns';
import { useInfluencers } from '@/hooks/queries/useInfluencers';
import { getCurrencySymbol } from '@/lib/currency';
import {
  useApproveCampaign,
  useRestartCampaign,
  useStopCampaign,
  useEndCampaign,
  useCaptureLink,
  useAddInfluencer,
  useUpdateCampaign,
  useUpdateInfluencerFee,
  useRemoveInfluencer,
  useGenerateInsights,
  useSaveInsights,
  useGenerateExecInsights,
  useSaveExecInsights,
} from '@/hooks/mutations/useCampaignMutations';
import { useWalkthroughStore } from '@/stores/walkthroughStore';
import {
  buildDemoCampaign,
  DEMO_ANALYTICS_DATA,
  DEMO_COMMENTS,
  DEMO_INFLUENCER,
} from '@/lib/walkthrough/demoData';
import {
  downloadSampleExecutivePdf,
  downloadSampleProposalPdf,
} from '@/lib/walkthrough/sampleDeliverables';

/**
 * Decomposed, reactive hook for the campaign detail domain.
 * Completely replaces imperative useEffect fetch chains with TanStack Query v5 hooks.
 */
export function useCampaignDetail() {
  const { id } = useParams();
  const router = useRouter();
  const { token, activeWorkspace } = useAuthStore();
  const { addToast } = useToastStore();
  const campaignId = Array.isArray(id) ? id[0] : id;
  const isDemo = campaignId === 'demo';
  const queryCampaignId = isDemo ? undefined : campaignId;

  const {
    isActive: isWalkthroughActive,
    demoCampaignStatus,
    demoHasAddedPost,
    demoHasProposalAudit,
    demoHasExecAudit,
    demoActiveTab,
    setDemoCampaignStatus,
    setDemoHasAddedPost,
    setDemoHasProposalAudit,
    setDemoHasExecAudit,
    setDemoActiveTab,
  } = useWalkthroughStore();

  // Active Tab
  const [activeTab, setActiveTabState] = useState<'proposal' | 'execution' | 'analytics'>('execution');
  const setActiveTab = (tab: 'proposal' | 'execution' | 'analytics') => {
    setActiveTabState(tab);
    if (isDemo && isWalkthroughActive) {
      setDemoActiveTab(tab);
    }
  };
  useEffect(() => {
    if (isDemo && isWalkthroughActive) {
      setActiveTabState(demoActiveTab);
    }
  }, [isDemo, isWalkthroughActive, demoActiveTab]);
  const [hasSetDefaultTab, setHasSetDefaultTab] = useState(false);

  // Interval cleanup reference
  const activeIntervalsRef = useRef<NodeJS.Timeout[]>([]);
  const compileSessionIdRef = useRef(0);

  useEffect(() => {
    return () => {
      activeIntervalsRef.current.forEach(clearInterval);
    };
  }, []);

  // Queries
  const {
    data: fetchedCampaign,
    isLoading: isFetchingCampaign,
    isError: isCampaignFetchError,
    error,
    refetch: loadCampaign,
  } = useCampaign(queryCampaignId);

  const demoCampaign = useMemo(
    () =>
      isDemo
        ? buildDemoCampaign({
            status: demoCampaignStatus,
            hasAddedPost: demoHasAddedPost,
            hasProposalAudit: demoHasProposalAudit,
            hasExecAudit: demoHasExecAudit,
          })
        : undefined,
    [isDemo, demoCampaignStatus, demoHasAddedPost, demoHasProposalAudit, demoHasExecAudit]
  );

  const campaign = isDemo ? demoCampaign : fetchedCampaign;
  const isCampaignLoading = isDemo ? false : isFetchingCampaign;
  const isError = isDemo ? false : isCampaignFetchError;

  const {
    data: fetchedAnalyticsData,
    isLoading: isFetchingAnalytics,
    refetch: loadCampaignAnalytics,
  } = useCampaignAnalytics(queryCampaignId, !isDemo && activeTab === 'analytics');
  const analyticsData = isDemo ? DEMO_ANALYTICS_DATA : fetchedAnalyticsData;
  const isLoadingAnalytics = isDemo ? false : isFetchingAnalytics;

  const {
    data: recentCommentsData,
    refetch: loadRecentComments,
  } = useCampaignComments(queryCampaignId, undefined, !isDemo && activeTab === 'execution');
  const recentComments = useMemo(
    () => (isDemo ? DEMO_COMMENTS : recentCommentsData || []),
    [isDemo, recentCommentsData]
  );

  const wsId = campaign?.workspace || activeWorkspace?.id;
  const { data: rosterData } = useInfluencers({ workspaceId: isDemo ? undefined : wsId });
  const workspaceInfluencers = useMemo(
    () => (isDemo ? [DEMO_INFLUENCER] : rosterData || []),
    [isDemo, rosterData]
  );

  // Mutations
  const approveMutation = useApproveCampaign(campaignId);
  const restartMutation = useRestartCampaign(campaignId);
  const stopMutation = useStopCampaign(campaignId);
  const endMutation = useEndCampaign(campaignId);
  const captureLinkMutation = useCaptureLink(campaignId);
  const addInfluencerMutation = useAddInfluencer(campaignId);
  const updateCampaignMutation = useUpdateCampaign(campaignId);
  const updateInfluencerFeeMutation = useUpdateInfluencerFee(campaignId);
  const removeInfluencerMutation = useRemoveInfluencer(campaignId);
  const generateInsightsMutation = useGenerateInsights(campaignId);
  const saveInsightsMutation = useSaveInsights(campaignId);
  const generateExecInsightsMutation = useGenerateExecInsights(campaignId);
  const saveExecInsightsMutation = useSaveExecInsights(campaignId);

  const { brands: workspaceBrands } = useWorkspaceStore();
  const isTogglingStatus = restartMutation.isPending || stopMutation.isPending;
  const isEndingCampaign = endMutation.isPending;
  const isApproving = approveMutation.isPending;
  const [isEndConfirmOpen, setIsEndConfirmOpen] = useState(false);
  const [isCompilingReport, setIsCompilingReport] = useState(false);

  // Edit Campaign & Roster Management Modal States
  const [isEditCampaignOpen, setIsEditCampaignOpen] = useState(false);
  const [isAddCreatorOpen, setIsAddCreatorOpen] = useState(false);
  const [editingCreator, setEditingCreator] = useState<CampaignInfluencer | null>(null);
  const [removingCreator, setRemovingCreator] = useState<CampaignInfluencer | null>(null);

  const canManageCampaign = activeWorkspace?.user_role !== 'VIEWER';
  const isCampaignEditable = Boolean(
    canManageCampaign &&
      campaign &&
      ['PROPOSAL', 'DRAFT', 'APPROVED', 'ACTIVE', 'STOPPED'].includes(campaign.status)
  );
  const allocatedCreatorFees = useMemo(
    () =>
      (campaign?.campaign_influencers || []).reduce((sum: number, ci: CampaignInfluencer) => {
        const fee = Number(ci.fee);
        return sum + (Number.isFinite(fee) && fee > 0 ? fee : 0);
      }, 0),
    [campaign?.campaign_influencers]
  );

  // Filter States
  const [postTrackingFilter, setPostTrackingFilter] = useState('all');
  const [contentLevelFilter, setContentLevelFilter] = useState('all');
  const [sentimentLevelFilter, setSentimentLevelFilter] = useState('all');
  const [creatorPerformanceFilter, setCreatorPerformanceFilter] = useState('all');

  // Sentiment comments modal state
  const [sentimentModalOpen, setSentimentModalOpen] = useState(false);
  const [sentimentModalInfluencerId, setSentimentModalInfluencerId] = useState<string>('all');
  const [sentimentModalType, setSentimentModalType] = useState<'POS' | 'NEG'>('POS');

  const {
    data: sentimentCommentsData,
    isLoading: isLoadingSentimentModalComments,
  } = useSentimentModalComments(
    queryCampaignId,
    sentimentModalInfluencerId,
    sentimentModalType,
    sentimentModalOpen && Boolean(queryCampaignId)
  );

  const sentimentModalComments = useMemo(() => {
    if (isDemo) {
      const target = sentimentModalType === 'POS' ? 'POSITIVE' : 'NEGATIVE';
      const filtered = DEMO_COMMENTS.filter((c) => c.sentiment === target);
      return {
        IG: filtered.filter((c) => c.platform === 'IG'),
        TT: filtered.filter((c) => c.platform === 'TT'),
        X: filtered.filter((c) => c.platform === 'X'),
      };
    }
    return sentimentCommentsData || { IG: [], TT: [], X: [] };
  }, [isDemo, sentimentModalType, sentimentCommentsData]);
  const setSentimentModalComments = (_val: any) => {};

  const openSentimentModal = (influencerId: string, sentiment: 'POS' | 'NEG') => {
    setSentimentModalInfluencerId(influencerId);
    setSentimentModalType(sentiment);
    setSentimentModalOpen(true);
  };

  // Full Campaign Comments Modal state (triggered from Comment Sentiment header pill)
  const [allCommentsModalOpen, setAllCommentsModalOpen] = useState(false);
  const [allCommentsSentiment, setAllCommentsSentiment] = useState<'POS' | 'NEG' | 'NEU'>('POS');
  const [allCommentsItems, setAllCommentsItems] = useState<any[]>([]);
  const [allCommentsCounts, setAllCommentsCounts] = useState<{ all: number; pos: number; neg: number; neu: number }>({
    all: 0,
    pos: 0,
    neg: 0,
    neu: 0,
  });
  const [allCommentsPage, setAllCommentsPage] = useState(1);
  const [allCommentsHasMore, setAllCommentsHasMore] = useState(false);
  const [isLoadingAllComments, setIsLoadingAllComments] = useState(false);
  const [allCommentsError, setAllCommentsError] = useState<string | null>(null);
  const allCommentsReqIdRef = useRef(0);

  const fetchAllCommentsPage = async (
    sentiment: 'POS' | 'NEG' | 'NEU',
    pageNum: number,
    append: boolean
  ) => {
    if (isDemo) {
      const map: Record<'POS' | 'NEG' | 'NEU', string> = { POS: 'POSITIVE', NEG: 'NEGATIVE', NEU: 'NEUTRAL' };
      const rows = DEMO_COMMENTS.filter((c) => c.sentiment === map[sentiment]);
      setAllCommentsCounts({ all: DEMO_COMMENTS.length, pos: 2, neg: 1, neu: 1 });
      setAllCommentsItems(rows);
      setAllCommentsPage(1);
      setAllCommentsHasMore(false);
      return;
    }
    if (!campaignId) return;
    const reqId = ++allCommentsReqIdRef.current;
    setIsLoadingAllComments(true);
    setAllCommentsError(null);
    try {
      const res = await api.get<any>(`/campaigns/${campaignId}/all_comments/`, {
        params: { sentiment, page: pageNum, page_size: 100 },
      });
      if (reqId !== allCommentsReqIdRef.current) return;
      if (res?.counts) setAllCommentsCounts(res.counts);
      const rows = Array.isArray(res?.results) ? res.results : [];
      setAllCommentsItems((prev) => {
        if (!append) return rows;
        const seen = new Set(prev.map((item) => item.id));
        return [...prev, ...rows.filter((item: any) => !seen.has(item.id))];
      });
      setAllCommentsPage(pageNum);
      setAllCommentsHasMore(Boolean(res?.has_more));
    } catch (err: any) {
      if (reqId !== allCommentsReqIdRef.current) return;
      console.error('Failed to load campaign comments:', err);
      setAllCommentsError(err?.message || 'Unable to load comments. Please try again.');
    } finally {
      if (reqId === allCommentsReqIdRef.current) {
        setIsLoadingAllComments(false);
      }
    }
  };

  const openAllCommentsModal = (initialSentiment: 'POS' | 'NEG' | 'NEU' = 'POS') => {
    setAllCommentsSentiment(initialSentiment);
    setAllCommentsItems([]);
    setAllCommentsPage(1);
    setAllCommentsHasMore(false);
    setAllCommentsError(null);
    setAllCommentsModalOpen(true);
    fetchAllCommentsPage(initialSentiment, 1, false);
  };

  const changeAllCommentsSentiment = (nextSentiment: 'POS' | 'NEG' | 'NEU') => {
    setAllCommentsSentiment(nextSentiment);
    setAllCommentsItems([]);
    setAllCommentsPage(1);
    setAllCommentsHasMore(false);
    setAllCommentsError(null);
    fetchAllCommentsPage(nextSentiment, 1, false);
  };

  const retryAllComments = () => {
    fetchAllCommentsPage(allCommentsSentiment, allCommentsItems.length > 0 ? allCommentsPage : 1, allCommentsItems.length > 0);
  };

  const loadMoreAllComments = () => {
    if (isLoadingAllComments || !allCommentsHasMore) return;
    fetchAllCommentsPage(allCommentsSentiment, allCommentsPage + 1, true);
  };

  // Link capture modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isStopConfirmOpen, setIsStopConfirmOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [campaignInfId, setCampaignInfId] = useState('');
  const [isAddingNewCreator, setIsAddingNewCreator] = useState(false);
  const [newCreatorFee, setNewCreatorFee] = useState('0');
  const [postUrl, setPostUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isPollingNewPost, setIsPollingNewPost] = useState(false);
  const isSubmitting = captureLinkMutation.isPending || addInfluencerMutation.isPending;

  // Comparison benchmark modal state
  const [selectedPostIdForCompare, setSelectedPostIdForCompare] = useState<number | null>(null);
  const {
    data: comparisonDataQuery,
    isLoading: isLoadingCompare,
  } = useCampaignPostComparison(isDemo ? null : selectedPostIdForCompare);
  const [localComparisonOverride, setLocalComparisonOverride] = useState<any | null>(null);
  const comparisonData = localComparisonOverride !== null ? localComparisonOverride : (comparisonDataQuery ?? null);
  const setComparisonData = (val: any) => setLocalComparisonOverride(val);

  // LLM Insights States & Dirty tracking
  const [isProposalInsightsDirty, setIsProposalInsightsDirty] = useState(false);
  const [isExecInsightsDirty, setIsExecInsightsDirty] = useState(false);

  const [llmSummary, setLlmSummary] = useState('');
  const [llmPublicOpinion, setLlmPublicOpinion] = useState('');
  const [llmPrediction, setLlmPrediction] = useState('');
  const [llmTopPositive, setLlmTopPositive] = useState<{ author: string; text: string }[]>([]);
  const [llmTopNegative, setLlmTopNegative] = useState<{ author: string; text: string }[]>([]);
  const [llmPositiveKeywords, setLlmPositiveKeywords] = useState('');
  const [llmNegativeKeywords, setLlmNegativeKeywords] = useState('');
  const [llmCreatorsAnalysis, setLlmCreatorsAnalysis] = useState<
    { name: string; qualitative_sentiment: string }[]
  >([]);
  const [selectedLlmInfluencerId, setSelectedLlmInfluencerId] = useState<number | null>(null);

  // Dirty-tracking setters for proposal insights
  const setLlmSummaryWithDirty = (val: string | ((prev: string) => string)) => {
    setIsProposalInsightsDirty(true);
    setLlmSummary(val);
  };
  const setLlmPublicOpinionWithDirty = (val: string | ((prev: string) => string)) => {
    setIsProposalInsightsDirty(true);
    setLlmPublicOpinion(val);
  };
  const setLlmPredictionWithDirty = (val: string | ((prev: string) => string)) => {
    setIsProposalInsightsDirty(true);
    setLlmPrediction(val);
  };
  const setLlmPositiveKeywordsWithDirty = (val: string | ((prev: string) => string)) => {
    setIsProposalInsightsDirty(true);
    setLlmPositiveKeywords(val);
  };
  const setLlmNegativeKeywordsWithDirty = (val: string | ((prev: string) => string)) => {
    setIsProposalInsightsDirty(true);
    setLlmNegativeKeywords(val);
  };
  const setLlmTopPositiveWithDirty = (val: { author: string; text: string }[] | ((prev: { author: string; text: string }[]) => { author: string; text: string }[])) => {
    setIsProposalInsightsDirty(true);
    setLlmTopPositive(val);
  };
  const setLlmTopNegativeWithDirty = (val: { author: string; text: string }[] | ((prev: { author: string; text: string }[]) => { author: string; text: string }[])) => {
    setIsProposalInsightsDirty(true);
    setLlmTopNegative(val);
  };

  // LLM Execution Insights States
  const [execLlmSummary, setExecLlmSummary] = useState('');
  const [execLlmPublicOpinion, setExecLlmPublicOpinion] = useState('');
  const [execLlmNextSteps, setExecLlmNextSteps] = useState('');
  const [execLlmPositiveKeywords, setExecLlmPositiveKeywords] = useState('');
  const [execLlmNegativeKeywords, setExecLlmNegativeKeywords] = useState('');
  const [selectedExecLlmInfluencerId, setSelectedExecLlmInfluencerId] = useState<number | null>(null);

  // Dirty-tracking setters for execution insights
  const setExecLlmSummaryWithDirty = (val: string | ((prev: string) => string)) => {
    setIsExecInsightsDirty(true);
    setExecLlmSummary(val);
  };
  const setExecLlmPublicOpinionWithDirty = (val: string | ((prev: string) => string)) => {
    setIsExecInsightsDirty(true);
    setExecLlmPublicOpinion(val);
  };
  const setExecLlmNextStepsWithDirty = (val: string | ((prev: string) => string)) => {
    setIsExecInsightsDirty(true);
    setExecLlmNextSteps(val);
  };
  const setExecLlmPositiveKeywordsWithDirty = (val: string | ((prev: string) => string)) => {
    setIsExecInsightsDirty(true);
    setExecLlmPositiveKeywords(val);
  };
  const setExecLlmNegativeKeywordsWithDirty = (val: string | ((prev: string) => string)) => {
    setIsExecInsightsDirty(true);
    setExecLlmNegativeKeywords(val);
  };

  // Report Download Progress Modal State
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadStage, setDownloadStage] = useState('Initializing compilation...');
  const [downloadElapsed, setDownloadElapsed] = useState(0);
  const [downloadStatus, setDownloadStatus] = useState<'compiling' | 'ready' | 'failed'>('compiling');
  const [downloadReportType, setDownloadReportType] = useState('CAMPAIGN_PERFORMANCE');
  const [downloadErrorMessage, setDownloadErrorMessage] = useState<string | undefined>(undefined);

  const currencySymbol = getCurrencySymbol(campaign?.currency);

  // Automatically select default tab when campaign status first loads
  useEffect(() => {
    if (campaign && !hasSetDefaultTab) {
      if (campaign.status === 'PROPOSAL' || campaign.status === 'DRAFT') {
        setActiveTab('proposal');
      } else {
        setActiveTab('execution');
      }
      setHasSetDefaultTab(true);
      setLlmCreatorsAnalysis(campaign.llm_creators_analysis || []);
    }
  }, [campaign, hasSetDefaultTab]);

  // Sync qualitative insights when selection changes (guarded against overwriting dirty user edits)
  useEffect(() => {
    if (!campaign) return;
    if (isProposalInsightsDirty) return;
    setLlmCreatorsAnalysis(campaign.llm_creators_analysis || []);
    if (selectedLlmInfluencerId === null) {
      setLlmSummary(campaign.llm_summary || '');
      setLlmPublicOpinion(campaign.llm_public_opinion || '');
      setLlmPrediction(campaign.llm_prediction || '');
      setLlmTopPositive(campaign.llm_top_positive_comments || []);
      setLlmTopNegative(campaign.llm_top_negative_comments || []);
      setLlmPositiveKeywords(
        Array.isArray(campaign.llm_positive_keywords)
          ? campaign.llm_positive_keywords.join(', ')
          : ''
      );
      setLlmNegativeKeywords(
        Array.isArray(campaign.llm_negative_keywords)
          ? campaign.llm_negative_keywords.join(', ')
          : ''
      );
    } else {
      const currentCi = campaign.campaign_influencers?.find(
        (ci: any) => ci.id === selectedLlmInfluencerId
      );
      if (currentCi) {
        setLlmSummary(currentCi.llm_summary || '');
        setLlmPublicOpinion(currentCi.llm_public_opinion || '');
        setLlmPrediction(currentCi.llm_prediction || '');
        setLlmTopPositive(currentCi.llm_top_positive_comments || []);
        setLlmTopNegative(currentCi.llm_top_negative_comments || []);
        setLlmPositiveKeywords(
          Array.isArray(currentCi.llm_positive_keywords)
            ? currentCi.llm_positive_keywords.join(', ')
            : ''
        );
        setLlmNegativeKeywords(
          Array.isArray(currentCi.llm_negative_keywords)
            ? currentCi.llm_negative_keywords.join(', ')
            : ''
        );
      }
    }
  }, [selectedLlmInfluencerId, campaign, isProposalInsightsDirty]);

  // Sync execution insights when selection changes (guarded against overwriting dirty user edits)
  useEffect(() => {
    if (!campaign) return;
    if (isExecInsightsDirty) return;
    if (selectedExecLlmInfluencerId === null) {
      setExecLlmSummary(campaign.execution_llm_summary || '');
      setExecLlmPublicOpinion(campaign.execution_llm_public_opinion || '');
      setExecLlmNextSteps(campaign.execution_llm_next_steps || '');
      setExecLlmPositiveKeywords(
        Array.isArray(campaign.execution_llm_positive_keywords)
          ? campaign.execution_llm_positive_keywords.join(', ')
          : ''
      );
      setExecLlmNegativeKeywords(
        Array.isArray(campaign.execution_llm_negative_keywords)
          ? campaign.execution_llm_negative_keywords.join(', ')
          : ''
      );
    } else {
      const currentCi = campaign.campaign_influencers?.find(
        (ci: any) => ci.id === selectedExecLlmInfluencerId
      );
      if (currentCi) {
        setExecLlmSummary(currentCi.execution_llm_summary || '');
        setExecLlmPublicOpinion(currentCi.execution_llm_public_opinion || '');
        setExecLlmNextSteps(currentCi.execution_llm_next_steps || '');
        setExecLlmPositiveKeywords(
          Array.isArray(currentCi.execution_llm_positive_keywords)
            ? currentCi.execution_llm_positive_keywords.join(', ')
            : ''
        );
        setExecLlmNegativeKeywords(
          Array.isArray(currentCi.execution_llm_negative_keywords)
            ? currentCi.execution_llm_negative_keywords.join(', ')
            : ''
        );
      }
    }
  }, [selectedExecLlmInfluencerId, campaign, isExecInsightsDirty]);

  // Options for creator select in modal
  const { assignedCreatorOptions, unassignedCreatorOptions, creatorOptions } = useMemo(() => {
    const assignedIds = new Set<number>();
    const assigned: {
      id: string;
      name: string;
      isAssigned: true;
      campaignInfId: number;
    }[] = [];
    const unassigned: {
      id: string;
      name: string;
      sublabel?: string;
      isAssigned: false;
      influencerId: number;
    }[] = [];

    if (campaign && campaign.campaign_influencers) {
      campaign.campaign_influencers.forEach((ci) => {
        if (ci && ci.influencer) {
          assignedIds.add(ci.influencer.id);
          assigned.push({
            id: `ci_${ci.id}`,
            name: `${ci.influencer.display_name} (Assigned - fee: ${currencySymbol}${ci.fee})`,
            isAssigned: true,
            campaignInfId: ci.id,
          });
        }
      });
    }

    workspaceInfluencers.forEach((inf) => {
      if (!assignedIds.has(inf.id)) {
        const handles = [inf.ig_handle, inf.tiktok_handle, inf.x_handle].filter(Boolean).join(' · ');
        unassigned.push({
          id: `inf_${inf.id}`,
          name: inf.display_name,
          sublabel: handles || inf.niche || undefined,
          isAssigned: false,
          influencerId: inf.id,
        });
      }
    });

    return {
      assignedCreatorOptions: assigned,
      unassignedCreatorOptions: unassigned,
      creatorOptions: [...assigned, ...unassigned],
    };
  }, [campaign, workspaceInfluencers, currencySymbol]);

  const wasModalOpenRef = useRef(false);

  useEffect(() => {
    if (!isModalOpen) {
      wasModalOpenRef.current = false;
      setIsAddingNewCreator(false);
      setNewCreatorFee('0');
      setPostUrl('');
      setCampaignInfId('');
      setErrorMsg('');
      return;
    }
    if (!wasModalOpenRef.current) {
      wasModalOpenRef.current = true;
      if (assignedCreatorOptions.length === 0) {
        setIsAddingNewCreator(true);
        setCampaignInfId('');
      } else {
        setIsAddingNewCreator(false);
        setCampaignInfId(assignedCreatorOptions[0].id);
      }
    }
  }, [isModalOpen, assignedCreatorOptions]);

  const toggleAddNewCreatorMode = () => {
    setErrorMsg('');
    setCampaignInfId('');
    setIsAddingNewCreator((prev) => !prev);
  };

  // Derived Execution & KPI calculations
  const allPosts = useMemo(() => {
    const posts: (TrackedPost & { creator_name: string; creator_id: number; creator_avatar: string })[] = [];
    if (!campaign?.campaign_influencers) return posts;
    campaign.campaign_influencers.forEach((ci) => {
      if (ci && ci.tracked_posts) {
        ci.tracked_posts.forEach((p) => {
          posts.push({
            ...p,
            creator_name: ci.influencer?.display_name || 'Creator',
            creator_id: ci.influencer?.id || 0,
            creator_avatar: ci.influencer?.avatar_url || '',
          });
        });
      }
    });
    return posts;
  }, [campaign]);

  const {
    totalPos,
    totalNeu,
    totalNeg,
    totalSentiment,
    sentimentPieData,
    hasSentiment,
    totalViews,
    totalLikes,
    totalCommentsCount,
    totalShares,
    actualCR,
    benchmarkCR,
    crDiff,
    engagementBarData,
    influencerList,
    followersPool,
    totalEngagement,
    actualObservedAAR,
    actualObservedCR,
    actualObservedRE,
    filteredTrackingPosts,
    filteredContentPosts,
    sentimentStats,
    filteredSentimentStats,
    creatorPerformanceStats,
    filteredCreatorPerformance,
    platformPerformanceStats,
  } = useMemo(() => {
    let pos = 0, neu = 0, neg = 0;
    let views = 0, likes = 0, commentsCount = 0, shares = 0, saves = 0, retweets = 0;

    allPosts.forEach((p) => {
      pos += p.sentiment_positive || 0;
      neu += p.sentiment_neutral || 0;
      neg += p.sentiment_negative || 0;
      views += p.views || 0;
      likes += p.likes || 0;
      commentsCount += p.comments_count || 0;
      shares += p.shares || 0;
      saves += p.saves || 0;
      retweets += p.retweets || 0;
    });

    const sentimentTotal = pos + neu + neg;
    const sPieData = [
      { name: 'Positive Lexicon', value: pos },
      { name: 'Neutral Lexicon', value: neu },
      { name: 'Negative Lexicon', value: neg },
    ];

    const actCR = views > 0 ? (commentsCount / views) * 100 : campaign?.estimated_cr || 0;
    const bCR = campaign?.estimated_cr || 0;
    const cDiff = actCR - bCR;

    const savesAndReposts = saves + retweets;
    const eBarData = [
      { name: 'Likes', value: likes },
      { name: 'Comments', value: commentsCount },
      { name: 'Shares', value: shares },
      { name: 'Saves/Reposts', value: savesAndReposts },
    ];

    const infList = (campaign?.campaign_influencers || []).map((ci: any) => ({
      id: ci.influencer?.id,
      name: ci.influencer?.display_name || 'Unknown',
    }));

    const pool = (campaign?.campaign_influencers || []).reduce((sum: number, ci: any) => {
      const ciPosts: any[] = ci.tracked_posts || [];
      const fetchedPosts = ciPosts.filter(
        (p: any) =>
          Boolean(p?.last_successful_fetch_at) ||
          Number(p?.views || 0) > 0 ||
          Number(p?.likes || 0) > 0 ||
          Number(p?.comments_count || 0) > 0
      );
      if (fetchedPosts.length === 0) return sum;

      const pMetrics: any[] = ci.influencer?.platform_metrics || [];
      const seenPlatforms = new Set<string>();
      let ciReach = 0;

      for (const p of fetchedPosts) {
        const plat = String(p?.platform || '').toUpperCase();
        if (!plat || seenPlatforms.has(plat)) continue;
        seenPlatforms.add(plat);
        const pm = pMetrics.find((m: any) => {
          const mPlat = String(m?.platform || '').toUpperCase();
          return (
            mPlat === plat ||
            (plat === 'TT' && mPlat === 'TIKTOK') ||
            (plat === 'IG' && mPlat === 'INSTAGRAM') ||
            (plat === 'X' && mPlat === 'TWITTER')
          );
        });
        if (pm && Number(pm.followers || 0) > 0) {
          ciReach += Number(pm.followers);
        } else if (pMetrics.length === 0) {
          ciReach += Number(ci.influencer?.total_followers || 0);
        }
      }

      if (ciReach === 0) {
        ciReach = Number(ci.influencer?.total_followers || 0);
      }
      return sum + ciReach;
    }, 0);

    const totEng = likes + commentsCount + shares + saves + retweets;
    const obsAAR = pool > 0 ? Math.min(100, (views / pool) * 100) : 0;
    const obsCR = views > 0 ? (totEng / views) * 100 : 0;
    const obsRE = Math.sqrt(obsAAR * obsCR);

    const fTrackingPosts = allPosts.filter((post: any) => {
      if (postTrackingFilter === 'all') return true;
      return String(post.creator_id) === postTrackingFilter;
    });

    const fContentPosts = allPosts.filter((post: any) => {
      if (contentLevelFilter === 'all') return true;
      return String(post.creator_id) === contentLevelFilter;
    });

    const sStats = (campaign?.campaign_influencers || []).map((ci: any) => {
      const ciPosts: any[] = ci.tracked_posts || [];
      const pPos = ciPosts.reduce((s: number, p: any) => s + (p.sentiment_positive || 0), 0);
      const pNeu = ciPosts.reduce((s: number, p: any) => s + (p.sentiment_neutral || 0), 0);
      const pNeg = ciPosts.reduce((s: number, p: any) => s + (p.sentiment_negative || 0), 0);
      const pViews = ciPosts.reduce((s: number, p: any) => s + (p.views || 0), 0);
      const pComments = ciPosts.reduce((s: number, p: any) => s + (p.comments_count || 0), 0);
      const pTotal = pPos + pNeu + pNeg;
      const netSentiment = pTotal > 0 ? Math.round(((pPos - pNeg) / pTotal) * 100) : 0;
      return {
        influencerId: ci.influencer?.id,
        name: ci.influencer?.display_name || 'Unknown',
        pos: pPos,
        neu: pNeu,
        neg: pNeg,
        netSentiment,
        views: pViews,
        comments: pComments,
      };
    });

    const fSentimentStats = sStats.filter((stat: any) => {
      if (sentimentLevelFilter === 'all') return true;
      return String(stat.influencerId) === sentimentLevelFilter;
    });

    const cPerfStats = (campaign?.campaign_influencers || []).map((ci: any) => {
      const ciPosts: any[] = ci.tracked_posts || [];
      const postsCount = ciPosts.length;
      const cViews = ciPosts.reduce((s: number, p: any) => s + (p.views || 0), 0);
      const cLikes = ciPosts.reduce((s: number, p: any) => s + (p.likes || 0), 0);
      const cComments = ciPosts.reduce((s: number, p: any) => s + (p.comments_count || 0), 0);
      const cShares = ciPosts.reduce((s: number, p: any) => s + (p.shares || 0), 0);
      const cSaves = ciPosts.reduce((s: number, p: any) => s + (p.saves || 0), 0);
      const cRetweets = ciPosts.reduce((s: number, p: any) => s + (p.retweets || 0), 0);
      const engagement = cLikes + cComments + cShares + cSaves + cRetweets;
      const engagementRate = cViews > 0 ? (engagement / cViews) * 100 : 0;
      return {
        influencerId: ci.influencer?.id,
        name: ci.influencer?.display_name || 'Unknown',
        postsCount,
        engagement,
        engagementRate,
        views: cViews,
        shares: cShares,
        saves: cSaves + cRetweets,
      };
    });

    const fCreatorPerf = cPerfStats.filter((stat: any) => {
      if (creatorPerformanceFilter === 'all') return true;
      return String(stat.influencerId) === creatorPerformanceFilter;
    });

    const detectPlatform = (p: any): 'TT' | 'X' | 'IG' => {
      const raw = String(p.platform || '').toUpperCase();
      if (raw === 'TT' || raw === 'TIKTOK' || p.post_url?.includes('tiktok')) return 'TT';
      if (raw === 'IG' || raw === 'INSTAGRAM' || p.post_url?.includes('instagram')) return 'IG';
      return 'X';
    };

    const platformBuckets: Record<'TT' | 'X' | 'IG', {
      platform: 'TT' | 'X' | 'IG';
      label: string;
      postsCount: number;
      views: number;
      likes: number;
      comments: number;
      shares: number;
      saves: number;
      engagement: number;
      engagementRate: number;
    }> = {
      TT: { platform: 'TT', label: 'TikTok', postsCount: 0, views: 0, likes: 0, comments: 0, shares: 0, saves: 0, engagement: 0, engagementRate: 0 },
      X: { platform: 'X', label: 'X', postsCount: 0, views: 0, likes: 0, comments: 0, shares: 0, saves: 0, engagement: 0, engagementRate: 0 },
      IG: { platform: 'IG', label: 'Instagram', postsCount: 0, views: 0, likes: 0, comments: 0, shares: 0, saves: 0, engagement: 0, engagementRate: 0 },
    };

    allPosts.forEach((p: any) => {
      const key = detectPlatform(p);
      const b = platformBuckets[key];
      b.postsCount += 1;
      b.views += p.views || 0;
      b.likes += p.likes || 0;
      b.comments += p.comments_count || 0;
      b.shares += p.shares || 0;
      b.saves += (p.saves || 0) + (p.retweets || 0);
    });

    const pPerfStats = Object.values(platformBuckets).map((b) => {
      const engagement = b.likes + b.comments + b.shares + b.saves;
      const engagementRate = b.views > 0 ? (engagement / b.views) * 100 : 0;
      return { ...b, engagement, engagementRate };
    });

    return {
      totalPos: pos,
      totalNeu: neu,
      totalNeg: neg,
      totalSentiment: sentimentTotal,
      sentimentPieData: sPieData,
      hasSentiment: sentimentTotal > 0,
      totalViews: views,
      totalLikes: likes,
      totalCommentsCount: commentsCount,
      totalShares: shares,
      actualCR: actCR,
      benchmarkCR: bCR,
      crDiff: cDiff,
      engagementBarData: eBarData,
      influencerList: infList,
      followersPool: pool,
      totalEngagement: totEng,
      actualObservedAAR: obsAAR,
      actualObservedCR: obsCR,
      actualObservedRE: obsRE,
      filteredTrackingPosts: fTrackingPosts,
      filteredContentPosts: fContentPosts,
      sentimentStats: sStats,
      filteredSentimentStats: fSentimentStats,
      creatorPerformanceStats: cPerfStats,
      filteredCreatorPerformance: fCreatorPerf,
      platformPerformanceStats: pPerfStats,
    };
  }, [allPosts, campaign, postTrackingFilter, contentLevelFilter, sentimentLevelFilter, creatorPerformanceFilter]);

  // Actions
  const handleApproveProposal = async () => {
    if (!campaign) return;
    if (isDemo) {
      setDemoCampaignStatus('ACTIVE');
      setActiveTab('execution');
      addToast('Demo proposal approved! Campaign is now active.', 'success');
      return;
    }
    try {
      await approveMutation.mutateAsync();
      setActiveTab('execution');
      addToast('Proposal approved successfully! Campaign is now active.', 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to approve proposal and transition stage.', 'error');
    }
  };

  const handleToggleCampaignStatus = async () => {
    if (!campaign) return;
    if (isDemo) {
      if (campaign.status === 'ACTIVE') {
        setDemoCampaignStatus('STOPPED');
        addToast('Demo campaign monitoring paused.', 'success');
      } else {
        setDemoCampaignStatus('ACTIVE');
        addToast('Demo campaign monitoring resumed.', 'success');
      }
      return;
    }
    if (campaign.status === 'ACTIVE') {
      setIsStopConfirmOpen(true);
    } else {
      try {
        await restartMutation.mutateAsync();
        addToast('Campaign monitoring resumed.', 'success');
      } catch (err) {
        console.error('Failed restarting campaign:', err);
        addToast('Failed to resume campaign.', 'error');
      }
    }
  };

  const executeStopCampaign = async () => {
    if (!campaign) return;
    try {
      setIsStopConfirmOpen(false);
      await stopMutation.mutateAsync();
      addToast('Campaign monitoring paused.', 'success');
    } catch (err) {
      console.error('Failed stopping campaign:', err);
      addToast('Failed to pause campaign.', 'error');
    }
  };

  const executeEndCampaign = async () => {
    if (!campaign) return;
    if (isDemo) {
      setDemoCampaignStatus('COMPLETED');
      setIsEndConfirmOpen(false);
      addToast('Demo campaign ended and marked as completed.', 'success');
      return;
    }
    try {
      await endMutation.mutateAsync();
      setIsEndConfirmOpen(false);
      addToast('Campaign ended and marked as completed.', 'success');
    } catch (err: any) {
      console.error('Failed ending campaign:', err);
      addToast(err?.message || 'Failed to end campaign.', 'error');
    }
  };

  const hasPendingPosts = useMemo(
    () =>
      allPosts.some((p) => {
        if (p.status !== 'MONITORING') return false;
        if (p.consecutive_fetch_failures && p.consecutive_fetch_failures > 0) return false;
        if (!p.last_successful_fetch_at) return true;
        const sentimentSum =
          Number(p.sentiment_positive || 0) +
          Number(p.sentiment_neutral || 0) +
          Number(p.sentiment_negative || 0);
        return Number(p.comments_count || 0) > 0 && sentimentSum === 0;
      }),
    [allPosts]
  );

  const pollingDeadlineRef = useRef<number>(0);

  // Automatically poll campaign data after a post is added or while posts are awaiting metrics or comment sentiment
  useEffect(() => {
    if (isDemo || !campaignId || (!hasPendingPosts && !isPollingNewPost)) {
      pollingDeadlineRef.current = 0;
      return;
    }

    if (pollingDeadlineRef.current === 0) {
      pollingDeadlineRef.current = Date.now() + 90_000;
    }

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (Date.now() > pollingDeadlineRef.current) {
        setIsPollingNewPost(false);
        pollingDeadlineRef.current = 0;
        clearInterval(interval);
        return;
      }
      loadCampaign();
      if (activeTab === 'execution') {
        loadRecentComments();
      }
      if (activeTab === 'analytics') {
        loadCampaignAnalytics();
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [isDemo, campaignId, hasPendingPosts, isPollingNewPost, activeTab, loadCampaign, loadRecentComments, loadCampaignAnalytics]);

  useEffect(() => {
    if (isDemo) return;
    if (isPollingNewPost && !hasPendingPosts && allPosts.length > 0) {
      if (activeTab === 'execution') {
        loadRecentComments();
      }
      const timer = setTimeout(() => setIsPollingNewPost(false), 3500);
      return () => clearTimeout(timer);
    }
  }, [isPollingNewPost, hasPendingPosts, allPosts.length, activeTab, loadRecentComments]);

  const handleCaptureLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDemo) {
      setDemoHasAddedPost(true);
      setIsModalOpen(false);
      setPostUrl('');
      addToast('Demo post link added! Live metrics updated.', 'success');
      return;
    }
    if (!campaignInfId) {
      setErrorMsg('Please select a creator.');
      return;
    }

    setErrorMsg('');
    let newlyAssignedCiId: number | null = null;

    try {
      let targetCampaignInfId: number;
      const selected = creatorOptions.find((o) => o.id === campaignInfId);
      if (!selected) throw new Error('Please select a valid creator.');

      if (selected.isAssigned) {
        targetCampaignInfId = selected.campaignInfId;
      } else {
        const rawFee = Number.parseFloat(newCreatorFee);
        const parsedFee = Number.isFinite(rawFee) ? Math.max(0, rawFee) : 0;
        const added = await addInfluencerMutation.mutateAsync({
          influencer_id: selected.influencerId,
          fee: parsedFee,
        });
        targetCampaignInfId = added.id;
        newlyAssignedCiId = added.id;
      }

      await captureLinkMutation.mutateAsync({
        campaign_influencer_id: targetCampaignInfId,
        post_url: postUrl.trim(),
      });

      setPostUrl('');
      setCampaignInfId('');
      setNewCreatorFee('0');
      setIsAddingNewCreator(false);
      setIsModalOpen(false);
      pollingDeadlineRef.current = Date.now() + 90_000;
      setIsPollingNewPost(true);
      addToast('Post link captured! Polling live metrics automatically…', 'success');
    } catch (err: any) {
      if (newlyAssignedCiId !== null) {
        // Creator assignment succeeded before link capture failed; switch modal to assigned mode so retry works cleanly
        setIsAddingNewCreator(false);
        setCampaignInfId(`ci_${newlyAssignedCiId}`);
      }
      setErrorMsg(err.message || 'Failed to capture post URL.');
    }
  };

  const handleUpdateCampaign = async (payload: UpdateCampaignPayload) => {
    try {
      await updateCampaignMutation.mutateAsync(payload);
      setIsEditCampaignOpen(false);
      addToast('Campaign details updated successfully.', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Failed to update campaign details.', 'error');
      throw err;
    }
  };

  const handleAddCreatorToCampaign = async (payload: {
    influencer_id?: number;
    global_influencer_id?: number;
    fee: number;
  }) => {
    try {
      await addInfluencerMutation.mutateAsync(payload);
      setIsAddCreatorOpen(false);
      addToast('Creator added to campaign and projections updated.', 'success');
    } catch (err: any) {
      if (err instanceof InsufficientCreditsError) {
        usePaywallStore.getState().openPaywall({
          action: err.action || 'add creator to campaign',
          requiredCredits: err.requiredCredits,
          availableCredits: err.availableCredits,
          detail: err.message,
        });
      } else {
        addToast(err?.message || 'Failed to add creator to campaign.', 'error');
      }
      throw err;
    }
  };

  const handleUpdateCreatorFee = async (campaignInfluencerId: number, fee: number) => {
    try {
      await updateInfluencerFeeMutation.mutateAsync({
        campaign_influencer_id: campaignInfluencerId,
        fee,
      });
      setEditingCreator(null);
      addToast('Creator fee updated and projections recalculated.', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Failed to update creator fee.', 'error');
      throw err;
    }
  };

  const handleRemoveCreatorFromCampaign = async (ci: CampaignInfluencer) => {
    try {
      await removeInfluencerMutation.mutateAsync({
        campaign_influencer_id: ci.id,
        influencer_id: ci.influencer?.id,
      });
      const removedInfIdStr = ci.influencer?.id ? String(ci.influencer.id) : null;
      if (removedInfIdStr) {
        if (postTrackingFilter === removedInfIdStr) setPostTrackingFilter('all');
        if (sentimentLevelFilter === removedInfIdStr) setSentimentLevelFilter('all');
        if (creatorPerformanceFilter === removedInfIdStr) setCreatorPerformanceFilter('all');
      }
      if (selectedLlmInfluencerId === ci.id) setSelectedLlmInfluencerId(null);
      if (selectedExecLlmInfluencerId === ci.id) setSelectedExecLlmInfluencerId(null);
      setRemovingCreator(null);
      addToast(`${ci.influencer?.display_name || 'Creator'} removed from campaign.`, 'success');
    } catch (err: any) {
      addToast(err?.message || 'Failed to remove creator from campaign.', 'error');
      throw err;
    }
  };

  const handleGenerateLLMInsights = async () => {
    if (isDemo) {
      setDemoHasProposalAudit(true);
      addToast('Demo AI Proposal Audit generated!', 'success');
      return;
    }
    try {
      const data = await generateInsightsMutation.mutateAsync();
      setLlmCreatorsAnalysis(data.llm_creators_analysis || []);
      addToast('AI qualitative insights generated successfully!', 'success');
    } catch (err) {
      console.error('Failed to generate insights:', err);
      addToast('Failed to generate AI insights.', 'error');
    }
  };

  const handleSaveLLMInsights = async () => {
    if (isDemo) {
      setIsProposalInsightsDirty(false);
      addToast('Demo proposal insights saved!', 'success');
      return;
    }
    try {
      const posKeys = llmPositiveKeywords.split(',').map((s) => s.trim()).filter(Boolean);
      const negKeys = llmNegativeKeywords.split(',').map((s) => s.trim()).filter(Boolean);

      await saveInsightsMutation.mutateAsync({
        selectedInfluencerId: selectedLlmInfluencerId,
        llmSummary,
        llmPublicOpinion,
        llmPrediction,
        llmTopPositive,
        llmTopNegative,
        positiveKeywords: posKeys,
        negativeKeywords: negKeys,
      });

      setIsProposalInsightsDirty(false);
      addToast('AI qualitative insights updated successfully!', 'success');
    } catch (err) {
      console.error('Failed to update insights:', err);
      addToast('Failed to save insights.', 'error');
    }
  };

  const handleGenerateExecLLMInsights = async () => {
    if (isDemo) {
      setDemoHasExecAudit(true);
      addToast('Demo AI Executive Audit generated!', 'success');
      return;
    }
    try {
      await generateExecInsightsMutation.mutateAsync();
      addToast('AI execution insights generated successfully!', 'success');
    } catch (err) {
      console.error('Failed to generate execution insights:', err);
      addToast('Failed to generate AI execution insights.', 'error');
    }
  };

  const handleSaveExecLLMInsights = async () => {
    if (isDemo) {
      setIsExecInsightsDirty(false);
      addToast('Demo executive insights saved!', 'success');
      return;
    }
    try {
      const posKeys = execLlmPositiveKeywords.split(',').map((s) => s.trim()).filter(Boolean);
      const negKeys = execLlmNegativeKeywords.split(',').map((s) => s.trim()).filter(Boolean);

      await saveExecInsightsMutation.mutateAsync({
        selectedInfluencerId: selectedExecLlmInfluencerId,
        execLlmSummary,
        execLlmPublicOpinion,
        execLlmNextSteps,
        positiveKeywords: posKeys,
        negativeKeywords: negKeys,
      });

      setIsExecInsightsDirty(false);
      addToast('AI execution insights updated successfully!', 'success');
    } catch (err) {
      console.error('Failed to update execution insights:', err);
      addToast('Failed to save execution insights.', 'error');
    }
  };

  const handleUpdateCreatorAnalysis = (
    index: number,
    field: 'name' | 'qualitative_sentiment',
    value: string
  ) => {
    const updated = [...llmCreatorsAnalysis];
    updated[index] = { ...updated[index], [field]: value };
    setLlmCreatorsAnalysis(updated);
  };

  const handleUpdateComment = (
    type: 'pos' | 'neg',
    index: number,
    field: 'author' | 'text',
    value: string
  ) => {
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

  const handleCancelDownload = () => {
    compileSessionIdRef.current += 1;
    activeIntervalsRef.current.forEach(clearInterval);
    activeIntervalsRef.current = [];
    setIsCompilingReport(false);
    setDownloadModalOpen(false);
    addToast('Report download cancelled.', 'info');
  };

  // PDF Report Download
  const handleDownloadPDF = async (reportType: string = 'CAMPAIGN_PERFORMANCE') => {
    if (isDemo) {
      if (reportType === 'CAMPAIGN_PROPOSAL') {
        downloadSampleProposalPdf();
        addToast('Sample Proposal PDF downloaded!', 'success');
      } else {
        downloadSampleExecutivePdf();
        addToast('Sample Executive Report PDF downloaded!', 'success');
      }
      return;
    }
    if (isCompilingReport) return;
    const sessionId = ++compileSessionIdRef.current;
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
    activeIntervalsRef.current.push(timerInterval);

    try {
      const report = await compileReportApi({
        campaign_id: Number(campaignId),
        report_type: reportType,
      });
      if (sessionId !== compileSessionIdRef.current) return;

      if (report && report.id) {
        let attempts = 0;
        let consecutiveErrors = 0;
        let isPolling = false;
        let isHandled = false;
        const maxAttempts = 180;
        const pollInterval = setInterval(async () => {
          if (sessionId !== compileSessionIdRef.current) {
            clearInterval(pollInterval);
            return;
          }
          if (isHandled || isPolling) return;
          isPolling = true;
          attempts++;
          try {
            const statusRes = await fetchReportStatus(report.id);
            if (isHandled || sessionId !== compileSessionIdRef.current) return;
            consecutiveErrors = 0;
            if (statusRes.status === 'READY' || statusRes.status === 'COMPLETED') {
              isHandled = true;
              clearInterval(pollInterval);
              clearInterval(timerInterval);
              activeIntervalsRef.current = activeIntervalsRef.current.filter(
                (i) => i !== pollInterval && i !== timerInterval
              );
              setIsCompilingReport(false);
              setDownloadProgress(100);
              setDownloadStage('PDF compiled successfully! Downloading file...');
              setDownloadStatus('ready');

              try {
                const currentToken =
                  token ||
                  (typeof window !== 'undefined' ? localStorage.getItem('access_token') : null);
                const dlUrl = `${BASE_URL}/reports/${report.id}/download/?token=${currentToken || ''}`;
                const res = await fetch(dlUrl, {
                  headers: currentToken ? { Authorization: `Bearer ${currentToken}` } : {},
                });
                if (sessionId !== compileSessionIdRef.current) return;
                if (res.ok) {
                  const blob = await res.blob();
                  if (sessionId !== compileSessionIdRef.current) return;
                  const blobUrl = window.URL.createObjectURL(blob);
                  const link = document.createElement('a');
                  link.href = blobUrl;
                  link.download = `${(campaign?.name || 'campaign')
                    .toLowerCase()
                    .replace(/[^a-z0-9_-]/g, '_')}_report_${report.id}.pdf`;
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
                if (sessionId !== compileSessionIdRef.current) return;
                console.error('Direct download error:', dlErr);
                const currentToken =
                  token ||
                  (typeof window !== 'undefined' ? localStorage.getItem('access_token') : null);
                const link = document.createElement('a');
                link.href = `${BASE_URL}/reports/${report.id}/download/?token=${currentToken || ''}`;
                link.download = `report_${report.id}.pdf`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
              }

              addToast('PDF report compiled and downloaded successfully!', 'success');
              setTimeout(() => {
                if (sessionId === compileSessionIdRef.current) {
                  setDownloadModalOpen(false);
                }
              }, 2200);
            } else if (statusRes.status === 'FAILED' || attempts >= maxAttempts) {
              isHandled = true;
              clearInterval(pollInterval);
              clearInterval(timerInterval);
              activeIntervalsRef.current = activeIntervalsRef.current.filter(
                (i) => i !== pollInterval && i !== timerInterval
              );
              setIsCompilingReport(false);
              setDownloadStatus('failed');
              setDownloadErrorMessage(
                'Report compilation encountered an issue. Fallback HTML backup remains available in server logs.'
              );
              addToast('PDF compilation failed or timed out.', 'error');
            }
          } catch (e: any) {
            consecutiveErrors++;
            console.warn(`Transient polling hiccup (${consecutiveErrors}/5):`, e);
            if (consecutiveErrors >= 5) {
              isHandled = true;
              clearInterval(pollInterval);
              clearInterval(timerInterval);
              activeIntervalsRef.current = activeIntervalsRef.current.filter(
                (i) => i !== pollInterval && i !== timerInterval
              );
              setIsCompilingReport(false);
              setDownloadStatus('failed');
              setDownloadErrorMessage(
                e.message || 'Network error while checking compilation status.'
              );
            }
          } finally {
            isPolling = false;
          }
        }, 1200);
        activeIntervalsRef.current.push(pollInterval);
      }
    } catch (err: any) {
      console.error('Failed to compile PDF report:', err);
      clearInterval(timerInterval);
      activeIntervalsRef.current = activeIntervalsRef.current.filter((i) => i !== timerInterval);
      setIsCompilingReport(false);
      setDownloadStatus('failed');
      setDownloadErrorMessage(err.message || 'Failed to submit report compilation request.');
      addToast('PDF compilation failed.', 'error');
    }
  };

  const isLoading = isCampaignLoading;
  const isGeneratingInsights = generateInsightsMutation.isPending;
  const isSavingInsights = saveInsightsMutation.isPending;
  const isGeneratingExecInsights = generateExecInsightsMutation.isPending;
  const isSavingExecInsights = saveExecInsightsMutation.isPending;

  return {
    activeTab,
    setActiveTab,
    hasSetDefaultTab,
    setHasSetDefaultTab,
    campaign,
    workspaceInfluencers,
    recentComments,
    analyticsData,
    isLoading,
    isError,
    error,
    isLoadingAnalytics,
    isTogglingStatus,
    isApproving,
    isCompilingReport,
    workspaceBrands,
    canManageCampaign,
    isCampaignEditable,
    allocatedCreatorFees,
    isEditCampaignOpen,
    setIsEditCampaignOpen,
    isAddCreatorOpen,
    setIsAddCreatorOpen,
    editingCreator,
    setEditingCreator,
    removingCreator,
    setRemovingCreator,
    isUpdatingCampaign: updateCampaignMutation.isPending,
    isAddingCreatorToCampaign: addInfluencerMutation.isPending,
    isUpdatingCreatorFee: updateInfluencerFeeMutation.isPending,
    isRemovingCreator: removeInfluencerMutation.isPending,
    handleUpdateCampaign,
    handleAddCreatorToCampaign,
    handleUpdateCreatorFee,
    handleRemoveCreatorFromCampaign,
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
    openSentimentModal,
    isModalOpen,
    setIsModalOpen,
    isStopConfirmOpen,
    setIsStopConfirmOpen,
    moreMenuOpen,
    setMoreMenuOpen,
    campaignInfId,
    setCampaignInfId,
    isAddingNewCreator,
    setIsAddingNewCreator,
    toggleAddNewCreatorMode,
    newCreatorFee,
    setNewCreatorFee,
    assignedCreatorOptions,
    unassignedCreatorOptions,
    hasPendingPosts,
    postUrl,
    setPostUrl,
    isSubmitting,
    errorMsg,
    setErrorMsg,
    selectedPostIdForCompare,
    setSelectedPostIdForCompare,
    comparisonData,
    setComparisonData,
    isLoadingCompare,
    llmSummary,
    setLlmSummary: setLlmSummaryWithDirty,
    llmPublicOpinion,
    setLlmPublicOpinion: setLlmPublicOpinionWithDirty,
    llmPrediction,
    setLlmPrediction: setLlmPredictionWithDirty,
    llmTopPositive,
    setLlmTopPositive: setLlmTopPositiveWithDirty,
    llmTopNegative,
    setLlmTopNegative: setLlmTopNegativeWithDirty,
    llmPositiveKeywords,
    setLlmPositiveKeywords: setLlmPositiveKeywordsWithDirty,
    llmNegativeKeywords,
    setLlmNegativeKeywords: setLlmNegativeKeywordsWithDirty,
    llmCreatorsAnalysis,
    setLlmCreatorsAnalysis,
    selectedLlmInfluencerId,
    setSelectedLlmInfluencerId,
    isGeneratingInsights,
    isSavingInsights,
    isProposalInsightsDirty,
    setIsProposalInsightsDirty,
    execLlmSummary,
    setExecLlmSummary: setExecLlmSummaryWithDirty,
    execLlmPublicOpinion,
    setExecLlmPublicOpinion: setExecLlmPublicOpinionWithDirty,
    execLlmNextSteps,
    setExecLlmNextSteps: setExecLlmNextStepsWithDirty,
    execLlmPositiveKeywords,
    setExecLlmPositiveKeywords: setExecLlmPositiveKeywordsWithDirty,
    execLlmNegativeKeywords,
    setExecLlmNegativeKeywords: setExecLlmNegativeKeywordsWithDirty,
    selectedExecLlmInfluencerId,
    setSelectedExecLlmInfluencerId,
    isGeneratingExecInsights,
    isSavingExecInsights,
    isExecInsightsDirty,
    setIsExecInsightsDirty,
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
    currencySymbol,
    loadCampaign,
    loadCampaignAnalytics,
    creatorOptions,
    handleApproveProposal,
    handleToggleCampaignStatus,
    executeStopCampaign,
    isEndingCampaign,
    isEndConfirmOpen,
    setIsEndConfirmOpen,
    executeEndCampaign,
    handleCaptureLink,
    handleGenerateLLMInsights,
    handleSaveLLMInsights,
    handleGenerateExecLLMInsights,
    handleSaveExecLLMInsights,
    handleUpdateCreatorAnalysis,
    handleUpdateComment,
    handleDownloadPDF,
    handleCancelDownload,
    id: campaignId,
    token,
    activeWorkspace,
    addToast,
    // Derived values for ExecutionTab and ProposalTab
    allPosts,
    totalPos,
    totalNeu,
    totalNeg,
    totalSentiment,
    sentimentPieData,
    hasSentiment,
    totalViews,
    totalLikes,
    totalCommentsCount,
    totalShares,
    actualCR,
    benchmarkCR,
    crDiff,
    engagementBarData,
    influencerList,
    followersPool,
    totalEngagement,
    actualObservedAAR,
    actualObservedCR,
    actualObservedRE,
    filteredTrackingPosts,
    filteredContentPosts,
    sentimentStats,
    filteredSentimentStats,
    creatorPerformanceStats,
    filteredCreatorPerformance,
    platformPerformanceStats,
    allCommentsModalOpen,
    setAllCommentsModalOpen,
    allCommentsSentiment,
    allCommentsItems,
    allCommentsCounts,
    allCommentsHasMore,
    isLoadingAllComments,
    allCommentsError,
    openAllCommentsModal,
    changeAllCommentsSentiment,
    loadMoreAllComments,
    retryAllComments,
  };
}
