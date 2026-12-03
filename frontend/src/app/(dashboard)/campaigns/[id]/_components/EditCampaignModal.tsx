'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, ChevronDown, X } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Select, buttonClass, cx } from '@/components/ui/kit';
import { getCurrencySymbol } from '@/lib/currency';
import { INPUT, LABEL, TEXTAREA } from './shared';
import type { CampaignCtx } from './shared';

const PRESET_GOALS = [
  'Awareness and visibility',
  'Engagement and community',
  'Consideration and trial',
  'Conversion and sales',
  'Brand affinity and perception',
  'Advocacy and loyalty',
] as const;

const CURRENCIES = [
  { value: 'NGN', label: 'NGN (₦)' },
  { value: 'USD', label: 'USD ($)' },
  { value: 'GBP', label: 'GBP (£)' },
  { value: 'EUR', label: 'EUR (€)' },
  { value: 'ZAR', label: 'ZAR (R)' },
];

export function EditCampaignModal({ c }: { c: CampaignCtx }) {
  const {
    campaign,
    workspaceBrands,
    allocatedCreatorFees,
    isEditCampaignOpen,
    setIsEditCampaignOpen,
    isUpdatingCampaign,
    handleUpdateCampaign,
  } = c;

  const [name, setName] = useState('');
  const [brandId, setBrandId] = useState('');
  const [budget, setBudget] = useState('');
  const [currency, setCurrency] = useState('NGN');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [showCustomGoal, setShowCustomGoal] = useState(false);
  const [customGoal, setCustomGoal] = useState('');
  const [goalDropdownOpen, setGoalDropdownOpen] = useState(false);
  const [roiEstimate, setRoiEstimate] = useState('');
  const [formError, setFormError] = useState('');
  const wasOpenRef = useRef(false);
  const goalDropdownRef = useRef<HTMLDivElement>(null);

  // Initialize form state only on false -> true open transition so background refetches never wipe unsaved edits
  useEffect(() => {
    if (isEditCampaignOpen && !wasOpenRef.current && campaign) {
      setName(campaign.name || '');
      setBrandId(campaign.brand ? String(campaign.brand) : '');
      setBudget(campaign.budget !== undefined && campaign.budget !== null ? String(campaign.budget) : '0');
      setCurrency(campaign.currency || 'NGN');
      setStartDate(campaign.start_date || '');
      setEndDate(campaign.end_date || '');
      setRoiEstimate(
        campaign.roi_estimate !== undefined && campaign.roi_estimate !== null
          ? String(campaign.roi_estimate)
          : '0'
      );

      const rawGoal = (campaign.goal || '').trim();
      if (rawGoal) {
        const parts = rawGoal.split(',').map((p) => p.trim()).filter(Boolean);
        const presets: string[] = [];
        const customParts: string[] = [];
        parts.forEach((part) => {
          if (PRESET_GOALS.includes(part as (typeof PRESET_GOALS)[number])) {
            if (!presets.includes(part)) presets.push(part);
          } else {
            customParts.push(part);
          }
        });
        setSelectedGoals(presets);
        if (customParts.length > 0) {
          setShowCustomGoal(true);
          setCustomGoal(customParts.join(', '));
        } else {
          setShowCustomGoal(false);
          setCustomGoal('');
        }
      } else {
        setSelectedGoals([]);
        setShowCustomGoal(false);
        setCustomGoal('');
      }
      setGoalDropdownOpen(false);
      setFormError('');
    }
    wasOpenRef.current = isEditCampaignOpen;
  }, [isEditCampaignOpen, campaign]);

  useEffect(() => {
    if (!goalDropdownOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!goalDropdownRef.current?.contains(e.target as Node)) {
        setGoalDropdownOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setGoalDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [goalDropdownOpen]);

  const togglePresetGoal = (goal: string) => {
    setSelectedGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
    );
  };

  const brandOptions = useMemo(() => {
    const list = (workspaceBrands || []).filter(
      (b) => !campaign.workspace || b.workspace === campaign.workspace
    );
    const mapped = list.map((b) => ({ value: String(b.id), label: b.name }));
    if (campaign.brand && !list.some((b) => b.id === campaign.brand)) {
      mapped.unshift({
        value: String(campaign.brand),
        label: campaign.brand_name || `Brand #${campaign.brand}`,
      });
    }
    if (mapped.length === 0) {
      return [{ value: '', label: campaign.brand_name || 'Internal workspace' }];
    }
    if (!brandId) {
      return [{ value: '', label: 'Select a brand…' }, ...mapped];
    }
    return mapped;
  }, [workspaceBrands, campaign.workspace, campaign.brand, campaign.brand_name, brandId]);

  const parsedBudget = Number(budget || 0);
  const symbol = getCurrencySymbol(currency);
  const isOverBudget = Number.isFinite(parsedBudget) && allocatedCreatorFees > parsedBudget;

  const goalSummaryLabel = useMemo(() => {
    const count = selectedGoals.length + (showCustomGoal && customGoal.trim() ? 1 : 0);
    if (count === 0) return showCustomGoal ? 'Custom goal' : 'Select campaign goals…';
    if (selectedGoals.length === 1 && !showCustomGoal) return selectedGoals[0];
    return `${count} ${count === 1 ? 'goal' : 'goals'} selected`;
  }, [selectedGoals, showCustomGoal, customGoal]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUpdatingCampaign) return;
    setFormError('');

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Campaign name is required.');
      return;
    }

    const numericBudget = Number(budget);
    if (!Number.isFinite(numericBudget) || numericBudget < 0 || numericBudget > 9999999999.99) {
      setFormError('Budget must be a valid amount between 0 and 9,999,999,999.99.');
      return;
    }

    const numericRoi = roiEstimate === '' ? 0 : Number(roiEstimate);
    if (!Number.isFinite(numericRoi) || numericRoi < 0 || numericRoi > 999.99) {
      setFormError('ROI estimate must be between 0 and 999.99.');
      return;
    }

    if (startDate && endDate && endDate < startDate) {
      setFormError('End date cannot be earlier than start date.');
      return;
    }

    const trimmedCustom = customGoal.trim();
    if (showCustomGoal && !trimmedCustom && selectedGoals.length === 0) {
      setFormError('Please enter your custom campaign goal or select one from the list.');
      return;
    }

    const combinedGoals = [
      ...selectedGoals,
      ...(showCustomGoal && trimmedCustom ? [trimmedCustom] : []),
    ];
    const finalGoal = combinedGoals.join(', ');
    if (finalGoal.length > 2000) {
      setFormError('Campaign goal must be 2,000 characters or fewer.');
      return;
    }

    try {
      await handleUpdateCampaign({
        name: trimmedName,
        ...(brandId ? { brand: Number(brandId) } : {}),
        budget: Math.round(numericBudget * 100) / 100,
        currency,
        start_date: startDate || null,
        end_date: endDate || null,
        goal: finalGoal,
        roi_estimate: Math.round(numericRoi * 100) / 100,
      });
    } catch (err: any) {
      setFormError(err?.message || 'Unable to save campaign changes.');
    }
  };

  return (
    <Modal
      isOpen={isEditCampaignOpen}
      onClose={() => { if (!isUpdatingCampaign) setIsEditCampaignOpen(false); }}
      title="Edit campaign details"
      maxWidth="max-w-xl"
    >
      {formError && (
        <div role="alert" className="mb-4 rounded-xl bg-[var(--neg-soft)] px-4 py-3 text-sm text-[var(--neg)]">
          {formError}
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="edit-campaign-name" className={LABEL}>Campaign name *</label>
          <input
            id="edit-campaign-name"
            type="text"
            required
            maxLength={255}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Q4 Brand Awareness Push"
            className={INPUT}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label id="edit-brand-label" className={LABEL}>Brand</label>
            <Select
              className="w-full [&>button]:w-full [&>button]:justify-between"
              value={brandId}
              onChange={setBrandId}
              options={brandOptions}
            />
          </div>
          <div>
            <label htmlFor="edit-campaign-roi" className={LABEL}>Target ROI estimate</label>
            <input
              id="edit-campaign-roi"
              type="number"
              min="0"
              max="999.99"
              step="0.01"
              value={roiEstimate}
              onChange={(e) => setRoiEstimate(e.target.value)}
              placeholder="0.00"
              className={INPUT}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="edit-campaign-budget" className={LABEL}>Campaign budget *</label>
            <input
              id="edit-campaign-budget"
              type="number"
              min="0"
              max="9999999999.99"
              step="0.01"
              required
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className={INPUT}
            />
          </div>
          <div>
            <label id="edit-currency-label" className={LABEL}>Currency</label>
            <Select
              className="w-full [&>button]:w-full [&>button]:justify-between"
              value={currency}
              onChange={setCurrency}
              options={CURRENCIES}
            />
          </div>
        </div>

        {/* Budget vs Allocated Fees Indicator */}
        <div
          className={cx(
            'flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs',
            isOverBudget
              ? 'border-[var(--warn)]/40 bg-[var(--warn-soft)] text-[var(--warn)]'
              : 'border-[var(--line)] bg-[var(--surface-hover)] text-[var(--muted)]'
          )}
        >
          <span className="flex items-center gap-2">
            {isOverBudget && <AlertTriangle size={14} className="shrink-0" />}
            <span>
              Allocated creator fees: <b className="font-medium text-[var(--text)]">{symbol}{allocatedCreatorFees.toLocaleString()}</b>
            </span>
          </span>
          <span>
            Budget: <b className="font-medium text-[var(--text)]">{symbol}{(Number.isFinite(parsedBudget) ? parsedBudget : 0).toLocaleString()}</b>
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="edit-campaign-start" className={LABEL}>Start date</label>
            <input
              id="edit-campaign-start"
              type="date"
              max={endDate || undefined}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={INPUT}
            />
          </div>
          <div>
            <label htmlFor="edit-campaign-end" className={LABEL}>End date</label>
            <input
              id="edit-campaign-end"
              type="date"
              min={startDate || undefined}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={INPUT}
            />
          </div>
        </div>

        <div>
          <label id="edit-goal-label" className={LABEL}>Campaign goals (select one or more)</label>
          <div ref={goalDropdownRef} className="relative">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={goalDropdownOpen}
              aria-labelledby="edit-goal-label"
              onClick={() => setGoalDropdownOpen((o) => !o)}
              className={cx(buttonClass(), 'w-full justify-between font-normal')}
            >
              <span className={cx('truncate', selectedGoals.length === 0 && !showCustomGoal && 'text-[var(--muted)]')}>
                {goalSummaryLabel}
              </span>
              <ChevronDown
                size={16}
                className={cx('shrink-0 text-[var(--muted)] transition-transform', goalDropdownOpen && 'rotate-180')}
              />
            </button>

            {goalDropdownOpen && (
              <div
                role="listbox"
                aria-multiselectable="true"
                aria-labelledby="edit-goal-label"
                className="absolute left-0 top-[calc(100%+6px)] z-30 w-full rounded-[14px] border border-[var(--line)] bg-[var(--surface)] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.14)]"
              >
                {PRESET_GOALS.map((goal) => {
                  const checked = selectedGoals.includes(goal);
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
                  aria-selected={showCustomGoal}
                  onClick={() => {
                    setShowCustomGoal((prev) => {
                      const next = !prev;
                      if (!next) setCustomGoal('');
                      return next;
                    });
                  }}
                  className={cx(
                    'flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-left text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]',
                    showCustomGoal && 'bg-[var(--surface-hover)]'
                  )}
                >
                  <span
                    className={cx(
                      'flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                      showCustomGoal
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-[var(--line)] bg-[var(--surface)]'
                    )}
                  >
                    {showCustomGoal && <Check size={12} strokeWidth={2.5} />}
                  </span>
                  <span className="flex-1">Custom goal (write your own)…</span>
                </button>
              </div>
            )}
          </div>

          {selectedGoals.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selectedGoals.map((g) => (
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

          {showCustomGoal && (
            <textarea
              aria-label="Custom campaign goal"
              autoFocus
              maxLength={2000}
              rows={3}
              value={customGoal}
              onChange={(e) => setCustomGoal(e.target.value)}
              placeholder="Write your custom campaign goal…"
              className={cx(TEXTAREA, 'mt-2.5')}
            />
          )}
        </div>

        <div className="flex justify-end gap-2.5 border-t border-[var(--line)] pt-4">
          <Button
            type="button"
            variant="secondary"
            disabled={isUpdatingCampaign}
            onClick={() => setIsEditCampaignOpen(false)}
          >
            Cancel
          </Button>
          <Button type="submit" isLoading={isUpdatingCampaign}>
            Save changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
