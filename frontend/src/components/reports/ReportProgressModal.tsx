import React from 'react';
import { FileText, Sparkles, CheckCircle2, AlertCircle, X, Clock } from 'lucide-react';

interface ReportProgressModalProps {
  isOpen: boolean;
  onClose: () => void;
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
  reportType = 'CAMPAIGN_PERFORMANCE',
  progress,
  stage,
  elapsedSeconds,
  status,
  errorMessage,
}) => {
  if (!isOpen) return null;

  const isProposal = reportType === 'CAMPAIGN_PROPOSAL' || reportType.toLowerCase().includes('proposal');
  const title = isProposal ? 'Compiling Campaign Proposal' : 'Compiling Campaign Audit Report';

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainingSecs = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${remainingSecs.toString().padStart(2, '0')}s`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity"
        onClick={() => {
          if (status !== 'compiling') onClose();
        }}
      />

      {/* Content Card */}
      <div className="relative bg-brand-card border border-brand-border/80 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.6)] w-full max-w-lg z-10 p-6 md:p-8 space-y-6 animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3.5">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center border shadow-inner ${
              status === 'ready'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : status === 'failed'
                ? 'bg-red-500/10 border-red-500/30 text-red-400'
                : 'bg-brand-primary/10 border-brand-primary/30 text-brand-primary'
            }`}>
              {status === 'ready' ? (
                <CheckCircle2 size={24} className="animate-bounce" />
              ) : status === 'failed' ? (
                <AlertCircle size={24} />
              ) : (
                <Sparkles size={24} className="animate-spin text-brand-primary" style={{ animationDuration: '3s' }} />
              )}
            </div>
            <div>
              <h3 className="text-base font-black text-brand-text tracking-tight">
                {title}
              </h3>
              <div className="flex items-center gap-2 mt-1">
                <span className="flex h-2 w-2 relative">
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    status === 'ready' ? 'bg-emerald-400' : status === 'failed' ? 'bg-red-400' : 'bg-brand-primary'
                  }`} />
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${
                    status === 'ready' ? 'bg-emerald-500' : status === 'failed' ? 'bg-red-500' : 'bg-brand-primary'
                  }`} />
                </span>
                <span className="text-xs font-semibold text-brand-muted">
                  {status === 'ready' ? 'Ready for download' : status === 'failed' ? 'Compilation error' : 'Server worker compiling PDF'}
                </span>
              </div>
            </div>
          </div>

          {status !== 'compiling' && (
            <button
              onClick={onClose}
              className="text-brand-muted hover:text-brand-text p-1.5 rounded-lg hover:bg-brand-border/60 transition-colors"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Progress Bar Container */}
        <div className="space-y-2.5">
          <div className="flex justify-between items-center text-xs font-bold">
            <span className="text-brand-text flex items-center gap-1.5">
              <FileText size={14} className="text-brand-primary" />
              <span>{stage}</span>
            </span>
            <span className="text-brand-primary font-black text-sm">
              {Math.min(100, Math.max(0, Math.round(progress)))}%
            </span>
          </div>

          <div className="w-full h-3.5 bg-brand-bg rounded-full overflow-hidden border border-brand-border/60 p-0.5 relative shadow-inner">
            <div
              className={`h-full rounded-full transition-all duration-300 ease-out relative ${
                status === 'ready'
                  ? 'bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.5)]'
                  : status === 'failed'
                  ? 'bg-red-500'
                  : 'bg-gradient-to-r from-brand-primary via-purple-500 to-indigo-500 shadow-[0_0_12px_rgba(139,92,246,0.4)]'
              }`}
              style={{ width: `${Math.min(100, Math.max(4, progress))}%` }}
            >
              {status === 'compiling' && (
                <div className="absolute inset-0 bg-white/20 animate-pulse rounded-full" />
              )}
            </div>
          </div>
        </div>

        {/* Elapsed Time & Status Notice */}
        <div className="bg-brand-bg/60 border border-brand-border/50 rounded-xl p-3.5 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-brand-muted font-medium">
            <Clock size={14} className="text-brand-primary shrink-0" />
            <span>Elapsed Time:</span>
            <span className="font-bold text-brand-text font-mono">{formatTime(elapsedSeconds)}</span>
          </div>
          <span className="text-xxs font-bold uppercase tracking-wider text-brand-muted/80">
            {status === 'compiling' ? 'Worker Active' : status === 'ready' ? 'Complete' : 'Stopped'}
          </span>
        </div>

        {/* Error Notification if any */}
        {status === 'failed' && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3.5 text-xs text-red-300 font-medium">
            {errorMessage || 'Report generation failed. Please try again or inspect server logs.'}
          </div>
        )}

        {/* Informative Guidance */}
        {status === 'compiling' && (
          <p className="text-xxs text-brand-muted/80 text-center leading-relaxed font-medium">
            Compiling high-resolution charts, aggregating creator metrics, and formatting PDF pages with WeasyPrint. Please keep this browser window open.
          </p>
        )}

        {/* Footer Action for Complete / Failed */}
        {status !== 'compiling' && (
          <div className="pt-1 flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-brand-primary text-white hover:bg-brand-primary/90 transition-colors shadow-md"
            >
              {status === 'ready' ? 'Done' : 'Dismiss'}
            </button>
          </div>
        )}

      </div>
    </div>
  );
};
