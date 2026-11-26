import { useToastStore, ToastType } from '@/stores/toastStore';

const activeToastMessages = new Set<string>();

export const toast = {
  show: (message: string, type: ToastType, duration = 5000) => {
    if (typeof window === 'undefined') return '';
    const key = `${type}:${message}`;
    if (activeToastMessages.has(key)) return '';

    activeToastMessages.add(key);
    setTimeout(() => activeToastMessages.delete(key), 2000);

    return useToastStore.getState().addToast(message, type, duration);
  },
  success: (message: string, duration?: number) => toast.show(message, 'success', duration),
  error: (message: string, duration?: number) => toast.show(message, 'error', duration),
  info: (message: string, duration?: number) => toast.show(message, 'info', duration),
  warning: (message: string, duration?: number) => toast.show(message, 'warning', duration),
};
