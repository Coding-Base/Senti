'use client';

import React, { useEffect, useState } from 'react';
import { Sun, Moon, Monitor } from 'lucide-react';

export const ThemeToggle: React.FC = () => {
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('dark');

  useEffect(() => {
    // Initial theme load
    const stored = localStorage.getItem('theme') as 'light' | 'dark' | 'system' | null;
    if (stored) {
      setTheme(stored);
      applyTheme(stored);
    } else {
      setTheme('system');
      applyTheme('system');
    }
  }, []);

  const applyTheme = (t: 'light' | 'dark' | 'system') => {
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
      // System mode
      root.removeAttribute('data-mode');
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (isDark) {
        root.classList.add('dark');
        root.classList.remove('light');
      } else {
        root.classList.add('light');
        root.classList.remove('dark');
      }
    }
  };

  const handleSelect = (t: 'light' | 'dark' | 'system') => {
    setTheme(t);
    localStorage.setItem('theme', t);
    localStorage.setItem('senti-theme', t);
    applyTheme(t);
  };

  // Watch system preferences in system mode
  useEffect(() => {
    if (theme !== 'system') return;
    
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => applyTheme('system');
    
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, [theme]);

  return (
    <div className="flex items-center bg-[var(--bg)] border border-[var(--line)] rounded-full p-0.5 shadow-sm">
      <button
        onClick={() => handleSelect('light')}
        className={`p-1.5 rounded-full transition-all cursor-pointer ${
          theme === 'light' 
            ? 'bg-amber-500 text-[#070b12] shadow-sm scale-105 font-bold' 
            : 'text-[var(--muted)] hover:text-[var(--text)]'
        }`}
        title="Light Mode"
        type="button"
      >
        <Sun size={14} />
      </button>
      <button
        onClick={() => handleSelect('dark')}
        className={`p-1.5 rounded-full transition-all cursor-pointer ${
          theme === 'dark' 
            ? 'bg-amber-500 text-[#070b12] shadow-sm scale-105 font-bold' 
            : 'text-[var(--muted)] hover:text-[var(--text)]'
        }`}
        title="Dark Mode"
        type="button"
      >
        <Moon size={14} />
      </button>
      <button
        onClick={() => handleSelect('system')}
        className={`p-1.5 rounded-full transition-all cursor-pointer ${
          theme === 'system' 
            ? 'bg-amber-500 text-[#070b12] shadow-sm scale-105 font-bold' 
            : 'text-[var(--muted)] hover:text-[var(--text)]'
        }`}
        title="System Default"
        type="button"
      >
        <Monitor size={14} />
      </button>
    </div>
  );
};
