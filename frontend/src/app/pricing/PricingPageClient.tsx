'use client';

import React from 'react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { LandingFooter, PricingSection } from '@/components/landing';

export default function PublicPricingPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col font-sans">
      <PublicHeader />
      <main className="flex-1 pt-20">
        <PricingSection headingAs="h1" />
      </main>
      <LandingFooter />
    </div>
  );
}
