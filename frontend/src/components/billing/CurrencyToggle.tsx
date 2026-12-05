'use client';

import React from 'react';
import type { DisplayCurrency } from '@/lib/billing';

interface CurrencyToggleProps {
  value: DisplayCurrency;
  onChange: (currency: DisplayCurrency) => void;
}

export const CurrencyToggle: React.FC<CurrencyToggleProps> = ({ value, onChange }) => {
  return (
    <div
      role="group"
      aria-label="Display currency"
      className="inline-flex items-center rounded-xl border border-[var(--line)] bg-[var(--surface)] p-1 text-xs font-semibold"
    >
      {(['USD', 'NGN'] as const).map((cur) => {
        const active = value === cur;
        return (
          <button
            key={cur}
            type="button"
            onClick={() => onChange(cur)}
            className={`rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
              active
                ? 'bg-[var(--accent)] text-white shadow-sm'
                : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            {cur === 'USD' ? 'USD ($)' : 'NGN (₦)'}
          </button>
        );
      })}
    </div>
  );
};
