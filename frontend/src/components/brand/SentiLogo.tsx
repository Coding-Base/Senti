'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';

interface SentiLogoProps {
  variant?: 'mark' | 'full' | 'with-subtitle' | 'wordmark';
  size?: number; // Height in px (default 32)
  href?: string;
  className?: string;
}

export const SentiMark: React.FC<{
  size?: number;
  className?: string;
  alt?: string;
  decorative?: boolean;
}> = ({ size = 32, className = '', alt = 'Senti', decorative = false }) => {
  return (
    <Image
      src="/senti-mark.png"
      alt={decorative ? '' : alt}
      aria-hidden={decorative || undefined}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`shrink-0 object-contain select-none dark:drop-shadow-[0_0_1px_rgba(255,255,255,0.22)] ${className}`}
    />
  );
};

export const SentiLogo: React.FC<SentiLogoProps> = ({
  variant = 'full',
  size = 32,
  href,
  className = '',
}) => {
  const showText = variant !== 'mark';
  const content = (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Icon Mark */}
      <SentiMark size={size} decorative={showText} />

      {/* Typography */}
      {(variant === 'full' || variant === 'wordmark') && (
        <span
          className="font-bold tracking-tight text-[var(--text)] font-display"
          style={{ fontSize: Math.max(16, Math.round(size * 0.62)) }}
        >
          Senti
        </span>
      )}

      {variant === 'with-subtitle' && (
        <div className="flex flex-col leading-none">
          <span className="text-lg font-bold tracking-tight text-[var(--text)] font-display">
            Senti
          </span>
          <span className="text-[8.5px] uppercase font-bold tracking-[0.2em] text-[var(--muted)] mt-0.5">
            INFLUENCER INTELLIGENCE
          </span>
        </div>
      )}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="group transition-opacity hover:opacity-90">
        {content}
      </Link>
    );
  }

  return content;
};
