'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { BASE_URL } from '@/lib/api';
import { cx } from '@/components/ui/kit';

export interface CreatorAvatarProps {
  name?: string | null;
  avatarUrl?: string | null;
  globalId?: number | null;
  influencerId?: number | null;
  version?: string | null;
  shape?: 'circle' | 'squircle';
  className?: string;
  alt?: string;
}

function getInitials(name?: string | null): string {
  const clean = (name || 'Creator').trim();
  if (!clean) return 'CR';
  const parts = clean.split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase() || 'CR';
}

function appendVersionParam(url: string, version?: string | null): string {
  if (!version) return url;
  try {
    const parsed = new URL(url);
    if (!parsed.searchParams.has('v')) {
      parsed.searchParams.set('v', version);
    }
    return parsed.toString();
  } catch {
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}v=${encodeURIComponent(version)}`;
  }
}

function resolveApiOrigin(): string {
  try {
    return new URL(BASE_URL).origin;
  } catch {
    return '';
  }
}

export function CreatorAvatar({
  name,
  avatarUrl,
  globalId,
  influencerId,
  version,
  shape = 'circle',
  className,
  alt,
}: CreatorAvatarProps) {
  const proxyUrl = useMemo(() => {
    let base: string | null = null;
    if (globalId) {
      base = `${BASE_URL}/influencers/global/${globalId}/avatar/`;
    } else if (influencerId) {
      base = `${BASE_URL}/influencers/${influencerId}/avatar/`;
    }
    return base ? appendVersionParam(base, version) : null;
  }, [globalId, influencerId, version]);

  const initialSrc = useMemo(() => {
    const raw = (avatarUrl || '').trim();
    if (!raw || raw.includes('default_profile')) {
      return proxyUrl;
    }
    if (raw.startsWith('/')) {
      const origin = resolveApiOrigin();
      if (origin) {
        return appendVersionParam(`${origin}${raw}`, version);
      }
      return proxyUrl;
    }
    if (raw.includes('/api/v1')) {
      return proxyUrl || appendVersionParam(raw, version);
    }
    return raw;
  }, [avatarUrl, proxyUrl, version]);

  const [src, setSrc] = useState<string | null>(initialSrc);
  const [triedProxy, setTriedProxy] = useState(false);
  const [failed, setFailed] = useState(!initialSrc);

  useEffect(() => {
    setSrc(initialSrc);
    setTriedProxy(initialSrc === proxyUrl);
    setFailed(!initialSrc);
  }, [initialSrc, proxyUrl]);

  const shapeClass = shape === 'squircle' ? 'rounded-[28px]' : 'rounded-full';
  const initials = getInitials(name);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt || name || 'Creator'}
        className={cx(
          'flex shrink-0 select-none items-center justify-center border border-[var(--line)] bg-zinc-900 font-bold text-zinc-50 dark:bg-zinc-800',
          shapeClass,
          className,
        )}
      >
        <span className="text-[0.85em] leading-none tracking-tight">{initials}</span>
      </div>
    );
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      referrerPolicy="no-referrer"
      alt={alt || name || 'Creator'}
      onError={() => {
        if (!triedProxy && proxyUrl && src !== proxyUrl) {
          setTriedProxy(true);
          setSrc(proxyUrl);
        } else {
          setFailed(true);
        }
      }}
      className={cx(
        'shrink-0 border border-[var(--line)] bg-[var(--surface-hover)] object-cover',
        shapeClass,
        className,
      )}
    />
  );
}
