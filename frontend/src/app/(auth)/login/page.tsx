'use client';

import React, { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Mail, Lock, Eye, EyeOff, ArrowRight, Target, BarChart3, FileText, Loader2 } from 'lucide-react';
import { useLogin, useGoogleAuth } from '@/hooks/mutations/useAuthMutations';
import { Button } from '@/components/ui/Button';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get('redirect') || '/dashboard';
  const redirectTarget =
    rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') && !rawRedirect.startsWith('/\\')
      ? rawRedirect
      : '/dashboard';
  const loginMutation = useLogin();
  const googleAuthMutation = useGoogleAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    try {
      await loginMutation.mutateAsync({
        email: email.trim(),
        password,
      });
      router.replace(redirectTarget);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid email or password. Please try again.');
    }
  };

  const handleGoogleCredential = async (credential: string) => {
    setErrorMsg('');
    try {
      const result = await googleAuthMutation.mutateAsync(credential);
      if ('status' in result && result.status === 'needs_workspace') {
        // Brand-new user — pass pending onboarding payload via sessionStorage (not URL)
        sessionStorage.setItem(
          'senti_google_onboarding',
          JSON.stringify({
            google_token: result.google_token,
            display_name: result.display_name,
            email: result.email,
          })
        );
        router.replace('/onboarding');
      } else {
        router.replace(redirectTarget);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed. Please try again.');
    }
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[var(--bg)] text-[var(--text)] flex flex-col font-sans transition-colors">
      {/* Header from home page */}
      <PublicHeader />

      {/* Full-bleed two-column layout fitting viewport on desktop */}
      <main className="flex-1 pt-16 grid grid-cols-1 lg:grid-cols-12 w-full min-h-0">
        
        {/* Left Column - 50% width on desktop */}
        <div className="lg:col-span-6 flex flex-col justify-center p-6 sm:p-10 lg:px-12 lg:py-8 xl:px-16 bg-gradient-to-br from-[#0c0e15] via-[#121622] to-[#1a1f30] text-white relative overflow-hidden border-b lg:border-b-0 lg:border-r border-white/10">
          {/* Ambient lighting glows */}
          <div className="absolute -top-32 -left-32 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 right-0 w-80 h-80 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-xl space-y-6">
            {/* Headline and narrative */}
            <div className="space-y-2.5">
              <h1 className="text-3xl sm:text-4xl lg:text-[2.5rem] font-extrabold tracking-tight text-white font-sans leading-[1.12]">
                Verify creator impact before you deploy budget.
              </h1>
              <p className="text-sm text-slate-300/85 leading-relaxed font-sans">
                Audit audience sentiment authenticity, detect bot anomalies, and track campaign ROI across Instagram and TikTok in real-time.
              </p>
            </div>

            {/* 3 Key Feature Bullets */}
            <div className="space-y-3">
              <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.07] backdrop-blur-sm">
                <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center shrink-0 mt-0.5 text-indigo-300">
                  <Target size={18} />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-wide font-sans">Proprietary Senti Scoring</h2>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed font-sans">
                    4-pillar weighted engine evaluating authentic sentiment vs synthetic engagement.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.07] backdrop-blur-sm">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center shrink-0 mt-0.5 text-amber-300">
                  <BarChart3 size={18} />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-wide font-sans">Real-Time Comment Auditing</h2>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed font-sans">
                    Instant NLP emotion classification, keyword clustering, and anomaly spike alerts.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.07] backdrop-blur-sm">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0 mt-0.5 text-emerald-300">
                  <FileText size={18} />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-wide font-sans">Executive Board Reports</h2>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed font-sans">
                    One-click compiled PDF dossiers for client approvals, deliverables, and ROI analysis.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column - 50% width on desktop */}
        <div className="lg:col-span-6 flex justify-center p-6 sm:p-10 lg:px-12 lg:py-6 bg-[var(--surface)] text-[var(--text)] overflow-y-auto">
          <div className="w-full max-w-md space-y-4 my-auto">
            
            {/* Header */}
            <div>
              <span className="text-[11px] uppercase tracking-wider font-bold text-[var(--accent)] block mb-1 font-sans">
                Workspace Authentication
              </span>
              <h2 className="text-2xl sm:text-[1.75rem] font-extrabold text-[var(--text)] tracking-tight font-sans">
                Sign in to your account
              </h2>
            </div>

            {/* Error banner */}
            {errorMsg && (
              <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs font-semibold leading-relaxed">
                {errorMsg}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="login-email" className="text-xs font-bold text-[var(--text)] block mb-1.5 font-sans">
                  Email Address
                </label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)] pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    disabled={loginMutation.isPending}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-[var(--bg)] border border-[var(--line)] text-[var(--text)] text-sm rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15 transition-all placeholder-[var(--muted)]/60 font-medium font-sans disabled:opacity-50"
                    placeholder="name@company.com"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="text-xs font-bold text-[var(--text)] block font-sans">
                    Password
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs text-[var(--muted)] hover:text-[var(--accent)] transition-colors font-semibold font-sans"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)] pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    disabled={loginMutation.isPending}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-[var(--bg)] border border-[var(--line)] text-[var(--text)] text-sm rounded-xl pl-10 pr-10 py-2.5 focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15 transition-all placeholder-[var(--muted)]/60 font-medium font-sans disabled:opacity-50"
                    placeholder="••••••••••••"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-[var(--line)] bg-[var(--bg)] text-[var(--accent)] focus:ring-[var(--accent)] cursor-pointer accent-[var(--accent)]"
                  />
                  <span className="text-xs text-[var(--muted)] hover:text-[var(--text)] transition-colors font-medium font-sans">
                    Keep me signed in for 30 days
                  </span>
                </label>
              </div>

              <Button
                type="submit"
                isLoading={loginMutation.isPending}
                className="w-full py-3 text-sm font-bold rounded-xl shadow-lg shadow-indigo-500/20 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition-all flex items-center justify-center gap-2 font-sans"
              >
                Sign in to Workspace <ArrowRight size={16} />
              </Button>
            </form>

            {Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) && (
              <>
                {/* Divider */}
                <div className="flex items-center gap-4">
                  <div className="h-[1px] flex-1 bg-[var(--line)]" />
                  <span className="text-xs uppercase font-bold text-[var(--muted)] tracking-wider font-sans">or</span>
                  <div className="h-[1px] flex-1 bg-[var(--line)]" />
                </div>

                {/* Google Sign-In */}
                <GoogleSignInButton
                  onCredential={handleGoogleCredential}
                  disabled={loginMutation.isPending || googleAuthMutation.isPending}
                />
              </>
            )}

            {/* Toggle to Register */}
            <div className="text-center pt-1">
              <p className="text-xs text-[var(--muted)] font-sans">
                Don&apos;t have a workspace yet?{' '}
                <Link
                  href="/register"
                  className="text-[var(--accent)] hover:underline font-bold transition-colors inline-flex items-center gap-1 font-sans"
                >
                  Create workspace <ArrowRight size={13} />
                </Link>
              </p>
            </div>

          </div>
        </div>

      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center text-[var(--muted)] text-sm">
          <Loader2 className="animate-spin mr-2 text-[var(--accent)]" size={20} />
          <span>Loading sign in...</span>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
