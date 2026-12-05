'use client';

import { useCallback, useEffect, useState } from 'react';
import type { DisplayCurrency } from '@/lib/billing';

const STORAGE_KEY = 'senti_display_currency';
const CURRENCY_EVENT = 'senti:currency-change';

/**
 * Detects initial display currency from saved preference or visitor region:
 * Nigeria (Africa/Lagos timezone or *-NG locale) defaults to NGN; all other regions default to USD.
 */
export function detectVisitorCurrency(): DisplayCurrency {
  if (typeof window === 'undefined') return 'USD';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'USD' || saved === 'NGN') return saved;
  } catch {}

  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz === 'Africa/Lagos') return 'NGN';
    const lang = (navigator.language || '').toUpperCase();
    if (lang.endsWith('-NG')) return 'NGN';
  } catch {}

  return 'USD';
}

export function usePreferredCurrency() {
  const [currency, setCurrencyState] = useState<DisplayCurrency>('USD');

  useEffect(() => {
    setCurrencyState(detectVisitorCurrency());

    const handleSync = (e: Event) => {
      const detail = (e as CustomEvent<DisplayCurrency>).detail;
      if (detail === 'USD' || detail === 'NGN') {
        setCurrencyState(detail);
      }
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && (e.newValue === 'USD' || e.newValue === 'NGN')) {
        setCurrencyState(e.newValue);
      }
    };

    window.addEventListener(CURRENCY_EVENT, handleSync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(CURRENCY_EVENT, handleSync);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setCurrency = useCallback((next: DisplayCurrency) => {
    setCurrencyState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
      window.dispatchEvent(new CustomEvent<DisplayCurrency>(CURRENCY_EVENT, { detail: next }));
    } catch {}
  }, []);

  return { displayCurrency: currency, setDisplayCurrency: setCurrency };
}
