'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, MailCheck, AlertCircle, ArrowRight, Coins } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Button } from '@/components/ui/Button';
import { useVerifyEmail } from '@/hooks/mutations/useBillingMutations';
import { useAuthStore } from '@/stores/authStore';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = (searchParams.get('token') || '').trim();
  const accessToken = useAuthStore((s) => s.token);
  const verifyMutation = useVerifyEmail();

  const [result, setResult] = useState<{
    verified: boolean;
    trial_granted: boolean;
    credit_balance: number;
    detail?: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleConfirmVerify = async () => {
    if (!token) {
      setErrorMsg('Verification token is missing from the link.');
      return;
    }
    setErrorMsg('');
    try {
      const res = await verifyMutation.mutateAsync(token);
      setResult(res);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '/verify-email');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Verification failed or the 24-hour link has expired.');
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8 shadow-xl space-y-5 text-center">
      {result?.verified ? (
        <>
          <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
            <CheckCircle2 size={26} />
          </div>
          <h1 className="text-xl font-extrabold text-[var(--text)]">Email Verified</h1>
          <p className="text-xs text-[var(--muted)] leading-relaxed">
            {result.trial_granted
              ? 'Your 50-credit Free Trial has been added to your wallet.'
              : 'Your email address is verified. Note: Free trial credits were already claimed on this email identity.'}
          </p>
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 py-3 px-4 inline-flex items-center gap-2 text-sm font-black text-amber-500">
            <Coins size={16} />
            <span>Wallet Balance: {(result.credit_balance ?? 0).toLocaleString()} Credits</span>
          </div>
          <div className="pt-2">
            <Link
              href={accessToken ? '/dashboard' : '/login'}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] text-white font-bold py-2.5 px-4 text-xs"
            >
              <span>{accessToken ? 'Continue to Dashboard' : 'Sign In to Workspace'}</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </>
      ) : (
        <>
          <div className="mx-auto w-12 h-12 rounded-2xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
            <MailCheck size={24} />
          </div>
          <h1 className="text-xl font-extrabold text-[var(--text)]">Confirm Your Email Address</h1>
          <p className="text-xs text-[var(--muted)] leading-relaxed">
            Click below to verify your email and automatically activate your{' '}
            <span className="font-bold text-[var(--text)]">50 Free Trial credits</span>.
          </p>

          {errorMsg && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400 flex items-start gap-2 text-left">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!token ? (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-400">
              No verification token was found in this URL. Please open the full link from your email inbox or sign in to request a new link.
            </div>
          ) : (
            <Button
              type="button"
              isLoading={verifyMutation.isPending}
              disabled={verifyMutation.isPending}
              onClick={handleConfirmVerify}
              className="w-full justify-center text-xs font-bold py-2.5"
            >
              {verifyMutation.isPending ? 'Verifying...' : 'Verify Email & Claim 50 Credits'}
            </Button>
          )}

          <div className="text-xs text-[var(--muted)] pt-2">
            <Link href="/login" className="hover:underline text-[var(--accent-text)] font-semibold">
              Back to Sign In
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col font-sans">
      <PublicHeader />
      <main className="flex-1 pt-24 pb-12 px-4 flex items-center justify-center">
        <Suspense
          fallback={
            <div className="text-xs text-[var(--muted)]">Loading verification details...</div>
          }
        >
          <VerifyEmailContent />
        </Suspense>
      </main>
    </div>
  );
}
