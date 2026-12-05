'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { buttonClass, cx } from '@/components/ui/kit';

export const PRESET_CAMPAIGN_GOALS = [
  'Awareness and visibility',
  'Engagement and community',
  'Consideration and trial',
  'Conversion and sales',
  'Brand affinity and perception',
  'Advocacy and loyalty',
] as const;

export interface CampaignGoalsValue {
  selectedGoals: string[];
  showCustomGoal: boolean;
  customGoal: string;
}

export function parseCampaignGoal(rawGoal?: string | null): CampaignGoalsValue {
  const trimmed = (rawGoal || '').trim();
  if (!trimmed) {
    return { selectedGoals: [], showCustomGoal: false, customGoal: '' };
  }
  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
  const selectedGoals: string[] = [];
  const customParts: string[] = [];
  parts.forEach((part) => {
    if (PRESET_CAMPAIGN_GOALS.includes(part as (typeof PRESET_CAMPAIGN_GOALS)[number])) {
      if (!selectedGoals.includes(part)) selectedGoals.push(part);
    } else {
      customParts.push(part);
    }
  });
  return {
    selectedGoals,
    showCustomGoal: customParts.length > 0,
    customGoal: customParts.join(', '),
  };
}

export function formatCampaignGoal(value: CampaignGoalsValue): string {
  const trimmedCustom = value.customGoal.trim();
  return [
    ...value.selectedGoals,
    ...(value.showCustomGoal && trimmedCustom ? [trimmedCustom] : []),
  ].join(', ');
}

interface CampaignGoalsSelectProps {
  label?: string;
  labelId?: string;
  labelClassName?: string;
  textareaClassName?: string;
  value: CampaignGoalsValue;
  onChange: (next: CampaignGoalsValue) => void;
}

export function CampaignGoalsSelect({
  label = 'Campaign goals (select one or more)',
  labelId = 'campaign-goals-label',
  labelClassName = 'block text-xs font-medium text-[var(--muted)] mb-1.5',
  textareaClassName = 'w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 text-sm text-[var(--text)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--accent)] resize-none',
  value,
  onChange,
}: CampaignGoalsSelectProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!dropdownRef.current?.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [dropdownOpen]);

  const togglePresetGoal = (goal: string) => {
    const nextGoals = value.selectedGoals.includes(goal)
      ? value.selectedGoals.filter((g) => g !== goal)
      : [...value.selectedGoals, goal];
    onChange({ ...value, selectedGoals: nextGoals });
  };

  const summaryLabel = useMemo(() => {
    const count = value.selectedGoals.length + (value.showCustomGoal && value.customGoal.trim() ? 1 : 0);
    if (count === 0) return value.showCustomGoal ? 'Custom goal' : 'Select campaign goals…';
    if (value.selectedGoals.length === 1 && !value.showCustomGoal) return value.selectedGoals[0];
    return `${count} ${count === 1 ? 'goal' : 'goals'} selected`;
  }, [value]);

  return (
    <div>
      <label id={labelId} className={labelClassName}>{label}</label>
      <div ref={dropdownRef} className="relative">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={dropdownOpen}
          aria-labelledby={labelId}
          onClick={() => setDropdownOpen((o) => !o)}
          className={cx(buttonClass(), 'w-full justify-between font-normal')}
        >
          <span className={cx('truncate', value.selectedGoals.length === 0 && !value.showCustomGoal && 'text-[var(--muted)]')}>
            {summaryLabel}
          </span>
          <ChevronDown
            size={16}
            className={cx('shrink-0 text-[var(--muted)] transition-transform', dropdownOpen && 'rotate-180')}
          />
        </button>

        {dropdownOpen && (
          <div
            role="listbox"
            aria-multiselectable="true"
            aria-labelledby={labelId}
            className="absolute left-0 top-[calc(100%+6px)] z-30 w-full rounded-[14px] border border-[var(--line)] bg-[var(--surface)] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.14)]"
          >
            {PRESET_CAMPAIGN_GOALS.map((goal) => {
              const checked = value.selectedGoals.includes(goal);
              return (
                <button
                  key={goal}
                  type="button"
                  role="option"
                  aria-selected={checked}
                  onClick={() => togglePresetGoal(goal)}
                  className={cx(
                    'flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-left text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]',
                    checked && 'bg-[var(--surface-hover)]'
                  )}
                >
                  <span
                    className={cx(
                      'flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                      checked
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-[var(--line)] bg-[var(--surface)]'
                    )}
                  >
                    {checked && <Check size={12} strokeWidth={2.5} />}
                  </span>
                  <span className="flex-1">{goal}</span>
                </button>
              );
            })}

            <div className="my-1 border-t border-[var(--line)]" />

            <button
              type="button"
              role="option"
              aria-selected={value.showCustomGoal}
              onClick={() => {
                const nextShow = !value.showCustomGoal;
                onChange({
                  ...value,
                  showCustomGoal: nextShow,
                  customGoal: nextShow ? value.customGoal : '',
                });
              }}
              className={cx(
                'flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-left text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]',
                value.showCustomGoal && 'bg-[var(--surface-hover)]'
              )}
            >
              <span
                className={cx(
                  'flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                  value.showCustomGoal
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                    : 'border-[var(--line)] bg-[var(--surface)]'
                )}
              >
                {value.showCustomGoal && <Check size={12} strokeWidth={2.5} />}
              </span>
              <span className="flex-1">Custom goal (write your own)…</span>
            </button>
          </div>
        )}
      </div>

      {value.selectedGoals.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {value.selectedGoals.map((g) => (
            <span
              key={g}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface-hover)] px-2.5 py-1 text-xs font-medium text-[var(--text)]"
            >
              {g}
              <button
                type="button"
                aria-label={`Remove ${g}`}
                onClick={() => togglePresetGoal(g)}
                className="rounded-full p-0.5 text-[var(--muted)] hover:text-[var(--text)]"
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      {value.showCustomGoal && (
        <textarea
          aria-label="Custom campaign goal"
          autoFocus
          maxLength={2000}
          rows={3}
          value={value.customGoal}
          onChange={(e) => onChange({ ...value, customGoal: e.target.value })}
          placeholder="Write your custom campaign goal…"
          className={cx(textareaClassName, 'mt-2.5')}
        />
      )}
    </div>
  );
}
