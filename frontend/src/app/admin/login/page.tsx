'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Flame, ArrowRight, Eye, EyeOff, Lock } from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { useAdminAuthStore } from '@/stores/adminAuthStore';

export default function AdminLoginPage() {
  const router = useRouter();
  const { login } = useAdminAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLoading(true);

    try {
      const res = await adminApi.post<{ access: string; user: any }>('/auth/login/', {
        email: email.trim(),
        password,
      });

      await login(res.access);
      router.push('/admin');
    } catch (err: any) {
      setErrorMsg(err.message || 'Invalid administrator credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07080C] flex flex-col justify-center items-center p-6 relative overflow-hidden font-sans">
      {/* Ambient background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[650px] h-[650px] bg-amber-500/10 rounded-full blur-[140px] pointer-events-none" />

      {/* Main Login Card */}
      <div className="w-full max-w-[420px] bg-[#0E1017]/90 backdrop-blur-2xl border border-white/[0.08] rounded-3xl p-8 shadow-2xl relative z-10 space-y-6">
        {/* Header */}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/25">
            <Flame className="text-slate-900 fill-slate-900/20" size={24} />
          </div>
          <div className="space-y-1 pt-2">
            <h1 className="text-2xl font-black text-white tracking-tight">Admin Operations</h1>
            <p className="text-xs text-slate-400 font-medium">
              Authenticate with your corporate credentials to access the command center.
            </p>
          </div>
        </div>

        {/* Error notification */}
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs font-semibold leading-relaxed">
            {errorMsg}
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-[11px] font-black uppercase tracking-wider text-slate-300 block mb-1.5">
              Corporate Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@sentimentri.com"
              className="w-full bg-[#141722] border border-white/[0.08] text-white text-xs rounded-xl px-4 py-3 focus:outline-none focus:border-amber-500 transition-colors placeholder-slate-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-300 block">
                Password
              </label>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full bg-[#141722] border border-white/[0.08] text-white text-xs rounded-xl px-4 py-3 pr-10 focus:outline-none focus:border-amber-500 transition-colors placeholder-slate-500 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-amber-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Verifying Session...
              </span>
            ) : (
              <span className="flex items-center gap-1.5">
                Sign In to Operations <ArrowRight size={14} />
              </span>
            )}
          </button>
        </form>

        <div className="text-center pt-2 border-t border-white/[0.04] space-y-2">
          <div>
            <span className="text-xs text-slate-500">
              Have an authorization key?{' '}
              <Link href="/admin/register" className="text-amber-400 font-bold hover:underline">
                Register Admin Account
              </Link>
            </span>
          </div>
          <div>
            <Link href="/" className="text-[11px] text-slate-500 hover:text-slate-400">
              ← Return to Client Portal
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
