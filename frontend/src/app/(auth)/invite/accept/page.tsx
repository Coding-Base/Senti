'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { Button } from '@/components/ui/Button';
import {
  Users,
  CheckCircle2,
  AlertCircle,
  Building2,
  ShieldCheck,
  ArrowRight,
  Loader2,
  Lock,
  User,
} from 'lucide-react';

interface InviteDetails {
  valid: boolean;
  token: string;
  email: string;
  workspace_id: number;
  workspace_name: string;
  workspace_type: string;
  role: string;
  inviter_name: string;
  user_exists: boolean;
  is_current_user: boolean;
  already_member: boolean;
}

function cleanInvitationToken(raw: string): string {
  if (!raw) return '';
  try {
    return decodeURIComponent(raw)
      .replace(/^(=?3d)/i, '')
      .replace(/=+$/, '')
      .trim();
  } catch {
    return raw.replace(/^(=?3d)/i, '').replace(/=+$/, '').trim();
  }
}

function AcceptInviteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawToken = searchParams.get('token') || '';
  const token = cleanInvitationToken(rawToken);

  const { setToken, fetchUserAndWorkspaces } = useAuthStore();

  const [inviteInfo, setInviteInfo] = useState<InviteDetails | null>(null);
  const [isValidating, setIsValidating] = useState(true);
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // 1. Validate token on mount and retrieve invitation context
  useEffect(() => {
    if (!token) {
      setErrorMsg('No invitation token found in this link. Please check your invitation email.');
      setIsValidating(false);
      return;
    }

    const validateToken = async () => {
      try {
        setIsValidating(true);
        setErrorMsg('');
        const data = await api.get<InviteDetails>(
          `/auth/invitations/accept/?token=${encodeURIComponent(token)}`
        );
        setInviteInfo(data);
      } catch (err: any) {
        setErrorMsg(err.message || 'Invitation token is invalid or has expired.');
      } finally {
        setIsValidating(false);
      }
    };

    validateToken();
  }, [token]);

  // 2. Handle accepting invitation (both for existing account and new user)
  const handleAccept = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const effectiveToken = inviteInfo?.token || token;
    if (!effectiveToken) return;

    // For new accounts, password is required
    if (inviteInfo && !inviteInfo.user_exists && !password) {
      setErrorMsg('Please choose a password to create your account.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const resp = await api.post<{
        message: string;
        tokens: { access: string; refresh: string };
        active_workspace_id: number;
      }>('/auth/invitations/accept/', {
        token: effectiveToken,
        password: password || undefined,
        full_name: fullName || undefined,
      });

      setSuccessMsg(
        resp.message || `Successfully joined ${inviteInfo?.workspace_name || 'workspace'}!`
      );

      if (resp.tokens?.access) {
        setToken(resp.tokens.access);
        if (resp.active_workspace_id) {
          localStorage.setItem('active_workspace_id', String(resp.active_workspace_id));
        }
        await fetchUserAndWorkspaces();
      }

      setTimeout(() => {
        router.push('/');
      }, 1200);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to accept invitation. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 bg-brand-bg min-h-screen relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-brand-primary/10 rounded-full blur-3xl -z-10" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl -z-10" />

      <div className="w-full max-w-md bg-brand-card/95 border border-brand-border/80 backdrop-blur-md rounded-2xl p-8 shadow-2xl space-y-6">
        {/* Brand Header */}
        <div className="text-center">
          <div className="w-12 h-12 rounded-xl bg-brand-primary/10 border border-brand-primary/20 flex items-center justify-center mx-auto mb-3">
            <Building2 className="text-brand-primary" size={24} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white font-display">
            Workspace Invitation
          </h1>
          <p className="text-xs text-brand-muted mt-1">
            Collaborate on social analytics & campaign performance
          </p>
        </div>

        {/* State: Validating Link */}
        {isValidating && (
          <div className="py-8 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="animate-spin text-brand-primary" size={28} />
            <p className="text-xs text-brand-muted font-medium">Verifying invitation details...</p>
          </div>
        )}

        {/* State: Error */}
        {!isValidating && errorMsg && (
          <div className="space-y-4">
            <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3 text-red-400 text-xs">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <div className="space-y-1">
                <span className="font-semibold block">Invitation Error</span>
                <span className="text-red-300/90 leading-relaxed block">{errorMsg}</span>
              </div>
            </div>

            <div className="pt-2 text-center">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs text-brand-primary hover:underline font-semibold"
              >
                <span>Return to Log In</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        )}

        {/* State: Success Message */}
        {successMsg && (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center gap-3 text-emerald-400 text-xs">
            <CheckCircle2 size={18} className="shrink-0" />
            <span className="font-medium">{successMsg}</span>
          </div>
        )}

        {/* State: Invitation Validated */}
        {!isValidating && inviteInfo && !errorMsg && (
          <div className="space-y-5">
            {/* Workspace & Role Summary Pill */}
            <div className="bg-brand-bg/60 border border-brand-border/60 rounded-xl p-4 text-center space-y-2">
              <p className="text-xxs uppercase tracking-wider text-brand-muted font-bold">
                You are invited to join
              </p>
              <h2 className="text-xl font-bold text-white tracking-tight">
                {inviteInfo.workspace_name}
              </h2>
              <div className="inline-flex items-center gap-1.5 bg-brand-primary/10 border border-brand-primary/20 px-3 py-1 rounded-full text-xs font-semibold text-brand-primary">
                <ShieldCheck size={14} />
                <span>Assigned Role: {inviteInfo.role}</span>
              </div>
              <p className="text-xxs text-brand-muted pt-1">
                Invited by{' '}
                <span className="text-brand-text font-medium">{inviteInfo.inviter_name}</span>
              </p>
            </div>

            {/* Case A: Already a member of this workspace */}
            {inviteInfo.already_member ? (
              <div className="space-y-4 text-center">
                <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-400 text-xs font-medium">
                  You are already a member of {inviteInfo.workspace_name}.
                </div>
                <Button
                  onClick={() => router.push('/')}
                  className="w-full bg-brand-primary hover:bg-brand-primary/90 text-white font-semibold py-2.5 rounded-xl text-sm transition"
                >
                  Go to Dashboard
                </Button>
              </div>
            ) : inviteInfo.user_exists ? (
              /* Case B: Existing Sentrimetri User -> One-click direct join, no password needed */
              <div className="space-y-4">
                <div className="p-3 bg-brand-bg/90 border border-brand-border/80 rounded-xl text-xs space-y-1">
                  <div className="flex items-center gap-1.5 text-emerald-400 font-semibold text-xxs uppercase tracking-wider">
                    <CheckCircle2 size={13} />
                    <span>Existing Sentrimetri Account</span>
                  </div>
                  <p className="text-brand-text font-medium">{inviteInfo.email}</p>
                  <p className="text-xxs text-brand-muted">
                    Since you already have an account on Sentrimetri, clicking below will directly add
                    you to this workspace without needing to create a new password.
                  </p>
                </div>

                <Button
                  onClick={() => handleAccept()}
                  disabled={isSubmitting}
                  className="w-full bg-brand-primary hover:bg-brand-primary/90 text-white font-bold py-3 rounded-xl text-sm transition shadow-lg shadow-brand-primary/20 flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="animate-spin" size={16} />
                      <span>Joining Workspace...</span>
                    </>
                  ) : (
                    <>
                      <span>Accept & Join {inviteInfo.workspace_name}</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </Button>
              </div>
            ) : (
              /* Case C: Brand New User -> Set Password to complete registration */
              <form onSubmit={handleAccept} className="space-y-4">
                <div className="p-3 bg-brand-bg/90 border border-brand-border/80 rounded-xl text-xs">
                  <span className="text-xxs text-brand-muted uppercase font-bold tracking-wider block mb-0.5">
                    Account Email
                  </span>
                  <span className="text-brand-text font-semibold">{inviteInfo.email}</span>
                </div>

                <div>
                  <label className="text-xs text-brand-muted font-medium block mb-1.5">
                    Your Full Name (Optional)
                  </label>
                  <div className="relative">
                    <User
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted/60"
                    />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Jane Doe"
                      className="w-full bg-brand-bg border border-brand-border rounded-xl pl-9 pr-3 py-2.5 text-sm text-brand-text placeholder-brand-muted/40 focus:outline-none focus:border-brand-primary"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-brand-muted font-medium block mb-1.5">
                    Choose Password
                  </label>
                  <div className="relative">
                    <Lock
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted/60"
                    />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-brand-bg border border-brand-border rounded-xl pl-9 pr-3 py-2.5 text-sm text-brand-text placeholder-brand-muted/40 focus:outline-none focus:border-brand-primary"
                    />
                  </div>
                  <p className="text-xxs text-brand-muted mt-1">
                    Set a secure password for your new Sentrimetri account.
                  </p>
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting || !password}
                  className="w-full bg-brand-primary hover:bg-brand-primary/90 text-white font-bold py-3 rounded-xl text-sm transition shadow-lg shadow-brand-primary/20 flex items-center justify-center gap-2 mt-2"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="animate-spin" size={16} />
                      <span>Creating Account & Joining...</span>
                    </>
                  ) : (
                    <>
                      <span>Create Account & Join Workspace</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </Button>
              </form>
            )}

            <div className="text-center pt-2 border-t border-brand-border/40">
              <p className="text-xs text-brand-muted">
                Already have an active session?{' '}
                <Link href="/" className="text-brand-primary hover:underline font-semibold">
                  Go to Dashboard
                </Link>
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AcceptWorkspaceInvitePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-brand-bg flex items-center justify-center text-brand-muted text-sm">
          <Loader2 className="animate-spin mr-2 text-brand-primary" size={20} />
          <span>Loading invitation...</span>
        </div>
      }
    >
      <AcceptInviteContent />
    </Suspense>
  );
}
