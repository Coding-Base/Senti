'use client';

import { create } from 'zustand';
import { WALKTHROUGH_STEPS, WalkthroughStep } from '@/lib/walkthrough/steps';

export type DemoCampaignStatus = 'PROPOSAL' | 'ACTIVE' | 'STOPPED' | 'COMPLETED';
export type DemoTab = 'proposal' | 'execution' | 'analytics';
export type DemoExecutionView = 'posts' | 'targets' | 'sentiment' | 'creators' | 'platform' | 'comments';

interface WalkthroughState {
  isActive: boolean;
  showWelcomeModal: boolean;
  currentStepIndex: number;

  // Interactive sandbox state
  demoCampaignStatus: DemoCampaignStatus;
  demoHasProfiledCreator: boolean;
  demoHasAddedPost: boolean;
  demoHasProposalAudit: boolean;
  demoHasExecAudit: boolean;
  demoActiveTab: DemoTab;
  demoExecutionView: DemoExecutionView;

  // Actions
  setShowWelcomeModal: (show: boolean) => void;
  startWalkthrough: (startIndex?: number) => void;
  exitWalkthrough: () => void;
  nextStep: () => void;
  prevStep: () => void;
  goToStep: (index: number) => void;

  // Sandbox mutations
  setDemoCampaignStatus: (status: DemoCampaignStatus) => void;
  setDemoHasProfiledCreator: (v: boolean) => void;
  setDemoHasAddedPost: (v: boolean) => void;
  setDemoHasProposalAudit: (v: boolean) => void;
  setDemoHasExecAudit: (v: boolean) => void;
  setDemoActiveTab: (tab: DemoTab) => void;
  setDemoExecutionView: (view: DemoExecutionView) => void;
  resetDemoState: () => void;
}

const initialSandboxState = {
  demoCampaignStatus: 'PROPOSAL' as DemoCampaignStatus,
  demoHasProfiledCreator: true,
  demoHasAddedPost: false,
  demoHasProposalAudit: false,
  demoHasExecAudit: false,
  demoActiveTab: 'proposal' as DemoTab,
  demoExecutionView: 'posts' as DemoExecutionView,
};

function syncSandboxForStep(step: WalkthroughStep, current: WalkthroughState): Partial<WalkthroughState> {
  const patch: Partial<WalkthroughState> = {};
  if (step.requiredCampaignStatus) {
    // Allow STOPPED/COMPLETED if user already progressed past ACTIVE in Chapter 3+
    if (step.requiredCampaignStatus === 'PROPOSAL') {
      patch.demoCampaignStatus = 'PROPOSAL';
    } else if (current.demoCampaignStatus === 'PROPOSAL') {
      patch.demoCampaignStatus = 'ACTIVE';
    }
  }
  if (step.requiredTab) {
    patch.demoActiveTab = step.requiredTab;
  }
  if (step.requiredView) {
    patch.demoExecutionView = step.requiredView;
  }
  return patch;
}

export const useWalkthroughStore = create<WalkthroughState>((set, get) => ({
  isActive: false,
  showWelcomeModal: false,
  currentStepIndex: 0,
  ...initialSandboxState,

  setShowWelcomeModal: (show) => set({ showWelcomeModal: show }),

  startWalkthrough: (startIndex = 0) => {
    const safeIdx = Math.max(0, Math.min(startIndex, WALKTHROUGH_STEPS.length - 1));
    const step = WALKTHROUGH_STEPS[safeIdx];
    const state = get();
    set({
      ...initialSandboxState,
      isActive: true,
      showWelcomeModal: false,
      currentStepIndex: safeIdx,
      ...syncSandboxForStep(step, { ...state, ...initialSandboxState }),
    });
  },

  exitWalkthrough: () => set({ isActive: false, showWelcomeModal: false }),

  nextStep: () => {
    const state = get();
    const nextIdx = state.currentStepIndex + 1;
    if (nextIdx >= WALKTHROUGH_STEPS.length) {
      set({ isActive: false });
      return;
    }
    const step = WALKTHROUGH_STEPS[nextIdx];
    set({
      currentStepIndex: nextIdx,
      ...syncSandboxForStep(step, state),
    });
  },

  prevStep: () => {
    const state = get();
    const prevIdx = Math.max(0, state.currentStepIndex - 1);
    const step = WALKTHROUGH_STEPS[prevIdx];
    set({
      currentStepIndex: prevIdx,
      ...syncSandboxForStep(step, state),
    });
  },

  goToStep: (index) => {
    const state = get();
    const safeIdx = Math.max(0, Math.min(index, WALKTHROUGH_STEPS.length - 1));
    const step = WALKTHROUGH_STEPS[safeIdx];
    set({
      currentStepIndex: safeIdx,
      ...syncSandboxForStep(step, state),
    });
  },

  setDemoCampaignStatus: (demoCampaignStatus) => set({ demoCampaignStatus }),
  setDemoHasProfiledCreator: (demoHasProfiledCreator) => set({ demoHasProfiledCreator }),
  setDemoHasAddedPost: (demoHasAddedPost) => set({ demoHasAddedPost }),
  setDemoHasProposalAudit: (demoHasProposalAudit) => set({ demoHasProposalAudit }),
  setDemoHasExecAudit: (demoHasExecAudit) => set({ demoHasExecAudit }),
  setDemoActiveTab: (demoActiveTab) => set({ demoActiveTab }),
  setDemoExecutionView: (demoExecutionView) => set({ demoExecutionView }),
  resetDemoState: () => set({ ...initialSandboxState }),
}));
