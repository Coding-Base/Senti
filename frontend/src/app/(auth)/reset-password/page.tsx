'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Button } from '@/components/ui/Button';
import { useResetPassword } from '@/hooks/mutations/useAuthMutations';

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const [token, setToken] = useState<string>(() => (searchParams.get('token') || '').trim());
  const resetMutation = useResetPassword();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isDone, setIsDone] = useState(false);

  // Strip the single-use token from the browser URL bar once captured in state.
  useEffect(() => {
    const urlToken = (searchParams.get('token') || '').trim();
    if (urlToken && !token) {
      setToken(urlToken);
    }
    if (urlToken && typeof window !== 'undefined') {
      window.history.replaceState(null, '', '/reset-password');
    }
  }, [searchParams, token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!token) {
      setErrorMsg('Reset token is missing. Please open the full link from your email.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    try {
      await resetMutation.mutateAsync({ token, new_password: newPassword });
      setIsDone(true);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Reset link is invalid, expired, or has already been used.');
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8 shadow-xl space-y-6">
      {isDone ? (
        <div className="text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
            <CheckCircle2 size={26} />
          </div>
          <h1 className="text-xl font-extrabold text-[var(--text)]">Password Reset Complete</h1>
          <p className="text-xs text-[var(--muted)] leading-relaxed">
            Your password has been updated and all previous sessions have been signed out. You can
            now sign in with your new password.
          </p>
          <div className="pt-2">
            <Link
              href="/login"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold py-2.5 px-4 text-xs transition-colors"
            >
              <span>Sign In to Workspace</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
              <ShieldCheck size={22} />
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--text)] tracking-tight">
              Choose a new password
            </h1>
            <p className="text-xs text-[var(--muted)] leading-relaxed">
              Enter a strong new password for your Senti account. Use at least 8 characters with a mix
              of letters, numbers, and symbols.
            </p>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400 flex items-start gap-2">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!token ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-400">
                No reset token was found in this URL. Please open the full link from your email
                inbox or request a new reset link.
              </div>
              <Link
                href="/forgot-password"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold py-2.5 px-4 text-xs transition-colors"
              >
                Request New Reset Link <ArrowRight size={14} />
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-[var(--text)] block mb-2">
                  New Password
                </label>
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)] pointer-events-none"
                  />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    disabled={resetMutation.isPending}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full bg-[var(--bg)] border border-[var(--line)] text-[var(--text)] text-sm rounded-xl pl-10 pr-10 py-3 focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15 transition-all placeholder-[var(--muted)]/60 font-medium disabled:opacity-50"
                    placeholder="••••••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[var(--text)] block mb-2">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)] pointer-events-none"
                  />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    disabled={resetMutation.isPending}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full bg-[var(--bg)] border border-[var(--line)] text-[var(--text)] text-sm rounded-xl pl-10 pr-10 py-3 focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15 transition-all placeholder-[var(--muted)]/60 font-medium disabled:opacity-50"
                    placeholder="••••••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                isLoading={resetMutation.isPending}
                disabled={resetMutation.isPending}
                className="w-full py-3 text-xs font-bold rounded-xl shadow-lg shadow-indigo-500/20 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white flex items-center justify-center gap-2"
              >
                Update Password <ArrowRight size={14} />
              </Button>
            </form>
          )}

          <div className="text-center pt-1">
            <Link
              href="/login"
              className="text-xs text-[var(--muted)] hover:text-[var(--accent)] font-semibold transition-colors"
            >
              Back to Sign In
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col font-sans transition-colors">
      <PublicHeader />
      <main className="flex-1 pt-24 pb-12 px-4 flex items-center justify-center">
        <Suspense
          fallback={
            <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
              <Loader2 size={16} className="animate-spin text-[var(--accent)]" />
              <span>Loading password reset...</span>
            </div>
          }
        >
          <ResetPasswordContent />
        </Suspense>
      </main>
    </div>
  );
}
