'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Flame, Eye, EyeOff } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';

import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { SentiMark } from '@/components/brand/SentiLogo';

export default function LoginPage() {
  const router = useRouter();
  const loginStore = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg('');

    try {
      const res = await api.post<{ access: string }>('/auth/token/', {
        email,
        password,
      });
      // The rememberMe flag can be used to set token expiration logic in the store if needed
      await loginStore.login(res.access);
      router.push('/dashboard');
    } catch (err: any) {
      setErrorMsg(err.message || 'Invalid credentials. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[var(--bg)] text-[var(--text)] relative overflow-hidden font-body px-4">
      {/* Top right theme toggle */}
      <div className="absolute top-6 right-6 z-20">
        <ThemeToggle />
      </div>

      {/* Background ambient glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-amber-500/10 rounded-full blur-[140px] -z-10 pointer-events-none" />

      {/* Main Card */}
      <div className="w-full max-w-[420px] bg-[var(--surface)] border border-[var(--line)] rounded-2xl p-8 shadow-2xl relative z-10 transition-colors">
        
        {/* Header */}
        <div className="flex flex-col items-center mb-8">
          <SentiMark size={48} className="mb-4 shadow-lg shadow-amber-500/20" />
          <h1 className="text-2xl font-bold text-[var(--text)] font-display tracking-tight mb-1.5">Welcome back</h1>
          <p className="text-[var(--muted)] text-sm font-body">Sign in to your Senti workspace</p>
        </div>

        {errorMsg && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-500 text-xs font-medium px-4 py-3 rounded-lg mb-6">
            {errorMsg}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Email */}
          <div>
            <label className="text-sm font-medium text-[var(--text)] block mb-2">
              Email address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[var(--bg)] border border-[var(--line)] text-[var(--text)] text-sm rounded-lg px-4 py-3 focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] transition-all placeholder-[var(--muted)]"
              placeholder="admin@sentimentri.com"
            />
          </div>

          {/* Password */}
          <div>
            <label className="text-sm font-medium text-[var(--text)] block mb-2">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[var(--bg)] border border-[var(--line)] text-[var(--text)] text-sm rounded-lg px-4 py-3 pr-10 focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] transition-all placeholder-[var(--muted)]"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--text)] transition-colors"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {/* Remember & Forgot */}
          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 cursor-pointer group">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-[var(--line)] bg-[var(--bg)] text-[var(--accent)] focus:ring-[var(--accent)] cursor-pointer accent-[var(--accent)]"
              />
              <span className="text-sm text-[var(--muted)] group-hover:text-[var(--text)] transition-colors">Remember me</span>
            </label>
            <Link href="#" className="text-sm text-[var(--muted)] hover:text-[var(--text)] transition-colors">
              Forgot password?
            </Link>
          </div>

          {/* Submit */}
          <Button
            type="submit"
            isLoading={isLoading}
            className="w-full py-3.5 mt-2 text-sm font-bold rounded-xl shadow-lg shadow-amber-500/20"
          >
            Sign in
          </Button>
        </form>

        {/* Divider */}
        <div className="flex items-center gap-4 my-6">
          <div className="h-[1px] flex-1 bg-[var(--line)]" />
          <span className="text-xs text-[var(--muted)]">or</span>
          <div className="h-[1px] flex-1 bg-[var(--line)]" />
        </div>

        {/* Footer Link */}
        <div className="text-center text-sm text-[var(--muted)]">
          Don't have an account?{' '}
          <Link href="/register" className="text-[var(--accent)] hover:underline font-semibold transition-colors">
            Create agency workspace
          </Link>
        </div>
      </div>

      {/* Copyright */}
      <div className="mt-8 text-xs text-[var(--muted)]">
        © {new Date().getFullYear()} Senti Inc.
      </div>
    </div>
  );
}
