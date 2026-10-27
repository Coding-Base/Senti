'use client';

import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, Tag } from 'lucide-react';

export interface ModernDropdownOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
}

interface ModernDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: readonly string[] | ModernDropdownOption[];
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  variant?: 'user' | 'admin';
  id?: string;
}

export function ModernDropdown({
  value,
  onChange,
  options,
  placeholder = 'Select an option...',
  className = '',
  disabled = false,
  variant = 'user',
  id,
}: ModernDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Normalize options
  const normalizedOptions: ModernDropdownOption[] = options.map((opt) =>
    typeof opt === 'string' ? { value: opt, label: opt } : opt
  );

  const selectedOption = normalizedOptions.find((opt) => opt.value === value);

  // Handle click outside to close & Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const isAdmin = variant === 'admin';

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Trigger Button */}
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`w-full flex items-center justify-between gap-2.5 rounded-xl transition-all cursor-pointer outline-none ${
          isAdmin
            ? `h-10 px-3.5 text-xs font-semibold ${
                isOpen
                  ? 'border border-amber-500 bg-white dark:bg-[#141722] text-slate-900 dark:text-white shadow-sm ring-2 ring-amber-500/20'
                  : 'border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#141722] text-slate-900 dark:text-white hover:border-slate-300 dark:hover:border-white/[0.15]'
              }`
            : `h-10 px-3 text-sm text-[var(--text)] bg-[var(--surface)] border ${
                isOpen
                  ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/15 shadow-sm'
                  : 'border-[var(--line)] hover:border-[var(--line-strong)]'
              }`
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <div className="flex items-center gap-2 truncate">
          <Tag
            size={isAdmin ? 13 : 14}
            className={`shrink-0 ${
              isAdmin
                ? 'text-amber-500 opacity-90'
                : 'text-[var(--accent)] opacity-80'
            }`}
          />
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </div>
        <ChevronDown
          size={isAdmin ? 14 : 15}
          className={`shrink-0 transition-transform duration-200 ${
            isAdmin
              ? isOpen
                ? 'rotate-180 text-amber-500'
                : 'text-slate-400'
              : isOpen
              ? 'rotate-180 text-[var(--accent)]'
              : 'text-[var(--muted)]'
          }`}
        />
      </button>

      {/* Floating Modern Menu */}
      {isOpen && (
        <div
          role="listbox"
          tabIndex={-1}
          className={`absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-60 overflow-y-auto rounded-2xl p-1.5 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 ${
            isAdmin
              ? 'border border-slate-200/90 dark:border-white/[0.1] bg-white/95 dark:bg-[#0E1017]/95 shadow-[0_20px_50px_rgba(0,0,0,0.14)] dark:shadow-[0_25px_60px_rgba(0,0,0,0.7)]'
              : 'border border-[var(--line)] bg-[var(--surface)]/95 shadow-[var(--shadow-xl)]'
          }`}
        >
          {normalizedOptions.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-left transition-all cursor-pointer ${
                  isAdmin
                    ? `text-xs font-semibold ${
                        isSelected
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25 font-bold shadow-sm'
                          : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-white/[0.06] border border-transparent'
                      }`
                    : `text-sm ${
                        isSelected
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold border border-[var(--accent)]/20 shadow-xs'
                          : 'text-[var(--text)] hover:bg-[var(--surface-hover)] border border-transparent'
                      }`
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      isAdmin
                        ? isSelected
                          ? 'bg-amber-500'
                          : 'bg-slate-300 dark:bg-slate-700'
                        : isSelected
                        ? 'bg-[var(--accent)]'
                        : 'bg-[var(--line-strong)]'
                    }`}
                  />
                  <span className="truncate">{opt.label}</span>
                </div>
                {isSelected && (
                  <Check
                    size={14}
                    className={`shrink-0 ${
                      isAdmin
                        ? 'text-amber-500 dark:text-amber-400'
                        : 'text-[var(--accent)]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
