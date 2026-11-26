'use client';

import React, { useState } from 'react';
import { ChevronDown, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Panel, cx } from '@/components/ui/kit';
import { INPUT, LABEL, TEXTAREA } from './shared';

export type InsightField = { label: string; value: string; onChange: (v: string) => void; rows: number; placeholder: string };
export type KeywordField = { label: string; value: string; onChange: (v: string) => void; placeholder: string };

/* AI insights editor used on both the proposal and live results tabs.
   Collapsed by default so the page stays focused on the numbers. */
export function InsightsPanel({
  title, subtitle, generateLabel, busyLabel, onGenerate, onSave, isGenerating, isSaving,
  creators, selectedId, onSelect, summaryLabel, fields, keywords, children,
}: {
  title: string; subtitle: string; generateLabel: string; busyLabel: string;
  onGenerate: () => void; onSave: () => void; isGenerating: boolean; isSaving: boolean;
  creators: any[]; selectedId: number | null; onSelect: (id: number | null) => void; summaryLabel: string;
  fields: InsightField[]; keywords: KeywordField[]; children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const preview = fields[0]?.value;

  return (
    <Panel className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex min-w-0 items-center gap-2.5 text-left">
          <Sparkles size={18} className="shrink-0 text-[var(--accent-text)]" />
          <span className="min-w-0">
            <span className="block text-base font-medium">{title}</span>
            <span className="block text-[13px] text-[var(--muted)]">{subtitle}</span>
          </span>
          <ChevronDown size={16} className={cx('ml-1 shrink-0 text-[var(--muted)] transition-transform', open && 'rotate-180')} />
        </button>
        <div className="flex gap-2.5">
          <Button variant="secondary" size="small" onClick={onGenerate} isLoading={isGenerating} disabled={isSaving || isGenerating}>
            <Sparkles size={14} /> {isGenerating ? busyLabel : generateLabel}
          </Button>
          {open && <Button size="small" onClick={onSave} isLoading={isSaving} disabled={isSaving || isGenerating}>Save adjustments</Button>}
        </div>
      </div>

      {!open && preview && <p className="line-clamp-2 text-sm leading-relaxed text-[var(--muted)]">{preview}</p>}

      {open && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {[{ id: null as number | null, label: summaryLabel }, ...creators.map((ci: any) => ({ id: ci.id as number | null, label: ci.influencer.display_name as string }))].map((t) => (
              <button
                key={String(t.id)}
                type="button"
                aria-pressed={selectedId === t.id}
                onClick={() => onSelect(t.id)}
                className={cx(
                  'rounded-lg border px-3 py-1.5 text-[13px] font-medium transition-colors',
                  selectedId === t.id ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text)]' : 'border-[var(--line)] text-[var(--muted)] hover:bg-[var(--surface-hover)]'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {fields.map((f) => (
              <div key={f.label}>
                <label className={LABEL}>{f.label}</label>
                <textarea value={f.value} onChange={(e) => f.onChange(e.target.value)} placeholder={f.placeholder} rows={f.rows} className={TEXTAREA} />
              </div>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {keywords.map((k) => (
              <div key={k.label}>
                <label className={LABEL}>{k.label}</label>
                <input type="text" value={k.value} onChange={(e) => k.onChange(e.target.value)} placeholder={k.placeholder} className={INPUT} />
              </div>
            ))}
          </div>

          {children}
        </div>
      )}
    </Panel>
  );
}
