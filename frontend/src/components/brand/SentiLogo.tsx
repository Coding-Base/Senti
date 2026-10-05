'use client';

import React from 'react';
import Link from 'next/link';

interface SentiLogoProps {
  variant?: 'mark' | 'full' | 'with-subtitle';
  size?: number; // Height in px (default 32)
  href?: string;
  className?: string;
}

export const SentiMark: React.FC<{ size?: number; className?: string }> = ({ size = 32, className = '' }) => {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      viewBox="0 0 48 48" 
      width={size} 
      height={size} 
      className={`shrink-0 ${className}`}
      role="img" 
      aria-label="Senti"
    >
      <defs>
        <linearGradient id="sentiMarkGrad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FBBF24" />
          <stop offset="0.55" stopColor="#F97316" />
          <stop offset="1" stopColor="#EA580C" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill="url(#sentiMarkGrad)" />
      <path 
        d="M31 15.5 C28 8.5 14 8.5 14 18.5 C14 27.5 33 24 33 33 C33 41.5 18 41 14.5 34.5" 
        fill="none" 
        stroke="#070B12" 
        strokeWidth="5" 
        strokeLinecap="round" 
        strokeLinejoin="round" 
      />
      <circle cx="38.5" cy="10.5" r="2.4" fill="#070B12" />
    </svg>
  );
};

export const SentiLogo: React.FC<SentiLogoProps> = ({
  variant = 'full',
  size = 32,
  href,
  className = '',
}) => {
  const content = (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Icon Mark */}
      <SentiMark size={size} />

      {/* Typography */}
      {variant === 'full' && (
        <div className="flex items-center text-[var(--text)]">
          <svg 
            xmlns="http://www.w3.org/2000/svg" 
            viewBox="0 0 130 32" 
            height={size * 0.65} 
            className="text-[var(--text)] fill-none"
            role="img"
            aria-label="Senti"
          >
            <path transform="translate(3 0)" d="M17 6 C15 0 1 0 1 8 C1 16 17 15 17 24 C17 32 3 32 0 26" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <path transform="translate(29 0)" d="M18 2 H3 V30 H18 M3 16 H15" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <path transform="translate(53 0)" d="M3 30 V2 L19 30 V2" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <path transform="translate(83 0)" d="M1 2 H21 M11 2 V30" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <path transform="translate(113 0)" d="M2 2 V30" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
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
