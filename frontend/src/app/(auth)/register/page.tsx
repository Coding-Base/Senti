'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';

export default function RegisterPage() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'ADMIN' | 'VIEWER'>('ADMIN');
  const [workspaceName, setWorkspaceName] = useState('');
  const [workspaceType, setWorkspaceType] = useState<'AGENCY' | 'BRAND'>('BRAND');
  
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      await api.post('/auth/register/', {
        email,
        password,
        role,
        workspace_name: workspaceName,
        workspace_type: workspaceType,
      });

      setSuccessMsg('Account created successfully! Redirecting to login...');
      setTimeout(() => {
        router.push('/login');
      }, 2000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed. Please check inputs.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 bg-brand-bg min-h-screen relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-brand-primary/10 rounded-full blur-3xl -z-10" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl -z-10" />

      <div className="w-full max-w-md bg-brand-card/90 border border-brand-border/80 backdrop-blur-md rounded-2xl p-8 shadow-2xl space-y-6">
        {/* Title */}
        <div className="text-center">
          <h1 className="text-3xl font-black tracking-wider text-brand-primary font-display">
            SENTIMENTRI
          </h1>
          <p className="text-xxs text-brand-muted mt-1.5 uppercase tracking-widest font-bold">
            Measure what truly matters
          </p>
        </div>

        <div className="space-y-1">
          <h2 className="text-lg font-bold text-brand-text text-center">
            Create Administrator Account
          </h2>
          <p className="text-xxs text-brand-muted text-center font-medium">
            Deploy your workspace and register initial users
          </p>
        </div>

        {errorMsg && (
          <div className="bg-sentiment-neg/10 border border-sentiment-neg/20 text-sentiment-neg text-xs font-semibold px-4 py-3 rounded-xl transition-all">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="bg-sentiment-pos/10 border border-sentiment-pos/20 text-sentiment-pos text-xs font-semibold px-4 py-3 rounded-xl transition-all">
            {successMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xxs font-bold text-brand-muted uppercase block mb-1.5 tracking-wider">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-brand-bg/85 border border-brand-border text-brand-text text-sm rounded-xl px-4 py-3 focus:outline-none focus:border-brand-primary focus:ring-1 focus:ring-brand-primary/20 transition-all placeholder-brand-muted/40 font-medium"
              placeholder="user@sentimentri.com"
            />
          </div>

          <div>
            <label className="text-xxs font-bold text-brand-muted uppercase block mb-1.5 tracking-wider">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-brand-bg/85 border border-brand-border text-brand-text text-sm rounded-xl px-4 py-3 focus:outline-none focus:border-brand-primary focus:ring-1 focus:ring-brand-primary/20 transition-all placeholder-brand-muted/40 font-medium"
              placeholder="••••••••"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xxs font-bold text-brand-muted uppercase block mb-1.5 tracking-wider">
                Workspace Type
              </label>
              <select
                value={workspaceType}
                onChange={(e) => setWorkspaceType(e.target.value as any)}
                className="w-full bg-brand-bg/85 border border-brand-border text-brand-text text-xs rounded-xl px-3 py-3 focus:outline-none focus:border-brand-primary focus:ring-1 focus:ring-brand-primary/20 transition-all cursor-pointer font-bold"
              >
                <option value="BRAND">Brand</option>
                <option value="AGENCY">Agency</option>
              </select>
            </div>
            <div>
              <label className="text-xxs font-bold text-brand-muted uppercase block mb-1.5 tracking-wider">
                User Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as any)}
                className="w-full bg-brand-bg/85 border border-brand-border text-brand-text text-xs rounded-xl px-3 py-3 focus:outline-none focus:border-brand-primary focus:ring-1 focus:ring-brand-primary/20 transition-all cursor-pointer font-bold"
              >
                <option value="ADMIN">Admin</option>
                <option value="VIEWER">Viewer</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xxs font-bold text-brand-muted uppercase block mb-1.5 tracking-wider">
              Workspace Name
            </label>
            <input
              type="text"
              required
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              className="w-full bg-brand-bg/85 border border-brand-border text-brand-text text-sm rounded-xl px-4 py-3 focus:outline-none focus:border-brand-primary focus:ring-1 focus:ring-brand-primary/20 transition-all placeholder-brand-muted/40 font-medium"
              placeholder="e.g. Nike Marketing or Gloveries Agency"
            />
          </div>

          <Button
            type="submit"
            isLoading={isLoading}
            className="w-full py-3 text-xs font-bold rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-brand-bg transition-all hover:shadow-[0_0_15px_rgba(139,92,246,0.2)] mt-3"
          >
            Create Account
          </Button>
        </form>

        <div className="text-center text-xs text-brand-muted pt-2 font-medium">
          Already have an account?{' '}
          <Link href="/login" className="text-brand-primary hover:text-brand-primary-hover hover:underline font-bold ml-1">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
