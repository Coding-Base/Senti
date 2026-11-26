'use client';

import React from 'react';
import { Select, cx } from '@/components/ui/kit';
import type { useCampaignDetail } from '../useCampaignDetail';
import type { Campaign } from '@/lib/types';

/* The page container builds one context object and hands it to each section. */
export type CampaignCtx = Omit<ReturnType<typeof useCampaignDetail>, 'campaign'> & {
  campaign: Campaign;
};

export const platformLabel = (p?: string) => (p === 'IG' ? 'Instagram' : p === 'TT' ? 'TikTok' : 'X');
export const fmt = (n?: number | null) => (n || 0).toLocaleString();

export const TH = 'whitespace-nowrap px-4 py-3 text-left text-[13px] font-normal text-[var(--muted)]';
export const TD = 'whitespace-nowrap px-4 py-3.5 text-sm tabular-nums';
export const TEXTAREA = 'w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-3 text-sm text-[var(--text)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--accent)]';
export const INPUT = 'h-10 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--accent)]';
export const LABEL = 'mb-1.5 block text-[13px] text-[var(--muted)]';

/* Big number with a label, used in KPI rows */
export function Metric({ label, value, sub, className }: { label: string; value: React.ReactNode; sub?: React.ReactNode; className?: string }) {
  return (
    <div className={cx('rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5', className)}>
      <div className="text-sm text-[var(--muted)]">{label}</div>
      <div className="mt-2 text-[32px] font-medium leading-9 tracking-[-0.03em] tabular-nums">{value}</div>
      {sub && <div className="mt-1.5 text-[13px] text-[var(--muted)]">{sub}</div>}
    </div>
  );
}

/* Table wrapper with a scroll container */
export function DataTable({ head, children, empty }: { head: React.ReactNode; children?: React.ReactNode; empty?: React.ReactNode }) {
  if (empty) return <div className="px-5 pb-6 pt-2">{empty}</div>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead><tr>{head}</tr></thead>
        <tbody className="[&>tr]:border-t [&>tr]:border-[var(--line)] [&>tr]:transition-colors [&>tr:hover]:bg-[var(--surface-hover)]">{children}</tbody>
      </table>
    </div>
  );
}

/* "All creators" filter dropdown */
export function CreatorFilter({ value, onChange, creators }: { value: string; onChange: (v: string) => void; creators: { id: any; name: string }[] }) {
  return (
    <Select
      size="sm"
      align="right"
      value={value}
      onChange={onChange}
      options={[{ value: 'all', label: 'All creators' }, ...creators.map((i) => ({ value: String(i.id), label: i.name }))]}
    />
  );
}

/* Underline tabs */
export function UnderlineTabs<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-6 overflow-x-auto border-b border-[var(--line)]">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            '-mb-px whitespace-nowrap border-b-2 pb-3 text-sm font-medium transition-colors',
            value === o.value ? 'border-[var(--accent)] text-[var(--text)]' : 'border-transparent text-[var(--muted)] hover:text-[var(--text)]'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
