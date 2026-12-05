'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Check, ChevronDown } from 'lucide-react';

/* Senti UI kit: small shared primitives built on the tokens in design-tokens.css.
   Pages import from here so buttons, pills, cards and dropdowns look identical everywhere. */

export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

/* ---------- Buttons (works for <button> and <Link>) ---------- */
type ButtonStyle = { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'md' | 'sm'; className?: string };

export function buttonClass({ variant = 'secondary', size = 'md', className }: ButtonStyle = {}) {
  return cx(
    'inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition-colors',
    'disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
    size === 'sm' ? 'h-8 rounded-[10px] px-3 text-[13px]' : 'h-10 rounded-xl px-4 text-sm',
    variant === 'primary' && 'bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)]',
    variant === 'secondary' && 'border border-[var(--line)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-hover)]',
    variant === 'ghost' && 'text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
    variant === 'danger' && 'bg-[var(--neg)] text-white hover:opacity-90',
    className
  );
}

/* ---------- Pills ---------- */
export type Tone = 'pos' | 'neu' | 'neg' | 'warn' | 'accent' | 'muted';

const TONE_TEXT: Record<Tone, string> = {
  pos: 'text-[var(--pos)]',
  neu: 'text-[var(--neu)]',
  neg: 'text-[var(--neg)]',
  warn: 'text-[var(--warn)]',
  accent: 'text-[var(--accent-text)]',
  muted: 'text-[var(--muted)]',
};
const TONE_BG: Record<Tone, string> = {
  pos: 'bg-[var(--pos-soft)]',
  neu: 'bg-[var(--neu-soft)]',
  neg: 'bg-[var(--neg-soft)]',
  warn: 'bg-[var(--warn-soft)]',
  accent: 'bg-[var(--accent-soft)]',
  muted: 'bg-[var(--surface-hover)]',
};

