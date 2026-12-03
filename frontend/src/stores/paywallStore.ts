import { create } from 'zustand';

export interface PaywallContextPayload {
  requiredCredits: number;
  availableCredits: number;
  action: string;
  detail?: string;
  canUsePersonalCredits?: boolean;
  personalCreditsAvailable?: number;
  workspaceName?: string;
}

interface PaywallState {
  isOpen: boolean;
  requiredCredits: number;
  availableCredits: number;
  action: string;
  detail: string;
  canUsePersonalCredits: boolean;
  personalCreditsAvailable: number;
  workspaceName: string;
  _consentResolver: ((accepted: boolean) => void) | null;
  openPaywall: (payload: PaywallContextPayload) => void;
  requestPersonalCreditConsent: (payload: PaywallContextPayload) => Promise<boolean>;
  resolvePersonalCreditConsent: (accepted: boolean) => void;
  closePaywall: () => void;
  resetPaywall: () => void;
}

export const usePaywallStore = create<PaywallState>((set, get) => ({
  isOpen: false,
  requiredCredits: 1,
  availableCredits: 0,
  action: 'complete this action',
  detail: '',
  canUsePersonalCredits: false,
  personalCreditsAvailable: 0,
  workspaceName: '',
  _consentResolver: null,

  openPaywall: (payload) =>
    set({
      isOpen: true,
      requiredCredits: Number.isFinite(payload.requiredCredits) && payload.requiredCredits > 0 ? payload.requiredCredits : 1,
      availableCredits: Number.isFinite(payload.availableCredits) && payload.availableCredits >= 0 ? payload.availableCredits : 0,
      action: payload.action || 'complete this action',
      detail: payload.detail || '',
      canUsePersonalCredits: Boolean(payload.canUsePersonalCredits),
      personalCreditsAvailable:
        Number.isFinite(payload.personalCreditsAvailable) && (payload.personalCreditsAvailable ?? 0) >= 0
          ? Number(payload.personalCreditsAvailable)
          : 0,
      workspaceName: payload.workspaceName || '',
    }),

  requestPersonalCreditConsent: (payload) => {
    const prev = get()._consentResolver;
    if (prev) prev(false);
    return new Promise<boolean>((resolve) => {
      set({
        isOpen: true,
        requiredCredits: Number.isFinite(payload.requiredCredits) && payload.requiredCredits > 0 ? payload.requiredCredits : 1,
        availableCredits: Number.isFinite(payload.availableCredits) && payload.availableCredits >= 0 ? payload.availableCredits : 0,
        action: payload.action || 'complete this action',
        detail: payload.detail || '',
        canUsePersonalCredits: true,
        personalCreditsAvailable:
          Number.isFinite(payload.personalCreditsAvailable) && (payload.personalCreditsAvailable ?? 0) >= 0
            ? Number(payload.personalCreditsAvailable)
            : 0,
        workspaceName: payload.workspaceName || '',
        _consentResolver: resolve,
      });
    });
  },

  resolvePersonalCreditConsent: (accepted) => {
    const resolver = get()._consentResolver;
    set({
      isOpen: false,
      canUsePersonalCredits: false,
      personalCreditsAvailable: 0,
      workspaceName: '',
      _consentResolver: null,
    });
    if (resolver) resolver(accepted);
  },

  closePaywall: () => {
    const resolver = get()._consentResolver;
    set({
      isOpen: false,
      canUsePersonalCredits: false,
      personalCreditsAvailable: 0,
      workspaceName: '',
      _consentResolver: null,
    });
    if (resolver) resolver(false);
  },

  resetPaywall: () => {
    const resolver = get()._consentResolver;
    set({
      isOpen: false,
      requiredCredits: 1,
      availableCredits: 0,
      action: 'complete this action',
      detail: '',
      canUsePersonalCredits: false,
      personalCreditsAvailable: 0,
      workspaceName: '',
      _consentResolver: null,
    });
    if (resolver) resolver(false);
  },
}));
