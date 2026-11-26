'use client';

import React, { useEffect, useState } from 'react';
import { Sun, Moon, Monitor } from 'lucide-react';
import { cx } from '@/components/ui/kit';

type Theme = 'light' | 'dark' | 'system';

const OPTIONS: { value: Theme; label: string; icon: React.ReactNode }[] = [
  { value: 'light', label: 'Light mode', icon: <Sun size={14} /> },
  { value: 'dark', label: 'Dark mode', icon: <Moon size={14} /> },
  { value: 'system', label: 'System theme', icon: <Monitor size={14} /> },
];

export const ThemeToggle: React.FC = () => {
  const [theme, setTheme] = useState<Theme>('system');

  const applyTheme = (t: Theme) => {
    const root = window.document.documentElement;
    if (t === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
      root.setAttribute('data-mode', 'light');
    } else if (t === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
      root.setAttribute('data-mode', 'dark');
    } else {
      root.removeAttribute('data-mode');
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.classList.toggle('dark', isDark);
      root.classList.toggle('light', !isDark);
    }
  };

  // Initial load
  useEffect(() => {
    const stored = localStorage.getItem('theme') as Theme | null;
    const initial = stored ?? 'system';
    setTheme(initial);
    applyTheme(initial);
  }, []);

  const handleSelect = (t: Theme) => {
    setTheme(t);
    localStorage.setItem('theme', t);
    localStorage.setItem('senti-theme', t);
    applyTheme(t);
  };

  // Follow the system setting while in system mode
  useEffect(() => {
    if (theme !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => applyTheme('system');
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, [theme]);

  return (
    <div role="group" aria-label="Color theme" className="inline-flex rounded-[10px] bg-[var(--surface-hover)] p-[3px]">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.label}
          aria-label={o.label}
          aria-pressed={theme === o.value}
          onClick={() => handleSelect(o.value)}
          className={cx(
            'flex h-7 w-7 items-center justify-center rounded-lg transition-colors',
            theme === o.value ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]'
          )}
        >
          {o.icon}
        </button>
      ))}
    </div>
  );
};
