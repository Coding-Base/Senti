'use client';

/**
 * GoogleSignInButton
 * ==================
 * Renders a "Continue with Google" button that:
 *   1. Loads the Google Identity Services (GSI) script on mount.
 *   2. Calls window.google.accounts.id.initialize() with the client_id from
 *      the NEXT_PUBLIC_GOOGLE_CLIENT_ID environment variable.
 *   3. Renders a styled custom button that calls prompt() on click.
 *   4. Handles the credential response and delegates to the onCredential callback.
 *
 * Usage:
 *   <GoogleSignInButton onCredential={(idToken) => handleGoogleAuth(idToken)} />
 */

import React, { useEffect, useCallback, useRef } from 'react';
import { Loader2 } from 'lucide-react';

interface GoogleSignInButtonProps {
  onCredential: (credential: string) => void | Promise<void>;
  disabled?: boolean;
  label?: string;
  className?: string;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: Record<string, unknown>) => void;
          prompt: (notification?: unknown) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
          cancel: () => void;
        };
      };
    };
  }
}

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

export function GoogleSignInButton({
  onCredential,
  disabled = false,
  label = 'Continue with Google',
  className = '',
}: GoogleSignInButtonProps) {
  const [loading, setLoading] = React.useState(false);
  const [scriptReady, setScriptReady] = React.useState(false);
  const initialized = useRef(false);
  const onCredentialRef = useRef(onCredential);

  useEffect(() => {
    onCredentialRef.current = onCredential;
  }, [onCredential]);

  // ── Load GSI script ──────────────────────────────────────────────────────
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleLoad = () => setScriptReady(true);
    const existing = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
    if (existing) {
      if (window.google?.accounts) {
        setScriptReady(true);
      } else {
        existing.addEventListener('load', handleLoad);
        return () => existing.removeEventListener('load', handleLoad);
      }
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.addEventListener('load', handleLoad);
    document.head.appendChild(script);
    return () => script.removeEventListener('load', handleLoad);
  }, []);

  // ── Initialize GSI ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!scriptReady || initialized.current || !GOOGLE_CLIENT_ID) return;
    if (!window.google?.accounts?.id) return;

    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: async (response: { credential?: string }) => {
        const credential = response?.credential;
        if (!credential) return;
        setLoading(true);
        try {
          await onCredentialRef.current(credential);
        } finally {
          setLoading(false);
        }
      },
      // We use our own button UI; disable the One Tap prompt by default
      // so it doesn't pop up unexpectedly. Set auto_select: false for safety.
      auto_select: false,
      cancel_on_tap_outside: true,
    });

    initialized.current = true;
  }, [scriptReady]);

  const handleClick = useCallback(() => {
    if (!window.google?.accounts?.id || disabled || loading) return;
    window.google.accounts.id.prompt();
  }, [disabled, loading]);

  if (!GOOGLE_CLIENT_ID) {
    // Don't render the button at all if the client ID isn't configured yet
    return null;
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || loading || !scriptReady}
      className={`
        relative flex items-center justify-center gap-3 w-full
        px-4 py-2.5 rounded-xl font-medium text-sm
        bg-white text-gray-800 border border-gray-200
        hover:bg-gray-50 hover:border-gray-300
        active:bg-gray-100
        transition-all duration-150
        disabled:opacity-50 disabled:cursor-not-allowed
        shadow-sm hover:shadow
        ${className}
      `}
    >
      {loading ? (
        <Loader2 size={18} className="animate-spin text-gray-500" />
      ) : (
        <GoogleLogo />
      )}
      <span>{loading ? 'Signing in...' : label}</span>
    </button>
  );
}

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
      <path fill="none" d="M0 0h48v48H0z" />
    </svg>
  );
}
