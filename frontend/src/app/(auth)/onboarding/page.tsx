'use client';

/**
 * /onboarding — Google Sign-Up Workspace Name Step
 * =================================================
 * Reached immediately after a successful Google sign-in for a brand-new user.
 * The backend 202 response includes a signed short-lived `google_token` that
 * encodes the verified email and display name. This page asks for a workspace
 * name, then POSTs to /api/v1/auth/google/ to complete account creation.
 *
 * NOTE: useSearchParams() requires this component to be wrapped in <Suspense>.
 */

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Building2, ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { useGoogleCompleteOnboarding } from '@/hooks/mutations/useAuthMutations';
import { Button } from '@/components/ui/Button';
import { SentiMark } from '@/components/brand/SentiLogo';

const ONBOARDING_STORAGE_KEY = 'senti_google_onboarding';

function OnboardingContent() {
  const router = useRouter();

  const [googleToken, setGoogleToken] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [hydrated, setHydrated] = useState(false);

  const [workspaceName, setWorkspaceName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const completeOnboarding = useGoogleCompleteOnboarding();

  // Read pending Google onboarding payload from sessionStorage (avoids leaking token/PII in URL)
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(ONBOARDING_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.google_token) {
          setGoogleToken(String(parsed.google_token));
          setDisplayName(String(parsed.display_name || ''));
          setEmail(String(parsed.email || ''));
          setHydrated(true);
          return;
        }
      }
    } catch {
      // Ignore storage errors and redirect below
    }
    router.replace('/register');
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmed = workspaceName.trim();
    if (!trimmed) {
      setErrorMsg('Please enter a workspace name.');
      return;
    }

    try {
      await completeOnboarding.mutateAsync({
        pending_token: googleToken,
        workspace_name: trimmed,
      });
      try {
        sessionStorage.removeItem(ONBOARDING_STORAGE_KEY);
      } catch {
        // ignore
      }
      router.replace('/dashboard');
    } catch (err: any) {
      setErrorMsg(err.message || 'Something went wrong. Please try again.');
    }
  };

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center text-[var(--muted)] text-sm">
        <Loader2 className="animate-spin mr-2 text-[var(--accent)]" size={20} />
        <span>Loading…</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col items-center justify-center px-4">
      {/* Ambient glows */}
      <div className="fixed -top-32 -left-32 w-96 h-96 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="fixed bottom-0 right-0 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 w-full max-w-md">
        {/* Brand mark */}
        <div className="flex items-center gap-3 mb-10">
          <SentiMark size={36} className="shadow-lg shadow-indigo-500/25" />
          <div className="flex flex-col leading-none">
            <span className="text-lg font-bold tracking-tight text-[var(--text)]">Senti</span>
            <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-[var(--muted)] mt-0.5">
              Influencer Intelligence
            </span>
          </div>
        </div>

        {/* Card */}
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-2xl p-8 shadow-2xl backdrop-blur-sm">
          {/* Header */}
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-indigo-400">
              <Building2 size={20} />
            </div>
            <h1 className="text-xl font-bold text-[var(--text)]">Set up your workspace</h1>
          </div>

          {displayName || email ? (
            <p className="text-sm text-[var(--muted)] mb-6 ml-[52px]">
              Welcome{displayName ? `, ${displayName}` : ''}! Just give your workspace a name
              and you&apos;re in.
            </p>
          ) : (
            <p className="text-sm text-[var(--muted)] mb-6 ml-[52px]">
              Give your workspace a name to get started.
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="workspace_name"
                className="block text-xs font-semibold text-[var(--muted)] uppercase tracking-wider mb-1.5"
              >
                Workspace name
              </label>
              <input
                id="workspace_name"
                type="text"
                autoFocus
                autoComplete="organization"
                placeholder="e.g. Acme Digital"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                maxLength={255}
                className="
                  w-full px-4 py-2.5 rounded-xl text-sm
                  bg-[var(--surface-hover)] border border-[var(--line)]
                  text-[var(--text)] placeholder-[var(--muted)]
                  focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]/50
                  transition-colors
                "
              />
            </div>

            {errorMsg && (
              <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                {errorMsg}
              </p>
            )}

            <Button
              type="submit"
              disabled={completeOnboarding.isPending || !workspaceName.trim()}
              className="w-full flex items-center justify-center gap-2"
            >
              {completeOnboarding.isPending ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Creating workspace…
                </>
              ) : (
                <>
                  <Sparkles size={16} />
                  Create workspace &amp; enter dashboard
                  <ArrowRight size={16} className="ml-auto" />
                </>
              )}
            </Button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-[var(--muted)]">
          By continuing you agree to Senti&apos;s{' '}
          <Link href="/terms" className="text-[var(--accent)] hover:underline">
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="text-[var(--accent)] hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--bg,#0c0e15)] flex items-center justify-center text-slate-400 text-sm">
          <Loader2 className="animate-spin mr-2 text-indigo-400" size={20} />
          <span>Loading…</span>
        </div>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}

