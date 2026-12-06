'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Mail, Lock, Eye, EyeOff, ArrowRight, ShieldAlert, Activity, Database } from 'lucide-react';
import { useAdminLogin } from '@/hooks/mutations/useAdminMutations';
import { SentiMark } from '@/components/brand/SentiLogo';
import { PublicHeader } from '@/components/layout/PublicHeader';

export default function AdminLoginPage() {
  const router = useRouter();
  const adminLoginMutation = useAdminLogin();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [expiredNotice, setExpiredNotice] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('expired') === '1') {
        setExpiredNotice(true);
      }
    }
  }, []);

  const isLoading = adminLoginMutation.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setExpiredNotice(false);

    try {
      await adminLoginMutation.mutateAsync({
        email: email.trim(),
        password,
      });

      router.push('/admin');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      setErrorMsg(message || 'Invalid administrator credentials. Access logged.');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col font-sans transition-colors">
      {/* Header from home page */}
      <PublicHeader />

      {/* Full-bleed two-column layout taking full width and height of screen */}
      <main className="flex-1 pt-16 sm:pt-20 grid grid-cols-1 lg:grid-cols-12 w-full">
        
        {/* Left Column - 50% width on desktop */}
        <div className="lg:col-span-6 flex flex-col justify-between p-8 sm:p-12 lg:p-16 xl:p-20 bg-gradient-to-br from-[#08090d] via-[#101218] to-[#19150d] text-white relative overflow-hidden border-b lg:border-b-0 lg:border-r border-amber-500/20">
          {/* Ambient lighting glows */}
          <div className="absolute -top-32 -left-32 w-96 h-96 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 right-0 w-80 h-80 bg-amber-600/10 rounded-full blur-3xl pointer-events-none" />

          {/* Top Brand with Standard S Logo */}
          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <SentiMark size={40} className="shadow-lg shadow-amber-500/25" />
              <div className="flex flex-col leading-none">
                <span className="text-xl font-bold tracking-tight text-white font-sans">
                  Senti
                </span>
                <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-amber-400/90 mt-1 font-sans">
                  Admin Portal
                </span>
              </div>
            </div>

            {/* Headline and Simplified Narrative */}
            <div className="mt-10 sm:mt-12 space-y-4">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white font-sans leading-[1.15]">
                Platform Operations & Governance.
              </h1>
              <p className="text-sm sm:text-base text-slate-300/85 leading-relaxed font-sans max-w-xl">
                Centralized command center for monitoring platform performance, managing creator datasets, and overseeing administrative access.
              </p>
            </div>

            {/* 3 Operator Feature Bullets */}
            <div className="mt-10 sm:mt-12 space-y-4 max-w-xl">
              <div className="flex items-start gap-4 p-4 rounded-2xl bg-white/[0.04] border border-white/[0.07] backdrop-blur-sm">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center shrink-0 mt-0.5 text-amber-300">
                  <ShieldAlert size={20} />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-wide font-sans">Role-Based Access Control</h2>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed font-sans">
                    Granular segregation across Super Admin, Developer, and Support clearance levels.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 p-4 rounded-2xl bg-white/[0.04] border border-white/[0.07] backdrop-blur-sm">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center shrink-0 mt-0.5 text-amber-300">
                  <Activity size={20} />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-wide font-sans">System Health & Telemetry</h2>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed font-sans">
                    Real-time monitoring of server health, automated background jobs, and API quotas.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 p-4 rounded-2xl bg-white/[0.04] border border-white/[0.07] backdrop-blur-sm">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center shrink-0 mt-0.5 text-amber-300">
                  <Database size={20} />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-wide font-sans">Global Creator Catalog</h2>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed font-sans">
                    Unified database for influencer profiles, cross-platform metrics, and audit datasets.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Security Clearance */}
          <div className="relative z-10 pt-8 mt-10 border-t border-white/[0.08] flex items-center justify-between text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span className="font-semibold text-slate-300">Operations Gateway Active</span>
            </div>
            <span className="text-slate-400 font-mono text-[11px]">Zero-Trust Security</span>
          </div>
        </div>

        {/* Right Column - 50% width on desktop */}
        <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12 lg:p-16 xl:p-20 bg-[var(--surface)] text-[var(--text)]">
          <div className="w-full max-w-md space-y-6">
            
            {/* Header */}
            <div>
              <span className="text-[11px] uppercase tracking-wider font-bold text-amber-600 dark:text-amber-400 block mb-1.5 font-sans">
                Administrative Authentication
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--text)] tracking-tight font-sans">
                Operations Sign In
              </h2>
            </div>

            {/* Session expired notice */}
            {expiredNotice && !errorMsg && (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-semibold leading-relaxed">
                Your admin session has expired. Please sign in again to continue.
              </div>
            )}

            {/* Error banner */}
            {errorMsg && (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-semibold leading-relaxed">
                {errorMsg}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-[var(--text)] block mb-2 font-sans">
                  Corporate Email Address
                </label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)] pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-[var(--bg)] border border-[var(--line)] text-[var(--text)] text-sm rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/15 transition-all placeholder-[var(--muted)]/60 font-medium font-sans"
                    placeholder="admin@senti.com"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-[var(--text)] block font-sans">
                    Security Password
                  </label>
                </div>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)] pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-[var(--bg)] border border-[var(--line)] text-[var(--text)] text-sm rounded-xl pl-10 pr-10 py-3 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/15 transition-all placeholder-[var(--muted)]/60 font-medium font-sans font-mono"
                    placeholder="••••••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 text-xs font-black uppercase tracking-wider rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2 mt-4 cursor-pointer disabled:opacity-50 font-sans"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4 text-slate-950" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Verifying Clearance...
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    Sign In to Operations <ArrowRight size={15} />
                  </span>
                )}
              </button>
            </form>

            {/* Divider */}
            <div className="flex items-center gap-4 pt-2">
              <div className="h-[1px] flex-1 bg-[var(--line)]" />
              <span className="text-xs uppercase font-bold text-[var(--muted)] tracking-wider font-sans">or</span>
              <div className="h-[1px] flex-1 bg-[var(--line)]" />
            </div>

            {/* Toggle to Register */}
            <div className="text-center pt-1">
              <p className="text-xs text-[var(--muted)] font-sans">
                Have an authorization access key?{' '}
                <Link
                  href="/admin/register"
                  className="text-amber-600 dark:text-amber-400 hover:underline font-bold transition-colors inline-flex items-center gap-1 font-sans"
                >
                  Provision Admin Account <ArrowRight size={13} />
                </Link>
              </p>
            </div>

          </div>
        </div>

      </main>
    </div>
  );
}
