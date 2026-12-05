'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Mail, ArrowLeft, ArrowRight, CheckCircle2, AlertCircle, KeyRound } from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Button } from '@/components/ui/Button';
import { useForgotPassword } from '@/hooks/mutations/useAuthMutations';

export default function ForgotPasswordPage() {
  const forgotMutation = useForgotPassword();
  const [email, setEmail] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmed = email.trim();
    if (!trimmed) {
      setErrorMsg('Please enter your email address.');
      return;
    }

    try {
      await forgotMutation.mutateAsync({ email: trimmed });
      setSubmittedEmail(trimmed);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to process your request right now. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col font-sans transition-colors">
      <PublicHeader />

      <main className="flex-1 pt-24 pb-12 px-4 flex items-center justify-center">
        <div className="w-full max-w-md rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8 shadow-xl space-y-6">
          {submittedEmail ? (
            <div className="text-center space-y-4">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                <CheckCircle2 size={26} />
              </div>
              <h1 className="text-xl font-extrabold text-[var(--text)]">Check Your Inbox</h1>
              <p className="text-xs text-[var(--muted)] leading-relaxed">
                If an account exists for{' '}
                <span className="font-semibold text-[var(--text)]">{submittedEmail}</span>, we&apos;ve
                sent a password reset link. The link expires in 60 minutes and can only be used once.
              </p>
              <div className="pt-2 space-y-2.5">
                <Link
                  href="/login"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold py-2.5 px-4 text-xs transition-colors"
                >
                  <ArrowLeft size={14} />
                  <span>Return to Sign In</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedEmail(null);
                    setErrorMsg('');
                  }}
                  className="w-full text-xs text-[var(--muted)] hover:text-[var(--text)] font-semibold py-1.5 cursor-pointer"
                >
                  Try a different email address
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
                  <KeyRound size={22} />
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--text)] tracking-tight">
                  Reset your password
                </h1>
                <p className="text-xs text-[var(--muted)] leading-relaxed">
                  Enter the email address associated with your Senti account and we&apos;ll send you a
                  secure, single-use reset link.
                </p>
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400 flex items-start gap-2">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-[var(--text)] block mb-2">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)] pointer-events-none"
                    />
                    <input
                      type="email"
                      required
                      disabled={forgotMutation.isPending}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-[var(--bg)] border border-[var(--line)] text-[var(--text)] text-sm rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15 transition-all placeholder-[var(--muted)]/60 font-medium disabled:opacity-50"
                      placeholder="name@company.com"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  isLoading={forgotMutation.isPending}
                  disabled={forgotMutation.isPending}
                  className="w-full py-3 text-xs font-bold rounded-xl shadow-lg shadow-indigo-500/20 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white flex items-center justify-center gap-2"
                >
                  Send Reset Link <ArrowRight size={14} />
                </Button>
              </form>

              <div className="text-center pt-1">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)] hover:text-[var(--accent)] font-semibold transition-colors"
                >
                  <ArrowLeft size={13} />
                  Back to Sign In
                </Link>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
