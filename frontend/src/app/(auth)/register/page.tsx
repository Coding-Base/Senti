'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Mail, Lock, Eye, EyeOff, Building2, ArrowRight, CheckCircle2, ShieldCheck, Sparkles, Layers } from 'lucide-react';
import { useRegister, useGoogleAuth } from '@/hooks/mutations/useAuthMutations';
import { Button } from '@/components/ui/Button';
import { SentiMark } from '@/components/brand/SentiLogo';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';

export default function RegisterPage() {
  const router = useRouter();
  const registerMutation = useRegister();
  const googleAuthMutation = useGoogleAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  // All workspaces automatically default to AGENCY, and the registering user is workspace ADMIN
  const role = 'ADMIN';
  const workspaceType = 'AGENCY';
  
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const redirectTimerRef = React.useRef<NodeJS.Timeout | null>(null);

  React.useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    try {
      await registerMutation.mutateAsync({
        email: email.trim(),
        password,
        role,
        workspace_name: workspaceName.trim(),
        workspace_type: workspaceType,
      });

      setSuccessMsg('Workspace provisioned! Check your email for a verification link to unlock your 50 Free Trial credits. Redirecting to login...');
      redirectTimerRef.current = setTimeout(() => {
        router.replace('/login');
      }, 1500);
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed. Please check inputs and try again.');
    }
  };

  const handleGoogleCredential = async (credential: string) => {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const result = await googleAuthMutation.mutateAsync(credential);
      if ('status' in result && result.status === 'needs_workspace') {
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
        router.replace('/dashboard');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Google sign-up failed. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col font-sans transition-colors">
      {/* Header from home page */}
      <PublicHeader />

      {/* Full-bleed two-column layout taking full width and height of screen */}
      <main className="flex-1 pt-16 sm:pt-20 grid grid-cols-1 lg:grid-cols-12 w-full">
        
        {/* Left Column - 50% width on desktop */}
        <div className="lg:col-span-6 flex flex-col justify-between p-8 sm:p-12 lg:p-16 xl:p-20 bg-gradient-to-br from-[#0c0e15] via-[#121622] to-[#1a1f30] text-white relative overflow-hidden border-b lg:border-b-0 lg:border-r border-white/10">
          {/* Ambient lighting glows */}
          <div className="absolute -top-32 -left-32 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 right-0 w-80 h-80 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />

          {/* Top Brand */}
          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <SentiMark size={40} className="shadow-lg shadow-indigo-500/25" />
              <div className="flex flex-col leading-none">
                <span className="text-xl font-bold tracking-tight text-white font-sans">
                  Senti
                </span>
                <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-indigo-300/80 mt-1 font-sans">
                  Influencer Intelligence
                </span>
              </div>
            </div>

            {/* Headline and narrative */}
            <div className="mt-10 sm:mt-12 space-y-4">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white font-sans leading-[1.15]">
                Turn creator intelligence into verifiable revenue.
              </h1>
              <p className="text-sm sm:text-base text-slate-300/85 leading-relaxed font-sans max-w-xl">
                Deploy a dedicated command workspace to manage multiple client rosters, monitor sentiment shifts, and export branded pitch reports.
              </p>
            </div>

            {/* 3 Key Feature Bullets */}
            <div className="mt-10 sm:mt-12 space-y-4 max-w-xl">
              <div className="flex items-start gap-4 p-4 rounded-2xl bg-white/[0.04] border border-white/[0.07] backdrop-blur-sm">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center shrink-0 mt-0.5 text-indigo-300">
                  <Building2 size={20} />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-wide font-sans">Isolated Workspace</h2>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed font-sans">
                    Dedicated data silo for your team, clients, and custom influencer lists.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 p-4 rounded-2xl bg-white/[0.04] border border-white/[0.07] backdrop-blur-sm">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center shrink-0 mt-0.5 text-amber-300">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-wide font-sans">Automated Comment Ingestion</h2>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed font-sans">
                    Zero-maintenance polling pipeline connecting TikTok, Instagram, and YouTube.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 p-4 rounded-2xl bg-white/[0.04] border border-white/[0.07] backdrop-blur-sm">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0 mt-0.5 text-emerald-300">
                  <Layers size={20} />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-wide font-sans">Client-Ready Deliverable Tracking</h2>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed font-sans">
                    Track live deliverable links, views, engagements, and generate client-ready PDF dossiers.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Activation Guarantee */}
          <div className="relative z-10 pt-8 mt-10 border-t border-white/[0.08] flex items-center justify-between text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <ShieldCheck size={16} className="text-emerald-400" />
              <span className="font-semibold text-slate-300">Instant Activation</span>
            </div>
            <span className="text-slate-400 font-mono text-[11px]">No Credit Card Required</span>
          </div>
        </div>

        {/* Right Column - 50% width on desktop */}
        <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12 lg:p-16 xl:p-20 bg-[var(--surface)] text-[var(--text)]">
          <div className="w-full max-w-md space-y-6">
            
            {/* Header */}
            <div>
              <span className="text-[11px] uppercase tracking-wider font-bold text-[var(--accent)] block mb-1.5 font-sans">
                New Workspace
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--text)] tracking-tight font-sans">
                Create workspace
              </h2>
            </div>

            {/* Notifications */}
            {errorMsg && (
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs font-semibold leading-relaxed">
                {errorMsg}
              </div>
            )}

            {successMsg && (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-semibold leading-relaxed flex items-center gap-2">
                <CheckCircle2 size={16} /> {successMsg}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-[var(--text)] block mb-2 font-sans">
                  Workspace Name
                </label>
                <div className="relative">
                  <Building2 size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)] pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    className="w-full bg-[var(--bg)] border border-[var(--line)] text-[var(--text)] text-sm rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15 transition-all placeholder-[var(--muted)]/60 font-medium font-sans"
                    placeholder="e.g. Apex Media or Zenith Brand Co"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[var(--text)] block mb-2 font-sans">
                  Work Email Address
                </label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)] pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-[var(--bg)] border border-[var(--line)] text-[var(--text)] text-sm rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15 transition-all placeholder-[var(--muted)]/60 font-medium font-sans"
                    placeholder="founder@company.com"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[var(--text)] block mb-2 font-sans">
                  Password
                </label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)] pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-[var(--bg)] border border-[var(--line)] text-[var(--text)] text-sm rounded-xl pl-10 pr-10 py-3 focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15 transition-all placeholder-[var(--muted)]/60 font-medium font-sans"
                    placeholder="At least 8 characters"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <p className="text-[11px] text-[var(--muted)] mt-1.5 font-medium font-sans">
                  Use at least 8 characters with a mix of letters and numbers.
                </p>
              </div>

              <Button
                type="submit"
                isLoading={registerMutation.isPending}
                className="w-full py-3.5 text-sm font-bold rounded-xl shadow-lg shadow-indigo-500/20 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition-all flex items-center justify-center gap-2 mt-4 font-sans"
              >
                Deploy Workspace <ArrowRight size={16} />
              </Button>
            </form>

            {Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) && (
              <>
                {/* Divider */}
                <div className="flex items-center gap-4 pt-2">
                  <div className="h-[1px] flex-1 bg-[var(--line)]" />
                  <span className="text-xs uppercase font-bold text-[var(--muted)] tracking-wider font-sans">or</span>
                  <div className="h-[1px] flex-1 bg-[var(--line)]" />
                </div>

                {/* Google Sign-Up */}
                <GoogleSignInButton
                  onCredential={handleGoogleCredential}
                  disabled={registerMutation.isPending || googleAuthMutation.isPending}
                  label="Sign up with Google"
                />
              </>
            )}

            {/* Toggle to Login */}
            <div className="text-center pt-1">
              <p className="text-xs text-[var(--muted)] font-sans">
                Already have an account?{' '}
                <Link
                  href="/login"
                  className="text-[var(--accent)] hover:underline font-bold transition-colors inline-flex items-center gap-1 font-sans"
                >
                  Sign in to workspace <ArrowRight size={13} />
                </Link>
              </p>
            </div>

          </div>
        </div>

      </main>
    </div>
  );
}
