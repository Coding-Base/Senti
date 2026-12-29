'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Shield, Sparkles, Activity, Check, Sliders, Coins, Info, Save, Moon, Sun, Users, Compass, Play } from 'lucide-react';
import { Panel, PanelHeader, Pill, buttonClass, cx } from '@/components/ui/kit';
import { Button } from '@/components/ui/Button';
import { useWalkthroughStore } from '@/stores/walkthroughStore';
import { useAuthStore } from '@/stores/authStore';
import { useToastStore } from '@/stores/toastStore';
import { useWorkspaceAiCreditUsage } from '@/hooks/queries/useWorkspaceTeam';
import { useUpdateWorkspaceSettings } from '@/hooks/mutations/useWorkspaceTeamMutations';

const PRESETS = [
  { name: 'Indigo', value: '#4f46e5' },
  { name: 'Amethyst', value: '#8B5CF6' },
  { name: 'Royal Blue', value: '#3B82F6' },
  { name: 'Emerald', value: '#10B981' },
  { name: 'Amber Gold', value: '#F59E0B' },
  { name: 'Crimson', value: '#EF4444' }
];

const INPUT = 'h-10 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--accent)]';
const LABEL = 'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--muted)]';

export default function SettingsPage() {
  const { activeWorkspace } = useAuthStore();
  const { addToast } = useToastStore();
  const startWalkthrough = useWalkthroughStore((s) => s.startWalkthrough);
  
  // Tab Management
  const [activeTab, setActiveTab] = useState<'general' | 'tracking' | 'document' | 'credits'>('general');

  // Tab 1: General Settings State
  const [useLlm, setUseLlm] = useState(true);

  // Tab 2: Campaign Tracking State
  const [t1Max, setT1Max] = useState(24);
  const [t1Int, setT1Int] = useState(2);
  const [t2Max, setT2Max] = useState(72);
  const [t2Int, setT2Int] = useState(6);
  const [t3Max, setT3Max] = useState(168);
  const [t3Int, setT3Int] = useState(24);

  // Tab 3: Document Layout State
  const [propTheme, setPropTheme] = useState('DARK');
  const [propColor, setPropColor] = useState('#8B5CF6');
  const [propFont, setPropFont] = useState('SERIF');
  const [propWatermark, setPropWatermark] = useState(true);

  const [repTheme, setRepTheme] = useState('DARK');
  const [repColor, setRepColor] = useState('#8B5CF6');
  const [repFont, setRepFont] = useState('SANS');
  const [repWatermark, setRepWatermark] = useState(true);

  // Tab 4: Credit Usage Query & Workspace Mutation
  const { data: creditUsage, isLoading: isLoadingUsage } = useWorkspaceAiCreditUsage(
    activeWorkspace?.id,
    activeTab === 'credits'
  );
  const updateSettingsMutation = useUpdateWorkspaceSettings(activeWorkspace?.id);
  const isSaving = updateSettingsMutation.isPending;

  // Load configuration from active workspace
  useEffect(() => {
    if (activeWorkspace) {
      setUseLlm(activeWorkspace.use_llm_sentiment_analysis !== false);
      
      setT1Max(activeWorkspace.t1_max_age_hours ?? 24);
      setT1Int(activeWorkspace.t1_interval_hours ?? 2);
      setT2Max(activeWorkspace.t2_max_age_hours ?? 72);
      setT2Int(activeWorkspace.t2_interval_hours ?? 6);
      setT3Max(activeWorkspace.t3_max_age_hours ?? 168);
      setT3Int(activeWorkspace.t3_interval_hours ?? 24);

      setPropTheme(activeWorkspace.proposal_theme ?? 'DARK');
      setPropColor(activeWorkspace.proposal_primary_color ?? '#8B5CF6');
      setPropFont(activeWorkspace.proposal_font_style ?? 'SERIF');
      setPropWatermark(activeWorkspace.proposal_show_watermark ?? true);

      setRepTheme(activeWorkspace.report_theme ?? 'DARK');
      setRepColor(activeWorkspace.report_primary_color ?? '#8B5CF6');
      setRepFont(activeWorkspace.report_font_style ?? 'SANS');
      setRepWatermark(activeWorkspace.report_show_watermark ?? true);
    }
  }, [activeWorkspace]);

  // Helper for patching workspace details
  const saveWorkspaceFields = async (fields: any, successMsg: string) => {
    if (!activeWorkspace) return;
    try {
      await updateSettingsMutation.mutateAsync(fields);
      addToast(successMsg, 'success');
    } catch (err: any) {
      console.error(err);
      addToast(err.message || 'Failed to update preferences.', 'error');
    }
  };

  const handleToggleLlm = async (checked: boolean) => {
    setUseLlm(checked);
    if (!activeWorkspace) return;
    try {
      await updateSettingsMutation.mutateAsync({ use_llm_sentiment_analysis: checked });
      addToast('Sentiment analysis model preference saved.', 'success');
    } catch (err: unknown) {
      setUseLlm(!checked);
      addToast(err instanceof Error ? err.message : 'Failed to update preferences.', 'error');
    }
  };

  const handleSaveTracking = () => {
    saveWorkspaceFields({
      t1_max_age_hours: Number(t1Max),
      t1_interval_hours: Number(t1Int),
      t2_max_age_hours: Number(t2Max),
      t2_interval_hours: Number(t2Int),
      t3_max_age_hours: Number(t3Max),
      t3_interval_hours: Number(t3Int),
    }, 'Campaign tracking aging configurations saved successfully.');
  };

  const handleSaveLayout = () => {
    saveWorkspaceFields({
      proposal_theme: propTheme,
      proposal_primary_color: propColor,
      proposal_font_style: propFont,
      proposal_show_watermark: propWatermark,
      report_theme: repTheme,
      report_primary_color: repColor,
      report_font_style: repFont,
      report_show_watermark: repWatermark,
    }, 'Document layout customizations updated.');
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-16">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">
          Workspace Settings
        </h1>
        <p className="text-sm text-[var(--muted)] mt-1">
          Configure model parameters, polling frequencies, document layout watermarks, and review billing details for &ldquo;{activeWorkspace?.name || 'Your Workspace'}&rdquo;.
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-6">
        {/* Settings Sidebar Tabs */}
        <div className="w-full md:w-56 shrink-0 flex flex-col gap-1">
          {[
            { id: 'general', label: 'General Settings', icon: Sparkles },
            { id: 'tracking', label: 'Campaign Tracking', icon: Activity },
            { id: 'document', label: 'Document Layout', icon: Sliders },
            { id: 'credits', label: 'AI Credit Usage', icon: Coins },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={cx(
                  'flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors text-left cursor-pointer',
                  active
                    ? 'bg-[var(--surface-hover)] text-[var(--text)] shadow-sm'
                    : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)]'
                )}
              >
                <Icon size={16} className={active ? 'text-[var(--accent-text)]' : 'text-[var(--muted)]'} />
                <span>{tab.label}</span>
              </button>
            );
          })}

          <hr className="my-2 border-0 border-t border-[var(--line)]" />

          <Link
            href="/settings/members"
            className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors text-left text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)]"
          >
            <Users size={16} />
            <span>Team & Members</span>
          </Link>
        </div>

        {/* Content Pane */}
        <div className="flex-1 min-w-0">
          {activeTab === 'general' && (
            <div className="space-y-6">
              {/* Sentiment Engine Selector */}
              <Panel className="space-y-5">
                <PanelHeader
                  title="Sentiment & Analysis Engine"
                  subtitle="Choose the model configuration used to audit comments, extract key themes, and build campaign proposals."
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
                  {/* VADER NLP Option */}
                  <div
                    onClick={() => handleToggleLlm(false)}
                    className={cx(
                      'p-4 rounded-xl border cursor-pointer transition-all flex flex-col justify-between h-[155px] relative',
                      !useLlm
                        ? 'border-[var(--accent)] bg-[var(--surface-hover)] shadow-sm'
                        : 'border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-hover)]'
                    )}
                  >
                    <div className="flex justify-between items-start">
                      <span className="text-xs font-semibold text-[var(--text)] uppercase tracking-wider">Traditional Lexicon (NLP)</span>
                      {!useLlm && (
                        <span className="bg-[var(--accent)] text-[var(--on-accent)] p-1 rounded-full">
                          <Check size={12} strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--muted)] leading-relaxed">
                      Uses the VADER-first rule-based sentiment model tuned for social media context. High performance, zero API costs, ideal for standard metrics.
                    </p>
                    <span className="text-[11px] font-medium text-[var(--muted)]">Active by default</span>
                  </div>

                  {/* DeepSeek LLM Option */}
                  <div
                    onClick={() => handleToggleLlm(true)}
                    className={cx(
                      'p-4 rounded-xl border cursor-pointer transition-all flex flex-col justify-between h-[155px] relative',
                      useLlm
                        ? 'border-[var(--accent)] bg-[var(--surface-hover)] shadow-sm'
                        : 'border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-hover)]'
                    )}
                  >
                    <div className="flex justify-between items-start">
                      <span className="text-xs font-semibold text-[var(--text)] uppercase tracking-wider flex items-center gap-1.5">
                        AI Empowered (DeepSeek LLM) <Sparkles size={13} className="text-[var(--accent-text)]" />
                      </span>
                      {useLlm && (
                        <span className="bg-[var(--accent)] text-[var(--on-accent)] p-1 rounded-full">
                          <Check size={12} strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--muted)] leading-relaxed">
                      Empowers proposal builder with generative AI. Analyzes organic comments to extract drivers of Senti Scores, predictions, and highlights representative opinions.
                    </p>
                    <span className="text-[11px] font-semibold text-[var(--accent-text)]">DeepSeek-Chat integration</span>
                  </div>
                </div>
              </Panel>

              {/* Brand Authenticity & Trust */}
              <Panel className="space-y-3">
                <PanelHeader
                  title="Safety & Risk Thresholds"
                  subtitle="Set minimum thresholds for authenticity flags and automated follower audits."
                />
                <p className="text-xs text-[var(--muted)] leading-relaxed">
                  These thresholds determine warning triggers in roster profiles. Settings are managed dynamically based on historical campaign benchmarks.
                </p>
              </Panel>

              {/* Interactive Walkthrough Replay */}
              <Panel className="space-y-3">
                <PanelHeader
                  title="Interactive Product Walkthrough"
                  subtitle="Replay the step-by-step tutorial covering creator profiling, campaign proposals, AI audits, live tracking, and deliverable exports."
                  action={
                    <Button
                      size="small"
                      onClick={() => {
                        startWalkthrough(0);
                      }}
                    >
                      <Play size={14} className="fill-current" /> Replay Walkthrough
                    </Button>
                  }
                />
                <div className="flex items-center gap-2.5 rounded-xl bg-[var(--surface-hover)] px-3.5 py-2.5 text-xs text-[var(--muted)]">
                  <Compass size={15} className="shrink-0 text-[var(--accent-text)]" />
                  <span>
                    Runs in safe Demo Mode using pre-seeded creator and campaign data—no API credits are used.
                  </span>
                </div>
              </Panel>
            </div>
          )}

          {activeTab === 'tracking' && (
            <Panel className="space-y-6">
              <PanelHeader
                title="Campaign Tracking & Aging Flow"
                subtitle="Configure how frequently campaign posts are polled and tracked as they age. Customize intervals or leave defaults."
              />

              <div className="space-y-5 pt-1">
                {/* Tier 1 */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center border-b border-[var(--line)] pb-4">
                  <div>
                    <h4 className="text-xs font-semibold text-[var(--text)] uppercase tracking-wider">Tier 1 (Fresh Posts)</h4>
                    <p className="text-xs text-[var(--muted)]">Active updates right after publication</p>
                  </div>
                  <div>
                    <label className={LABEL}>Max Post Age (Hours)</label>
                    <input
                      type="number"
                      value={t1Max}
                      onChange={(e) => setT1Max(Math.max(1, Number(e.target.value)))}
                      className={INPUT}
                    />
                    <span className="text-[11px] text-[var(--muted)] mt-1 block">Default: 24h</span>
                  </div>
                  <div>
                    <label className={LABEL}>Polling Interval (Hours)</label>
                    <input
                      type="number"
                      value={t1Int}
                      onChange={(e) => setT1Int(Math.max(1, Number(e.target.value)))}
                      className={INPUT}
                    />
                    <span className="text-[11px] text-[var(--muted)] mt-1 block">Default: 2h</span>
                  </div>
                </div>

                {/* Tier 2 */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center border-b border-[var(--line)] pb-4">
                  <div>
                    <h4 className="text-xs font-semibold text-[var(--text)] uppercase tracking-wider">Tier 2 (Recent Posts)</h4>
                    <p className="text-xs text-[var(--muted)]">Slowing activity tracking</p>
                  </div>
                  <div>
                    <label className={LABEL}>Max Post Age (Hours)</label>
                    <input
                      type="number"
                      value={t2Max}
                      onChange={(e) => setT2Max(Math.max(1, Number(e.target.value)))}
                      className={INPUT}
                    />
                    <span className="text-[11px] text-[var(--muted)] mt-1 block">Default: 72h</span>
                  </div>
                  <div>
                    <label className={LABEL}>Polling Interval (Hours)</label>
                    <input
                      type="number"
                      value={t2Int}
                      onChange={(e) => setT2Int(Math.max(1, Number(e.target.value)))}
                      className={INPUT}
                    />
                    <span className="text-[11px] text-[var(--muted)] mt-1 block">Default: 6h</span>
                  </div>
                </div>

                {/* Tier 3 */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center border-b border-[var(--line)] pb-4">
                  <div>
                    <h4 className="text-xs font-semibold text-[var(--text)] uppercase tracking-wider">Tier 3 (Stable Posts)</h4>
                    <p className="text-xs text-[var(--muted)]">Occasional long-term monitoring</p>
                  </div>
                  <div>
                    <label className={LABEL}>Max Post Age (Hours)</label>
                    <input
                      type="number"
                      value={t3Max}
                      onChange={(e) => setT3Max(Math.max(1, Number(e.target.value)))}
                      className={INPUT}
                    />
                    <span className="text-[11px] text-[var(--muted)] mt-1 block">Default: 168h</span>
                  </div>
                  <div>
                    <label className={LABEL}>Polling Interval (Hours)</label>
                    <input
                      type="number"
                      value={t3Int}
                      onChange={(e) => setT3Int(Math.max(1, Number(e.target.value)))}
                      className={INPUT}
                    />
                    <span className="text-[11px] text-[var(--muted)] mt-1 block">Default: 24h</span>
                  </div>
                </div>

                {/* Tier 4 Info */}
                <div className="flex gap-3 bg-[var(--surface-hover)] border border-[var(--line)] p-3.5 rounded-xl items-start">
                  <Info size={16} className="text-[var(--accent-text)] shrink-0 mt-0.5" />
                  <p className="text-xs text-[var(--muted)] leading-relaxed">
                    <strong className="text-[var(--text)]">Tier 4 (Archived Status)</strong>: Posts that exceed the Tier 3 max age limit (default 168 hours / 7 days) are automatically set to Archived status. Polling stops to conserve API limits.
                  </p>
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t border-[var(--line)]">
                <button
                  type="button"
                  onClick={handleSaveTracking}
                  disabled={isSaving}
                  className={buttonClass({ variant: 'primary', size: 'md' })}
                >
                  <Save size={15} /> Save Aging Configuration
                </button>
              </div>
            </Panel>
          )}

          {activeTab === 'document' && (
            <div className="space-y-6">
              {/* Proposal Report Styling */}
              <Panel className="space-y-6">
                <PanelHeader
                  title="Proposal Document Layout"
                  subtitle="Customize the dynamic appearance of predictive PDF campaign proposals generated for client reviews."
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
                  <div className="space-y-4">
                    {/* Theme */}
                    <div>
                      <label className={LABEL}>Background Theme</label>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setPropTheme('DARK')}
                          className={cx(
                            'flex-1 py-2 px-3 border rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors',
                            propTheme === 'DARK'
                              ? 'border-[var(--accent)] bg-[var(--surface-hover)] text-[var(--text)]'
                              : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)]'
                          )}
                        >
                          <Moon size={14} /> Dark Obsidian
                        </button>
                        <button
                          type="button"
                          onClick={() => setPropTheme('LIGHT')}
                          className={cx(
                            'flex-1 py-2 px-3 border rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors',
                            propTheme === 'LIGHT'
                              ? 'border-[var(--accent)] bg-[var(--surface-hover)] text-[var(--text)]'
                              : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)]'
                          )}
                        >
                          <Sun size={14} /> Classic Light
                        </button>
                      </div>
                    </div>

                    {/* Font Style */}
                    <div>
                      <label className={LABEL}>Typography Family</label>
                      <select
                        value={propFont}
                        onChange={(e) => setPropFont(e.target.value)}
                        className={INPUT}
                      >
                        <option value="POPPINS">Poppins (Default)</option>
                        <option value="SERIF">Serif Editorial (Playfair Display)</option>
                        <option value="SANS">Sans-Serif Modern (Inter)</option>
                        <option value="HELVETICA">Standard System (Helvetica)</option>
                      </select>
                    </div>

                    {/* Show Watermark */}
                    <div className="flex items-center gap-3 pt-2">
                      <input
                        type="checkbox"
                        id="prop-watermark"
                        checked={propWatermark}
                        onChange={(e) => setPropWatermark(e.target.checked)}
                        className="h-4 w-4 rounded border-[var(--line)] text-[var(--accent)] focus:ring-[var(--accent)] cursor-pointer"
                      />
                      <label htmlFor="prop-watermark" className="text-xs font-medium text-[var(--text)] cursor-pointer select-none">
                        Show Confidentiality Headers & Footers
                      </label>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {/* Primary Color */}
                    <div>
                      <label className={LABEL}>Primary Accent Color</label>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-3">
                        {PRESETS.map((p) => (
                          <button
                            key={p.value}
                            type="button"
                            onClick={() => setPropColor(p.value)}
                            className="h-8 rounded-lg flex items-center justify-center border transition-all cursor-pointer relative"
                            style={{ backgroundColor: p.value, borderColor: propColor === p.value ? '#ffffff' : 'transparent' }}
                            title={p.name}
                          >
                            {propColor === p.value && <Check size={14} className="text-white drop-shadow" />}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={propColor}
                          onChange={(e) => setPropColor(e.target.value)}
                          className="w-10 h-10 rounded-xl border border-[var(--line)] bg-transparent cursor-pointer p-0.5 shrink-0"
                        />
                        <input
                          type="text"
                          value={propColor}
                          onChange={(e) => setPropColor(e.target.value)}
                          className={INPUT}
                          placeholder="#FFFFFF"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </Panel>

              {/* Campaign Performance Report Styling */}
              <Panel className="space-y-6">
                <PanelHeader
                  title="Campaign Executive Document Layout"
                  subtitle="Customize the dynamic appearance of active campaign Performance Audits compiled for final reports."
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
                  <div className="space-y-4">
                    {/* Theme */}
                    <div>
                      <label className={LABEL}>Background Theme</label>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setRepTheme('DARK')}
                          className={cx(
                            'flex-1 py-2 px-3 border rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors',
                            repTheme === 'DARK'
                              ? 'border-[var(--accent)] bg-[var(--surface-hover)] text-[var(--text)]'
                              : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)]'
                          )}
                        >
                          <Moon size={14} /> Dark Obsidian
                        </button>
                        <button
                          type="button"
                          onClick={() => setRepTheme('LIGHT')}
                          className={cx(
                            'flex-1 py-2 px-3 border rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors',
                            repTheme === 'LIGHT'
                              ? 'border-[var(--accent)] bg-[var(--surface-hover)] text-[var(--text)]'
                              : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)]'
                          )}
                        >
                          <Sun size={14} /> Classic Light
                        </button>
                      </div>
                    </div>

                    {/* Font Style */}
                    <div>
                      <label className={LABEL}>Typography Family</label>
                      <select
                        value={repFont}
                        onChange={(e) => setRepFont(e.target.value)}
                        className={INPUT}
                      >
                        <option value="POPPINS">Poppins (Default)</option>
                        <option value="SERIF">Serif Editorial (Playfair Display)</option>
                        <option value="SANS">Sans-Serif Modern (Inter)</option>
                        <option value="HELVETICA">Standard System (Helvetica)</option>
                      </select>
                    </div>

                    {/* Show Watermark */}
                    <div className="flex items-center gap-3 pt-2">
                      <input
                        type="checkbox"
                        id="rep-watermark"
                        checked={repWatermark}
                        onChange={(e) => setRepWatermark(e.target.checked)}
                        className="h-4 w-4 rounded border-[var(--line)] text-[var(--accent)] focus:ring-[var(--accent)] cursor-pointer"
                      />
                      <label htmlFor="rep-watermark" className="text-xs font-medium text-[var(--text)] cursor-pointer select-none">
                        Show Confidentiality Headers & Footers
                      </label>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {/* Primary Color */}
                    <div>
                      <label className={LABEL}>Primary Accent Color</label>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-3">
                        {PRESETS.map((p) => (
                          <button
                            key={p.value}
                            type="button"
                            onClick={() => setRepColor(p.value)}
                            className="h-8 rounded-lg flex items-center justify-center border transition-all cursor-pointer relative"
                            style={{ backgroundColor: p.value, borderColor: repColor === p.value ? '#ffffff' : 'transparent' }}
                            title={p.name}
                          >
                            {repColor === p.value && <Check size={14} className="text-white drop-shadow" />}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={repColor}
                          onChange={(e) => setRepColor(e.target.value)}
                          className="w-10 h-10 rounded-xl border border-[var(--line)] bg-transparent cursor-pointer p-0.5 shrink-0"
                        />
                        <input
                          type="text"
                          value={repColor}
                          onChange={(e) => setRepColor(e.target.value)}
                          className={INPUT}
                          placeholder="#FFFFFF"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </Panel>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleSaveLayout}
                  disabled={isSaving}
                  className={buttonClass({ variant: 'primary', size: 'md' })}
                >
                  <Save size={15} /> Save Document Layouts
                </button>
              </div>
            </div>
          )}

          {activeTab === 'credits' && (
            <div className="space-y-6">
              {/* Token Summary Card */}
              <Panel className="space-y-6">
                <PanelHeader
                  title="AI Credit & Token Usage"
                  subtitle="Audits current generative AI usage logs and costs incurred across campaign intelligence tasks."
                />

                {isLoadingUsage ? (
                  <div className="flex justify-center items-center py-8">
                    <div className="h-6 w-6 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
                  </div>
                ) : creditUsage ? (
                  <div className="space-y-6 pt-1">
                    {/* Metrics Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div className="bg-[var(--surface-hover)] border border-[var(--line)] p-4 rounded-xl text-center">
                        <span className="text-[11px] uppercase tracking-wider text-[var(--muted)] font-semibold block mb-1">Total Tokens</span>
                        <span className="text-2xl font-bold text-[var(--text)]">{creditUsage.summary?.total_tokens?.toLocaleString() || 0}</span>
                        <div className="mt-2 text-[10px] text-[var(--muted)] flex justify-center gap-2">
                          <span>Prompt: {creditUsage.summary?.prompt_tokens?.toLocaleString() || 0}</span>
                          <span>•</span>
                          <span>Comp: {creditUsage.summary?.completion_tokens?.toLocaleString() || 0}</span>
                        </div>
                      </div>

                      <div className="bg-[var(--surface-hover)] border border-[var(--line)] p-4 rounded-xl text-center">
                        <span className="text-[11px] uppercase tracking-wider text-[var(--muted)] font-semibold block mb-1">Estimated Costs</span>
                        <span className="text-2xl font-bold text-[var(--accent-text)]">${creditUsage.summary?.total_cost?.toFixed(4) || '0.0000'}</span>
                        <span className="text-[10px] text-[var(--muted)] mt-2 block">Calculated at standard model rates</span>
                      </div>

                      <div className="bg-[var(--surface-hover)] border border-[var(--line)] p-4 rounded-xl text-center">
                        <span className="text-[11px] uppercase tracking-wider text-[var(--muted)] font-semibold block mb-1">Total Requests</span>
                        <span className="text-2xl font-bold text-[var(--text)]">{creditUsage.summary?.calls_count || 0} calls</span>
                        <span className="text-[10px] text-[var(--muted)] mt-2 block">Deepseek-chat API requests logged</span>
                      </div>
                    </div>

                    {/* Feature breakdown list */}
                    {Object.keys(creditUsage.feature_breakdown || {}).length > 0 && (
                      <div className="space-y-3">
                        <h4 className="text-xs font-semibold text-[var(--text)] uppercase tracking-wider">Usage by Feature Module</h4>
                        <div className="space-y-2">
                          {Object.entries(creditUsage.feature_breakdown).map(([feature, tokens]: [string, any]) => {
                            const pct = Math.max(5, Math.min(100, (tokens / (creditUsage.summary?.total_tokens || 1)) * 100));
                            return (
                              <div key={feature} className="space-y-1">
                                <div className="flex justify-between text-xs font-medium">
                                  <span className="text-[var(--text)]">{feature}</span>
                                  <span className="text-[var(--muted)]">{tokens.toLocaleString()} tokens</span>
                                </div>
                                <div className="h-1.5 w-full bg-[var(--surface-hover)] border border-[var(--line)] rounded-full overflow-hidden">
                                  <div className="h-full bg-[var(--accent)] rounded-full" style={{ width: `${pct}%` }} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-6 text-[var(--muted)] font-medium text-xs">
                    No credit usage statistics loaded.
                  </div>
                )}
              </Panel>

              {/* Logs Table */}
              <Panel className="space-y-4">
                <h4 className="text-xs font-semibold text-[var(--text)] uppercase tracking-wider">Historical Logs</h4>
                
                {isLoadingUsage ? (
                  <div className="flex justify-center items-center py-8">
                    <div className="h-5 w-5 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
                  </div>
                ) : creditUsage?.logs && creditUsage.logs.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--line)] text-[var(--muted)] font-semibold text-[11px] uppercase tracking-wider">
                          <th className="py-2.5">Date</th>
                          <th className="py-2.5">Feature</th>
                          <th className="py-2.5">Model</th>
                          <th className="py-2.5 text-right">Prompt</th>
                          <th className="py-2.5 text-right">Comp.</th>
                          <th className="py-2.5 text-right">Total</th>
                          <th className="py-2.5 text-right">Cost</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--line)] font-medium">
                        {creditUsage.logs.map((log: any) => (
                          <tr key={log.id} className="text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors">
                            <td className="py-2.5 text-[var(--muted)]">{new Date(log.used_at).toLocaleDateString()}</td>
                            <td className="py-2.5 font-semibold">{log.feature}</td>
                            <td className="py-2.5 text-[10px] uppercase font-mono text-[var(--muted)]">{log.model_name}</td>
                            <td className="py-2.5 text-right font-mono text-[var(--muted)]">{log.prompt_tokens.toLocaleString()}</td>
                            <td className="py-2.5 text-right font-mono text-[var(--muted)]">{log.completion_tokens.toLocaleString()}</td>
                            <td className="py-2.5 text-right font-mono font-bold text-[var(--accent-text)]">{log.total_tokens.toLocaleString()}</td>
                            <td className="py-2.5 text-right font-mono text-[var(--accent-text)]">${Number(log.cost).toFixed(5)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-10 border border-dashed border-[var(--line)] rounded-xl">
                    <Coins size={30} className="mx-auto text-[var(--muted)] mb-2 opacity-50" />
                    <h5 className="text-xs font-semibold text-[var(--text)] mb-1">No AI Credit Logs Found</h5>
                    <p className="text-xs text-[var(--muted)] max-w-sm mx-auto leading-relaxed">
                      There is currently no AI credit usage logged for this workspace. Generative insights generated via campaign proposals using DeepSeek LLM will show up here.
                    </p>
                  </div>
                )}
              </Panel>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
