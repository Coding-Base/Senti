'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Flame, Eye, EyeOff } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';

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
      router.push('/');
    } catch (err: any) {
      setErrorMsg(err.message || 'Invalid credentials. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#07070F] relative overflow-hidden font-sans">
      
      {/* Background ambient glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-brand-primary/20 rounded-full blur-[120px] -z-10 pointer-events-none" />

      {/* Main Card */}
      <div className="w-full max-w-[400px] bg-[#110E1B]/80 backdrop-blur-xl border border-white/5 rounded-2xl p-8 shadow-2xl relative z-10">
        
        {/* Header */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-12 h-12 rounded-full bg-brand-primary/10 flex items-center justify-center mb-4">
            <Flame className="text-brand-primary fill-brand-primary/20" size={24} />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Welcome back</h1>
          <p className="text-brand-muted text-sm">Sign in to your workspace</p>
        </div>

        {errorMsg && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-medium px-4 py-3 rounded-lg mb-6">
            {errorMsg}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Email */}
          <div>
            <label className="text-sm font-medium text-[#E2E8F0] block mb-2">
              Email address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[#1A1625] border border-white/10 text-white text-sm rounded-lg px-4 py-3 focus:outline-none focus:border-brand-primary focus:ring-1 focus:ring-brand-primary transition-all placeholder-brand-muted/50"
              placeholder="admin@sentimentri.com"
            />
          </div>

          {/* Password */}
          <div>
            <label className="text-sm font-medium text-[#E2E8F0] block mb-2">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#1A1625] border border-white/10 text-white text-sm rounded-lg px-4 py-3 pr-10 focus:outline-none focus:border-brand-primary focus:ring-1 focus:ring-brand-primary transition-all placeholder-brand-muted/50"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-muted hover:text-white transition-colors"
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
                className="w-4 h-4 rounded border-white/20 bg-[#1A1625] text-brand-primary focus:ring-brand-primary focus:ring-offset-0 cursor-pointer accent-brand-primary"
              />
              <span className="text-sm text-brand-muted group-hover:text-[#E2E8F0] transition-colors">Remember me</span>
            </label>
            <Link href="#" className="text-sm text-brand-muted hover:text-white transition-colors">
              Forgot password?
            </Link>
          </div>

          {/* Submit */}
          <Button
            type="submit"
            isLoading={isLoading}
            className="w-full py-3.5 mt-2 text-sm font-semibold rounded-lg bg-brand-primary hover:bg-[#7c3aed] text-white transition-colors border-0"
          >
            Sign in
          </Button>
        </form>

        {/* Divider */}
        <div className="flex items-center gap-4 my-6">
          <div className="h-[1px] flex-1 bg-white/5" />
          <span className="text-xs text-brand-muted">or</span>
          <div className="h-[1px] flex-1 bg-white/5" />
        </div>

        {/* Footer Link */}
        <div className="text-center text-sm text-brand-muted">
          Don't have an account?{' '}
          <Link href="/register" className="text-brand-primary hover:text-white transition-colors">
            Create one
          </Link>
        </div>
      </div>

      {/* Copyright */}
      <div className="absolute bottom-8 text-sm text-brand-muted/60">
        © 2024 Sentimentri
      </div>
    </div>
  );
}
