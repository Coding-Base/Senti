'use client';

import React from 'react';
import { CheckCircle, XCircle, Info, Loader2, AlertTriangle, X } from 'lucide-react';
import { useToastStore, Toast as ToastType } from '@/stores/toastStore';

const iconMap = {
  success: <CheckCircle size={18} className="shrink-0 text-[var(--pos)]" />,
  error: <XCircle size={18} className="shrink-0 text-[var(--neg)]" />,
  info: <Info size={18} className="shrink-0 text-[var(--neu)]" />,
  loading: <Loader2 size={18} className="shrink-0 animate-spin text-[var(--accent)]" />,
  warning: <AlertTriangle size={18} className="shrink-0 text-[var(--warn)]" />,
};

function ToastItem({ toast }: { toast: ToastType }) {
  const { removeToast } = useToastStore();
  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      className="animate-slide-in-right flex w-full max-w-[420px] items-start gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 shadow-[var(--shadow-lg)]"
    >
      {iconMap[toast.type]}
      <p className="flex-1 text-sm font-medium leading-snug text-[var(--text)]">{toast.message}</p>
      <button type="button" onClick={() => removeToast(toast.id)} aria-label="Dismiss" className="shrink-0 text-[var(--muted)] transition-colors hover:text-[var(--text)]">
        <X size={14} />
      </button>
    </div>
  );
}

export function ToastContainer() {
  const { toasts } = useToastStore();
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 z-[100] flex flex-col items-end gap-3">
      {toasts.map((toast) => <ToastItem key={toast.id} toast={toast} />)}
    </div>
  );
}

export { toast } from '@/lib/toast';
