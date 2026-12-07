import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileText, CheckCircle2, AlertCircle, X, Clock } from 'lucide-react';

interface ReportProgressModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCancel?: () => void;
  reportType?: string;
  progress: number;
  stage: string;
  elapsedSeconds: number;
  status: 'compiling' | 'ready' | 'failed';
  errorMessage?: string;
}

export const ReportProgressModal: React.FC<ReportProgressModalProps> = ({
  isOpen,
  onClose,
  onCancel,
  reportType = 'CAMPAIGN_PERFORMANCE',
  progress,
  stage,
  elapsedSeconds,
  status,
  errorMessage,
}) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  if (!isOpen || !mounted) return null;

  const isProposal =
    reportType === 'CAMPAIGN_PROPOSAL' || reportType.toLowerCase().includes('proposal');
  const title = isProposal ? 'Campaign Proposal' : 'Campaign Audit Report';
  const clampedProgress = Math.min(100, Math.max(0, Math.round(progress)));

  const handleDismiss = () => {
    if (status === 'compiling' && onCancel) {
      onCancel();
    } else {
      onClose();
    }
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainingSecs = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${remainingSecs.toString().padStart(2, '0')}`;
  };

  const statusConfig =
    status === 'ready'
      ? {
          badgeBg: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-500',
          dotBg: 'bg-emerald-500',
          barBg: 'bg-emerald-500',
          label: 'Ready for download',
          pill: 'Complete',
        }
      : status === 'failed'
      ? {
          badgeBg: 'bg-rose-500/10 border-rose-500/25 text-rose-500',
          dotBg: 'bg-rose-500',
          barBg: 'bg-rose-500',
          label: 'Compilation failed',
          pill: 'Failed',
        }
      : {
          badgeBg: 'bg-indigo-500/10 border-indigo-500/25 text-[var(--accent)]',
          dotBg: 'bg-[var(--accent)]',
          barBg: 'bg-gradient-to-r from-indigo-500 to-violet-500',
          label: 'Generating PDF',
          pill: 'In Progress',
        };

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-3 sm:p-4 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={() => {
          if (status !== 'compiling') onClose();
        }}
      />

      {/* Modal Card */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-progress-title"
        className="relative z-10 w-full max-w-[calc(100vw-1.5rem)] sm:max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)] text-[var(--text)] shadow-2xl"
      >
        {/* Top subtle accent line */}
        <div className="h-1 w-full bg-[var(--bg)]">
          <div
            className={`h-full transition-all duration-300 ease-out ${statusConfig.barBg}`}
            style={{ width: `${Math.max(status === 'compiling' ? 6 : 100, clampedProgress)}%` }}
          />
        </div>

        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl border flex items-center justify-center shrink-0 ${statusConfig.badgeBg}`}
              >
                {status === 'ready' ? (
                  <CheckCircle2 size={20} />
                ) : status === 'failed' ? (
                  <AlertCircle size={20} />
                ) : (
                  <FileText size={20} />
                )}
              </div>

              <div className="min-w-0">
                <h3
                  id="report-progress-title"
                  className="text-sm sm:text-base font-bold tracking-tight text-[var(--text)] truncate"
                >
                  {title}
                </h3>
                <div className="flex items-center gap-2 mt-0.5 sm:mt-1">
                  <span className={`inline-block h-2 w-2 rounded-full shrink-0 ${statusConfig.dotBg}`} />
                  <span className="text-xs font-medium text-[var(--muted)] truncate">
                    {statusConfig.label}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label={status === 'compiling' ? 'Cancel download' : 'Close'}
              className="p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--bg)] transition-colors cursor-pointer shrink-0"
            >
              <X size={18} />
            </button>
          </div>

          {/* Progress Section */}
          <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)]/60 p-3.5 sm:p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text)] leading-snug break-words min-w-0 flex-1">
                {stage}
              </span>
              <span className="text-xs font-bold tabular-nums text-[var(--accent)] shrink-0">
                {clampedProgress}%
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-[var(--line)]/60 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ease-out ${statusConfig.barBg}`}
                style={{ width: `${Math.max(4, clampedProgress)}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[var(--muted)]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Clock size={12} className="shrink-0" />
                <span>Elapsed</span>
                <span className="font-mono font-semibold text-[var(--text)] tabular-nums">
                  {formatTime(elapsedSeconds)}
                </span>
              </span>
              <span className="px-2 py-0.5 rounded-md border border-[var(--line)] bg-[var(--surface)] font-semibold uppercase tracking-wider text-[10px]">
                {statusConfig.pill}
              </span>
            </div>
          </div>

          {/* Error Notification */}
          {status === 'failed' && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-500 font-medium break-words">
              {errorMessage || 'Report generation failed. Please try again.'}
            </div>
          )}

          {/* Footer Action */}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            {status === 'compiling' ? (
              <button
                type="button"
                onClick={handleDismiss}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl text-xs font-semibold border border-[var(--line)] bg-[var(--bg)] hover:bg-[var(--surface-hover)] text-[var(--text)] transition-colors cursor-pointer"
              >
                Cancel
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl text-xs font-bold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition-colors cursor-pointer"
              >
                {status === 'ready' ? 'Done' : 'Dismiss'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
