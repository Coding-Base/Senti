'use client';

import React, { useState } from 'react';
import { MailWarning, CheckCircle2, RefreshCw } from 'lucide-react';
import { useCurrentUser } from '@/hooks/queries/useAuth';
import { useResendVerification } from '@/hooks/mutations/useBillingMutations';

export function VerificationBanner() {
  const { data: user } = useCurrentUser();
  const resendMutation = useResendVerification();
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!user || user.is_email_verified !== false) {
    return null;
  }

  const handleResend = async () => {
    setStatusMsg(null);
    try {
      const res = await resendMutation.mutateAsync();
      setStatusMsg({
        type: 'ok',
        text: res?.detail || 'Verification link sent! Check your inbox to claim 50 Free Trial credits.',
      });
    } catch (err: any) {
      setStatusMsg({
        type: 'err',
        text: err?.message || 'Unable to resend verification email right now.',
      });
    }
  };

  return (
    <div className="mb-5 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start sm:items-center gap-2.5 text-amber-900 dark:text-amber-200">
        <MailWarning size={18} className="text-amber-500 shrink-0 mt-0.5 sm:mt-0" />
        <div>
          <span className="font-bold">Verify your email ({user.email})</span> to unlock your{' '}
          <span className="font-bold">50 Free Trial credits</span> and enable Paystack purchases.
          {statusMsg && (
            <div
              className={`mt-1 font-semibold flex items-center gap-1 ${
                statusMsg.type === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
              }`}
            >
              {statusMsg.type === 'ok' && <CheckCircle2 size={12} />}
              <span>{statusMsg.text}</span>
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        disabled={resendMutation.isPending}
        onClick={handleResend}
        className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3.5 py-2 transition-colors cursor-pointer disabled:opacity-50"
      >
        <RefreshCw size={12} className={resendMutation.isPending ? 'animate-spin' : ''} />
        <span>{resendMutation.isPending ? 'Sending...' : 'Resend Verification Email'}</span>
      </button>
    </div>
  );
}
