'use client';

import React from 'react';
import { CheckCircle, XCircle, Info, Loader2, AlertTriangle, X } from 'lucide-react';
import { useToastStore, Toast as ToastType } from '@/stores/toastStore';

const iconMap = {
  success: <CheckCircle size={18} className="text-emerald-400 shrink-0" />,
  error: <XCircle size={18} className="text-red-400 shrink-0" />,
  info: <Info size={18} className="text-blue-400 shrink-0" />,
  loading: <Loader2 size={18} className="text-brand-primary shrink-0 animate-spin" />,
  warning: <AlertTriangle size={18} className="text-amber-400 shrink-0" />,
};

const borderMap = {
  success: 'border-l-emerald-400',
  error: 'border-l-red-400',
  info: 'border-l-blue-400',
  loading: 'border-l-brand-primary',
  warning: 'border-l-amber-400',
};

function ToastItem({ toast }: { toast: ToastType }) {
  const { removeToast } = useToastStore();

  return (
    <div
      className={`flex items-start gap-3 min-w-[320px] max-w-[420px] bg-brand-card border border-brand-border border-l-4 ${borderMap[toast.type]} rounded-xl px-4 py-3 shadow-2xl animate-slide-in-right`}
    >
      {iconMap[toast.type]}
      <p className="text-sm text-brand-text font-medium flex-1 leading-snug">
        {toast.message}
      </p>
      <button
        onClick={() => removeToast(toast.id)}
        className="text-brand-muted hover:text-brand-text transition-colors shrink-0 cursor-pointer"
      >
        <X size={14} />
      </button>
    </div>
  );
}

export function ToastContainer() {
  const { toasts } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
