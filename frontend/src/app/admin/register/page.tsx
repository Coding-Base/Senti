'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Flame, Shield, KeyRound, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { useAdminAuthStore } from '@/stores/adminAuthStore';

export default function AdminRegisterPage() {
  const router = useRouter();
  const { login } = useAdminAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [accessKey, setAccessKey] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters in length.');
      return;
    }

    if (!accessKey.trim()) {
      setErrorMsg('A valid administrative access key is required.');
      return;
    }

    setIsLoading(true);

    try {
      const res = await adminApi.post<{ access: string; user: any; message: string }>('/auth/register/', {
        email: email.trim(),
        password,
        access_key: accessKey.trim(),
      });

      // Log in immediately with generated JWT
      await login(res.access);
      router.push('/admin');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to complete administrator registration.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07080C] flex flex-col justify-center items-center p-6 relative overflow-hidden font-sans">
      {/* Background ambient glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-amber-500/10 rounded-full blur-[140px] pointer-events-none" />

      {/* Main Container Card */}
      <div className="w-full max-w-[440px] bg-[#0E1017]/90 backdrop-blur-2xl border border-white/[0.08] rounded-3xl p-8 shadow-2xl relative z-10 space-y-6">
        {/* Header */}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/30">
            <Flame className="text-white fill-white/20" size={24} />
          </div>
          <div className="space-y-1 pt-2">
            <h1 className="text-2xl font-black text-white tracking-tight">Provision Admin Account</h1>
            <p className="text-xs text-slate-400 font-medium leading-relaxed">
              Sentimentri Internal Operations Portal. Authorization key required for credential issuance.
            </p>
          </div>
        </div>

        {/* Error notification banner */}
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs font-semibold leading-relaxed">
            {errorMsg}
          </div>
        )}

        {/* Registration Form */}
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
            <label className="text-[11px] font-black uppercase tracking-wider text-slate-300 block mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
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

          <div>
            <label className="text-[11px] font-black uppercase tracking-wider text-slate-300 block mb-1.5">
              Confirm Password
            </label>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-type password"
              className="w-full bg-[#141722] border border-white/[0.08] text-white text-xs rounded-xl px-4 py-3 focus:outline-none focus:border-amber-500 transition-colors placeholder-slate-500 font-mono"
            />
          </div>

          {/* Role Key Field */}
          <div className="pt-2 border-t border-white/[0.06]">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <KeyRound size={13} /> Role Authorization Access Key
              </label>
            </div>
            <input
              type="password"
              required
              value={accessKey}
              onChange={(e) => setAccessKey(e.target.value)}
              placeholder="Enter your assigned role access key"
              className="w-full bg-[#141722] border border-amber-500/30 text-amber-300 text-xs rounded-xl px-4 py-3 focus:outline-none focus:border-amber-400 transition-colors placeholder-slate-600 font-mono"
            />
            <p className="text-[10px] text-slate-500 mt-1.5 leading-relaxed font-semibold">
              The entered key automatically dictates and bounds your administrative access tier (Super Admin, Developer, or Support).
            </p>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4 text-slate-950" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Authorizing...
              </span>
            ) : (
              <span className="flex items-center gap-1.5">
                Register Admin Account <ArrowRight size={14} />
              </span>
            )}
          </button>
        </form>

        <div className="text-center pt-2 border-t border-white/[0.04]">
          <span className="text-xs text-slate-500">
            Already have an administrative account?{' '}
            <Link href="/admin/login" className="text-amber-400 font-bold hover:underline">
              Sign in
            </Link>
          </span>
        </div>
      </div>
    </div>
  );
}
