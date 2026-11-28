import { create } from 'zustand';

export interface PaywallContextPayload {
  requiredCredits: number;
  availableCredits: number;
  action: string;
  detail?: string;
}

interface PaywallState {
  isOpen: boolean;
  requiredCredits: number;
  availableCredits: number;
  action: string;
  detail: string;
  openPaywall: (payload: PaywallContextPayload) => void;
  closePaywall: () => void;
  resetPaywall: () => void;
}

export const usePaywallStore = create<PaywallState>((set) => ({
  isOpen: false,
  requiredCredits: 1,
  availableCredits: 0,
  action: 'complete this action',
  detail: '',

  openPaywall: (payload) =>
    set({
      isOpen: true,
      requiredCredits: Number.isFinite(payload.requiredCredits) && payload.requiredCredits > 0 ? payload.requiredCredits : 1,
      availableCredits: Number.isFinite(payload.availableCredits) && payload.availableCredits >= 0 ? payload.availableCredits : 0,
      action: payload.action || 'complete this action',
      detail: payload.detail || '',
    }),

  closePaywall: () => set({ isOpen: false }),

  resetPaywall: () =>
    set({
      isOpen: false,
      requiredCredits: 1,
      availableCredits: 0,
      action: 'complete this action',
      detail: '',
    }),
}));