export function Pill({ tone = 'muted', outline, className, children }: {
  tone?: Tone; outline?: boolean; className?: string; children: React.ReactNode;
}) {
  return (
    <span
      className={cx(
        'inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-xs font-medium',
        TONE_TEXT[tone],
        outline ? 'border border-[color-mix(in_srgb,currentColor_35%,transparent)]' : TONE_BG[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

/* Campaign status chip */
const STATUS: Record<string, { label: string; tone: Tone }> = {
  DRAFT: { label: 'Draft', tone: 'muted' },
  PROPOSAL: { label: 'Proposal Stage', tone: 'muted' },
  APPROVED: { label: 'Approved', tone: 'neu' },
  ACTIVE: { label: 'Live', tone: 'pos' },
  STOPPED: { label: 'Paused', tone: 'neg' },
  COMPLETED: { label: 'Completed', tone: 'muted' },
};

export function StatusPill({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status, tone: 'muted' as Tone };
  return (
    <Pill tone={s.tone}>
      {status === 'ACTIVE' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />}
      {s.label}
    </Pill>
  );
}

/* Senti score tier chip */
export function scoreTier(score: number): { label: string; tone: Tone } {
  if (score >= 90) return { label: 'Elite', tone: 'pos' };
  if (score >= 75) return { label: 'Strong', tone: 'neu' };
  if (score >= 60) return { label: 'Average', tone: 'muted' };
  return { label: 'Below average', tone: 'neg' };
}

/* ---------- Authenticity & Platforms ---------- */
export const authTone = (n: number) => (n >= 80 ? 'pos' : n >= 60 ? 'neu' : n >= 40 ? 'warn' : 'neg') as 'pos' | 'neu' | 'warn' | 'neg';
export const AUTH_TEXT: Record<string, string> = {
  pos: 'text-[var(--pos)]',
  neu: 'text-[var(--neu)]',
  warn: 'text-[var(--warn)]',
  neg: 'text-[var(--neg)]',
};
export const AUTH_BAR: Record<string, string> = {
  pos: 'bg-[var(--pos)]',
  neu: 'bg-[var(--neu)]',
  warn: 'bg-[var(--warn)]',
  neg: 'bg-[var(--neg)]',
};
export const AUTH_LABEL = (n: number) => {
  if (n >= 80) return 'High authenticity';
  if (n >= 60) return 'Moderate authenticity';
  if (n >= 40) return 'Borderline audience';
  return 'High fraud risk';
};

export const PLATFORM_META: Record<string, { name: string; img: string; bg: string }> = {
  IG: { name: 'Instagram', img: '/instagram.png', bg: 'bg-pink-500' },
  TT: { name: 'TikTok', img: '/tiktok.png', bg: 'bg-cyan-400' },
  X: { name: 'X', img: '/twitter.png', bg: 'bg-white' },
  ig: { name: 'Instagram', img: '/instagram.png', bg: 'bg-pink-500' },
  tiktok: { name: 'TikTok', img: '/tiktok.png', bg: 'bg-cyan-400' },
  x: { name: 'X', img: '/twitter.png', bg: 'bg-white' },
};

export function PlatformDot({ img, bg, label, size = 20 }: { img: string; bg: string; label: string; size?: number }) {
  return (
    <span className={cx('flex shrink-0 items-center justify-center overflow-hidden rounded-full p-[3px]', bg)} style={{ width: size, height: size }} title={label}>
      <Image src={img} alt={label} width={size} height={size} className="h-full w-full object-cover" />
    </span>
  );
}

/* ---------- Surfaces ---------- */
export function Panel({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cx('rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5', className)}>{children}</section>;
}

export function PanelHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-base font-medium tracking-tight text-[var(--text)]">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[13px] text-[var(--muted)]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl bg-[var(--surface-hover)] px-4 py-10 text-center">
      <p className="text-sm font-medium text-[var(--text)]">{title}</p>
      <p className="max-w-md text-[13px] text-[var(--muted)]">{text}</p>
      {action}
    </div>
  );
}

/* ---------- Segmented control (30D / 90D / All, Table / Kanban...) ---------- */
export function Segmented<T extends string>({ value, onChange, options, label }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label?: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-[10px] bg-[var(--surface-hover)] p-[3px]">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            'h-7 rounded-lg px-3 text-[13px] font-medium transition-colors',
            o.value === value ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Dropdown (replaces native <select>) ---------- */
export function Select<T extends string | number>({ value, onChange, options, label, align = 'left', placement = 'down', size = 'md', className }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label?: string;
  align?: 'left' | 'right'; placement?: 'up' | 'down'; size?: 'md' | 'sm'; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const current = options.find((o) => o.value === value);

  return (
    <div ref={ref} className={cx('relative max-w-full', className)}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={cx(buttonClass({ size }), 'max-w-full min-w-0')}>
        {label && <span className="truncate text-[var(--muted)]">{label}</span>}
        <span className="min-w-0 truncate">{current?.label ?? '—'}</span>
        <ChevronDown size={16} className={cx('shrink-0 text-[var(--muted)] transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div
          role="listbox"
          className={cx(
            'absolute z-30 w-max min-w-full max-w-[min(320px,calc(100vw-2rem))] rounded-[14px] border border-[var(--line)] bg-[var(--surface)] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.14)]',
            placement === 'up' ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]',
            align === 'right' ? 'right-0' : 'left-0'
          )}
        >
          {options.map((o) => (
            <button
              key={String(o.value)}
              type="button"
              role="option"
              aria-selected={o.value === value}
              onClick={() => { onChange(o.value); setOpen(false); }}
              className={cx(
                'flex w-full items-center gap-2 rounded-[9px] px-2.5 py-2 text-left text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]',
                o.value === value && 'bg-[var(--surface-hover)]'
              )}
            >
              <span className="flex-1">{o.label}</span>
              {o.value === value && <Check size={15} className="text-[var(--accent-text)]" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Score ring (Senti score 0-100) ---------- */
export function ScoreRing({ value, size = 40 }: { value: number; size?: number }) {
  const r = size / 2 - 3;
  const len = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Senti score ${value} out of 100`} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={3.5} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={3.5} strokeLinecap="round" strokeDasharray={`${(len * value) / 100} ${len}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="52%" textAnchor="middle" dominantBaseline="middle" fontSize={size * 0.3} fontWeight={500} fill="var(--text)">{value}</text>
    </svg>
  );
}

/* ---------- Dropdown: trigger plus floating menu (workspace menu, user menu...) ---------- */
export function Dropdown({ trigger, children, align = 'left', placement = 'down', menuClassName, className }: {
  trigger: (s: { open: boolean; toggle: () => void }) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: 'left' | 'right'; placement?: 'up' | 'down'; menuClassName?: string; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div ref={ref} className={cx('relative', className)}>
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div
          role="menu"
          className={cx(
            'absolute z-50 w-max min-w-full max-w-[320px] rounded-[14px] border border-[var(--line)] bg-[var(--surface)] p-1.5 shadow-[var(--shadow-lg)]',
            placement === 'up' ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]',
            align === 'right' ? 'right-0' : 'left-0',
            menuClassName
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuLabel({ children }: { children: React.ReactNode }) {
  return <div className="px-2.5 pb-1 pt-2 text-xs text-[var(--muted)]">{children}</div>;
}
export const MenuDivider = () => <hr className="my-1.5 border-0 border-t border-[var(--line)]" />;

export function MenuItem({ children, onClick, href, selected, danger, icon }: {
  children: React.ReactNode; onClick?: () => void; href?: string; selected?: boolean; danger?: boolean; icon?: React.ReactNode;
}) {
  const cls = cx(
    'flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-left text-sm font-medium transition-colors hover:bg-[var(--surface-hover)]',
    danger ? 'text-[var(--neg)]' : 'text-[var(--text)]',
    selected && 'bg-[var(--surface-hover)]'
  );
  const inner = (
    <>
      {icon && <span className="text-[var(--muted)]">{icon}</span>}
      <span className="min-w-0 flex-1">{children}</span>
      {selected && <Check size={15} className="shrink-0 text-[var(--accent-text)]" />}
    </>
  );
  return href ? (
    <Link href={href} role="menuitem" onClick={onClick} className={cls}>{inner}</Link>
  ) : (
    <button type="button" role="menuitem" onClick={onClick} className={cls}>{inner}</button>
  );
}
