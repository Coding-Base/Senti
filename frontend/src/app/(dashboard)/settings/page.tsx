'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Shield, Sparkles, Activity, Check, Sliders, Coins, Info, Save, Moon, Sun, Users } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/stores/authStore';
import { useToastStore } from '@/stores/toastStore';
import { api } from '@/lib/api';

const PRESETS = [
  { name: 'Amethyst', value: '#8B5CF6' },
  { name: 'Royal Blue', value: '#3B82F6' },
  { name: 'Emerald', value: '#10B981' },
  { name: 'Amber Gold', value: '#F59E0B' },
  { name: 'Crimson', value: '#EF4444' }
];

export default function SettingsPage() {
  const { activeWorkspace, fetchUserAndWorkspaces } = useAuthStore();
  const { addToast } = useToastStore();
  
  // Tab Management
  const [activeTab, setActiveTab] = useState<'general' | 'tracking' | 'document' | 'credits'>('general');
  const [isSaving, setIsSaving] = useState(false);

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

  // Tab 4: Credit Usage State
  const [creditUsage, setCreditUsage] = useState<any>(null);
  const [isLoadingUsage, setIsLoadingUsage] = useState(false);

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

  // Fetch AI Credit Usage logs on tab activation
  useEffect(() => {
    if (activeWorkspace && activeTab === 'credits') {
      fetchCreditUsage();
    }
  }, [activeWorkspace, activeTab]);

  const fetchCreditUsage = async () => {
    if (!activeWorkspace) return;
    setIsLoadingUsage(true);
    try {
      const data = await api.get(`/auth/workspaces/${activeWorkspace.id}/ai-credit-usage/`);
      setCreditUsage(data);
    } catch (err: any) {
      console.error(err);
      addToast('Failed to load credit usage statistics.', 'error');
    } finally {
      setIsLoadingUsage(false);
    }
  };

  // Helper for patching workspace details
  const saveWorkspaceFields = async (fields: any, successMsg: string) => {
    if (!activeWorkspace) return;
    setIsSaving(true);
    try {
      await api.patch(`/auth/workspaces/${activeWorkspace.id}/`, fields);
      await fetchUserAndWorkspaces();
      addToast(successMsg, 'success');
    } catch (err: any) {
      console.error(err);
      addToast(err.message || 'Failed to update preferences.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleLlm = (checked: boolean) => {
    setUseLlm(checked);
    saveWorkspaceFields({ use_llm_sentiment_analysis: checked }, 'Sentiment analysis model preference saved.');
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
    <div className="max-w-6xl mx-auto pb-16">
      {/* Page Header */}
      <div className="border-b border-brand-border/60 pb-6 mb-8">
        <h1 className="text-3xl font-black text-brand-text tracking-tight">
          Workspace Settings
        </h1>
        <p className="text-sm text-brand-muted font-semibold mt-1.5">
          Configure model parameters, polling frequencies, document layout watermarks, and review billing details for "{activeWorkspace?.name || 'Your Workspace'}".
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-8">
        {/* Settings Sidebar Tabs */}
        <div className="w-full md:w-64 shrink-0 flex flex-col gap-1">
          <button
            onClick={() => setActiveTab('general')}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all duration-150 text-left cursor-pointer ${
              activeTab === 'general'
                ? 'bg-brand-primary text-white shadow-[0_4px_12px_rgba(139,92,246,0.15)]'
                : 'text-brand-muted hover:text-brand-text hover:bg-brand-card/50'
            }`}
          >
            <Sparkles size={18} />
            <span>General Settings</span>
          </button>
          
          <button
            onClick={() => setActiveTab('tracking')}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all duration-150 text-left cursor-pointer ${
              activeTab === 'tracking'
                ? 'bg-brand-primary text-white shadow-[0_4px_12px_rgba(139,92,246,0.15)]'
                : 'text-brand-muted hover:text-brand-text hover:bg-brand-card/50'
            }`}
          >
            <Activity size={18} />
            <span>Campaign Tracking</span>
          </button>

          <button
            onClick={() => setActiveTab('document')}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all duration-150 text-left cursor-pointer ${
              activeTab === 'document'
                ? 'bg-brand-primary text-white shadow-[0_4px_12px_rgba(139,92,246,0.15)]'
                : 'text-brand-muted hover:text-brand-text hover:bg-brand-card/50'
            }`}
          >
            <Sliders size={18} />
            <span>Document Layout</span>
          </button>

          <button
            onClick={() => setActiveTab('credits')}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all duration-150 text-left cursor-pointer ${
              activeTab === 'credits'
                ? 'bg-brand-primary text-white shadow-[0_4px_12px_rgba(139,92,246,0.15)]'
                : 'text-brand-muted hover:text-brand-text hover:bg-brand-card/50'
            }`}
          >
            <Coins size={18} />
            <span>AI Credit Usage</span>
          </button>

          <Link
            href="/settings/members"
            className="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all duration-150 text-left cursor-pointer text-brand-muted hover:text-brand-text hover:bg-brand-card/50"
          >
            <Users size={18} />
            <span>Team & Members</span>
          </Link>
        </div>

        {/* Content Pane */}
        <div className="flex-1 min-w-0">
          {activeTab === 'general' && (
            <div className="space-y-6">
              {/* Sentiment Engine Selector */}
              <Card className="bg-brand-card border border-brand-border p-6 rounded-2xl shadow-md space-y-6">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-brand-primary/10 flex items-center justify-center flex-shrink-0 text-brand-primary">
                    <Sparkles size={20} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-extrabold text-brand-text">Sentiment & Analysis Engine</h3>
                    <p className="text-xs text-brand-muted font-medium">
                      Choose the model configuration used to audit comments, extract key themes, and build campaign proposals.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  {/* VADER NLP Option */}
                  <div
                    onClick={() => handleToggleLlm(false)}
                    className={`p-5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between h-[150px] relative ${
                      !useLlm
                        ? 'border-brand-primary bg-brand-primary/5 shadow-[0_0_20px_rgba(139,92,246,0.1)]'
                        : 'border-brand-border bg-brand-bg/50 hover:bg-brand-bg'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <span className="text-xs font-black text-brand-text uppercase tracking-wider">Traditional Lexicon (NLP)</span>
                      {!useLlm && (
                        <span className="bg-brand-primary text-white p-1 rounded-full">
                          <Check size={12} strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <p className="text-xxs text-brand-muted leading-relaxed font-semibold">
                      Uses the VADER-first rule-based sentiment model tuned for social media context. High performance, zero API costs, ideal for standard metrics.
                    </p>
                    <span className="text-xxs font-bold text-brand-muted">Active by default</span>
                  </div>

                  {/* DeepSeek LLM Option */}
                  <div
                    onClick={() => handleToggleLlm(true)}
                    className={`p-5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between h-[150px] relative ${
                      useLlm
                        ? 'border-brand-primary bg-brand-primary/5 shadow-[0_0_20px_rgba(139,92,246,0.1)]'
                        : 'border-brand-border bg-brand-bg/50 hover:bg-brand-bg'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <span className="text-xs font-black text-brand-text uppercase tracking-wider flex items-center gap-1">
                        AI Empowered (DeepSeek LLM) <Sparkles size={12} className="text-brand-primary fill-brand-primary/20" />
                      </span>
                      {useLlm && (
                        <span className="bg-brand-primary text-white p-1 rounded-full">
                          <Check size={12} strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <p className="text-xxs text-brand-muted leading-relaxed font-semibold">
                      Empowers proposal builder with generative AI. Analyzes organic comments to extract drivers of Senti Scores, predictions, and highlights representative opinions.
                    </p>
                    <span className="text-xxs font-bold text-brand-primary">DeepSeek-Chat integration</span>
                  </div>
                </div>
              </Card>

              {/* Brand Authenticity & Trust */}
              <Card className="bg-brand-card border border-brand-border p-6 rounded-2xl shadow-md space-y-4">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-brand-primary/10 flex items-center justify-center flex-shrink-0 text-brand-primary">
                    <Shield size={20} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-extrabold text-brand-text">Safety & Risk Thresholds</h3>
                    <p className="text-xs text-brand-muted font-medium">
                      Set minimum thresholds for authenticity flags and automated follower audits.
                    </p>
                  </div>
                </div>
                <p className="text-xs text-brand-muted leading-relaxed font-semibold">
                  These thresholds determine warning triggers in roster profiles. Settings are managed dynamically based on historical campaign benchmarks.
                </p>
              </Card>
            </div>
          )}

          {activeTab === 'tracking' && (
            <Card className="bg-brand-card border border-brand-border p-6 rounded-2xl shadow-md space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-brand-primary/10 flex items-center justify-center flex-shrink-0 text-brand-primary">
                  <Activity size={20} />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-brand-text">Campaign Tracking & Aging Flow</h3>
                  <p className="text-xs text-brand-muted font-medium">
                    Configure how frequently campaign posts are polled and tracked as they age. Customize intervals or leave defaults.
                  </p>
                </div>
              </div>

              <div className="space-y-6 pt-2">
                {/* Tier 1 */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center border-b border-brand-border/40 pb-4">
                  <div>
                    <h4 className="text-xs font-bold text-brand-text uppercase tracking-wider">Tier 1 (Fresh Posts)</h4>
                    <p className="text-[10px] text-brand-muted">Active updates right after publication</p>
                  </div>
                  <div>
                    <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-1">Max Post Age (Hours)</label>
                    <input
                      type="number"
                      value={t1Max}
                      onChange={(e) => setT1Max(Math.max(1, Number(e.target.value)))}
                      className="w-full bg-brand-bg border border-brand-border rounded-lg px-3 py-1.5 text-xs text-brand-text focus:outline-none focus:border-brand-primary"
                    />
                    <span className="text-[9px] text-brand-muted mt-1 block">Default: 24h</span>
                  </div>
                  <div>
                    <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-1">Polling Interval (Hours)</label>
                    <input
                      type="number"
                      value={t1Int}
                      onChange={(e) => setT1Int(Math.max(1, Number(e.target.value)))}
                      className="w-full bg-brand-bg border border-brand-border rounded-lg px-3 py-1.5 text-xs text-brand-text focus:outline-none focus:border-brand-primary"
                    />
                    <span className="text-[9px] text-brand-muted mt-1 block">Default: 2h</span>
                  </div>
                </div>

                {/* Tier 2 */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center border-b border-brand-border/40 pb-4">
                  <div>
                    <h4 className="text-xs font-bold text-brand-text uppercase tracking-wider">Tier 2 (Recent Posts)</h4>
                    <p className="text-[10px] text-brand-muted">Slowing activity tracking</p>
                  </div>
                  <div>
                    <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-1">Max Post Age (Hours)</label>
                    <input
                      type="number"
                      value={t2Max}
                      onChange={(e) => setT2Max(Math.max(1, Number(e.target.value)))}
                      className="w-full bg-brand-bg border border-brand-border rounded-lg px-3 py-1.5 text-xs text-brand-text focus:outline-none focus:border-brand-primary"
                    />
                    <span className="text-[9px] text-brand-muted mt-1 block">Default: 72h</span>
                  </div>
                  <div>
                    <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-1">Polling Interval (Hours)</label>
                    <input
                      type="number"
                      value={t2Int}
                      onChange={(e) => setT2Int(Math.max(1, Number(e.target.value)))}
                      className="w-full bg-brand-bg border border-brand-border rounded-lg px-3 py-1.5 text-xs text-brand-text focus:outline-none focus:border-brand-primary"
                    />
                    <span className="text-[9px] text-brand-muted mt-1 block">Default: 6h</span>
                  </div>
                </div>

                {/* Tier 3 */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center border-b border-brand-border/40 pb-4">
                  <div>
                    <h4 className="text-xs font-bold text-brand-text uppercase tracking-wider">Tier 3 (Stable Posts)</h4>
                    <p className="text-[10px] text-brand-muted">Occasional long-term monitoring</p>
                  </div>
                  <div>
                    <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-1">Max Post Age (Hours)</label>
                    <input
                      type="number"
                      value={t3Max}
                      onChange={(e) => setT3Max(Math.max(1, Number(e.target.value)))}
                      className="w-full bg-brand-bg border border-brand-border rounded-lg px-3 py-1.5 text-xs text-brand-text focus:outline-none focus:border-brand-primary"
                    />
                    <span className="text-[9px] text-brand-muted mt-1 block">Default: 168h</span>
                  </div>
                  <div>
                    <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-1">Polling Interval (Hours)</label>
                    <input
                      type="number"
                      value={t3Int}
                      onChange={(e) => setT3Int(Math.max(1, Number(e.target.value)))}
                      className="w-full bg-brand-bg border border-brand-border rounded-lg px-3 py-1.5 text-xs text-brand-text focus:outline-none focus:border-brand-primary"
                    />
                    <span className="text-[9px] text-brand-muted mt-1 block">Default: 24h</span>
                  </div>
                </div>

                {/* Tier 4 Info */}
                <div className="flex gap-3 bg-brand-bg/50 border border-brand-border/40 p-4 rounded-xl items-start">
                  <Info size={16} className="text-brand-primary shrink-0 mt-0.5" />
                  <p className="text-[11px] text-brand-muted font-medium leading-relaxed">
                    <strong>Tier 4 (Archived Status)</strong>: Posts that exceed the Tier 3 max age limit (default 168 hours / 7 days) are automatically set to Archived status. Polling stops to conserve API limits.
                  </p>
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t border-brand-border/60">
                <Button onClick={handleSaveTracking} isLoading={isSaving}>
                  <Save size={16} className="mr-2" /> Save Aging Configuration
                </Button>
              </div>
            </Card>
          )}

          {activeTab === 'document' && (
            <div className="space-y-6">
              {/* Proposal Report Styling */}
              <Card className="bg-brand-card border border-brand-border p-6 rounded-2xl shadow-md space-y-6">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-brand-primary/10 flex items-center justify-center flex-shrink-0 text-brand-primary">
                    <Sliders size={20} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-extrabold text-brand-text">Proposal Document Layout</h3>
                    <p className="text-xs text-brand-muted font-medium">
                      Customize the dynamic appearance of predictive PDF campaign proposals generated for client reviews.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                  <div className="space-y-4">
                    {/* Theme */}
                    <div>
                      <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-2">Background Theme</label>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setPropTheme('DARK')}
                          className={`flex-1 py-2 px-3 border rounded-lg text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                            propTheme === 'DARK'
                              ? 'border-brand-primary bg-brand-primary/5 text-brand-text'
                              : 'border-brand-border bg-brand-bg/50 text-brand-muted'
                          }`}
                        >
                          <Moon size={14} /> Dark Obsidian
                        </button>
                        <button
                          onClick={() => setPropTheme('LIGHT')}
                          className={`flex-1 py-2 px-3 border rounded-lg text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                            propTheme === 'LIGHT'
                              ? 'border-brand-primary bg-brand-primary/5 text-brand-text'
                              : 'border-brand-border bg-brand-bg/50 text-brand-muted'
                          }`}
                        >
                          <Sun size={14} /> Classic Light
                        </button>
                      </div>
                    </div>

                    {/* Font Style */}
                    <div>
                      <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-2">Typography Family</label>
                      <select
                        value={propFont}
                        onChange={(e) => setPropFont(e.target.value)}
                        className="w-full bg-brand-bg border border-brand-border rounded-lg px-3 py-2 text-xs text-brand-text focus:outline-none focus:border-brand-primary"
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
                        className="w-4 h-4 rounded border-brand-border bg-brand-bg text-brand-primary focus:ring-brand-primary"
                      />
                      <label htmlFor="prop-watermark" className="text-xs font-semibold text-brand-text cursor-pointer select-none">
                        Show Confidentiality Headers & Footers
                      </label>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {/* Primary Color */}
                    <div>
                      <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-2">Primary Accent Color</label>
                      <div className="grid grid-cols-5 gap-2 mb-3">
                        {PRESETS.map((p) => (
                          <button
                            key={p.value}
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
                          className="w-8 h-8 rounded border border-brand-border bg-transparent cursor-pointer p-0 shrink-0"
                        />
                        <input
                          type="text"
                          value={propColor}
                          onChange={(e) => setPropColor(e.target.value)}
                          className="w-full bg-brand-bg border border-brand-border rounded-lg px-3 py-1.5 text-xs text-brand-text focus:outline-none focus:border-brand-primary"
                          placeholder="#FFFFFF"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Campaign Performance Report Styling */}
              <Card className="bg-brand-card border border-brand-border p-6 rounded-2xl shadow-md space-y-6">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-brand-primary/10 flex items-center justify-center flex-shrink-0 text-brand-primary">
                    <Sliders size={20} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-extrabold text-brand-text">Campaign Executive Document Layout</h3>
                    <p className="text-xs text-brand-muted font-medium">
                      Customize the dynamic appearance of active campaign Performance Audits compiled for final reports.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                  <div className="space-y-4">
                    {/* Theme */}
                    <div>
                      <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-2">Background Theme</label>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setRepTheme('DARK')}
                          className={`flex-1 py-2 px-3 border rounded-lg text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                            repTheme === 'DARK'
                              ? 'border-brand-primary bg-brand-primary/5 text-brand-text'
                              : 'border-brand-border bg-brand-bg/50 text-brand-muted'
                          }`}
                        >
                          <Moon size={14} /> Dark Obsidian
                        </button>
                        <button
                          onClick={() => setRepTheme('LIGHT')}
                          className={`flex-1 py-2 px-3 border rounded-lg text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                            repTheme === 'LIGHT'
                              ? 'border-brand-primary bg-brand-primary/5 text-brand-text'
                              : 'border-brand-border bg-brand-bg/50 text-brand-muted'
                          }`}
                        >
                          <Sun size={14} /> Classic Light
                        </button>
                      </div>
                    </div>

                    {/* Font Style */}
                    <div>
                      <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-2">Typography Family</label>
                      <select
                        value={repFont}
                        onChange={(e) => setRepFont(e.target.value)}
                        className="w-full bg-brand-bg border border-brand-border rounded-lg px-3 py-2 text-xs text-brand-text focus:outline-none focus:border-brand-primary"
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
                        className="w-4 h-4 rounded border-brand-border bg-brand-bg text-brand-primary focus:ring-brand-primary"
                      />
                      <label htmlFor="rep-watermark" className="text-xs font-semibold text-brand-text cursor-pointer select-none">
                        Show Confidentiality Headers & Footers
                      </label>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {/* Primary Color */}
                    <div>
                      <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-2">Primary Accent Color</label>
                      <div className="grid grid-cols-5 gap-2 mb-3">
                        {PRESETS.map((p) => (
                          <button
                            key={p.value}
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
                          className="w-8 h-8 rounded border border-brand-border bg-transparent cursor-pointer p-0 shrink-0"
                        />
                        <input
                          type="text"
                          value={repColor}
                          onChange={(e) => setRepColor(e.target.value)}
                          className="w-full bg-brand-bg border border-brand-border rounded-lg px-3 py-1.5 text-xs text-brand-text focus:outline-none focus:border-brand-primary"
                          placeholder="#FFFFFF"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </Card>

              <div className="flex justify-end pt-4">
                <Button onClick={handleSaveLayout} isLoading={isSaving}>
                  <Save size={16} className="mr-2" /> Save Document Layouts
                </Button>
              </div>
            </div>
          )}

          {activeTab === 'credits' && (
            <div className="space-y-6">
              {/* Token Summary Card */}
              <Card className="bg-brand-card border border-brand-border p-6 rounded-2xl shadow-md space-y-6">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-brand-primary/10 flex items-center justify-center flex-shrink-0 text-brand-primary">
                    <Coins size={20} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-extrabold text-brand-text">AI Credit & Token Usage</h3>
                    <p className="text-xs text-brand-muted font-medium">
                      Audits current generative AI usage logs and costs incurred across campaign intelligence tasks.
                    </p>
                  </div>
                </div>

                {isLoadingUsage ? (
                  <div className="flex justify-center items-center py-8">
                    <svg className="animate-spin h-6 w-6 text-brand-primary" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                  </div>
                ) : creditUsage ? (
                  <div className="space-y-6 pt-2">
                    {/* Metrics Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="bg-brand-bg border border-brand-border p-4 rounded-xl text-center">
                        <span className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-1">Total Tokens</span>
                        <span className="text-2xl font-black text-brand-text">{creditUsage.summary?.total_tokens?.toLocaleString() || 0}</span>
                        <div className="mt-2 text-[9px] text-brand-muted flex justify-center gap-2">
                          <span>Prompt: {creditUsage.summary?.prompt_tokens?.toLocaleString() || 0}</span>
                          <span>•</span>
                          <span>Comp: {creditUsage.summary?.completion_tokens?.toLocaleString() || 0}</span>
                        </div>
                      </div>

                      <div className="bg-brand-bg border border-brand-border p-4 rounded-xl text-center">
                        <span className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-1">Estimated Costs</span>
                        <span className="text-2xl font-black text-brand-text text-brand-primary">${creditUsage.summary?.total_cost?.toFixed(4) || '0.0000'}</span>
                        <span className="text-[9px] text-brand-muted mt-2 block">Calculated at standard model rates</span>
                      </div>

                      <div className="bg-brand-bg border border-brand-border p-4 rounded-xl text-center">
                        <span className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-1">Total Requests</span>
                        <span className="text-2xl font-black text-brand-text">{creditUsage.summary?.calls_count || 0} calls</span>
                        <span className="text-[9px] text-brand-muted mt-2 block">Deepseek-chat API requests logged</span>
                      </div>
                    </div>

                    {/* Feature breakdown list */}
                    {Object.keys(creditUsage.feature_breakdown || {}).length > 0 && (
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold text-brand-text uppercase tracking-wider">Usage by Feature Module</h4>
                        <div className="space-y-2">
                          {Object.entries(creditUsage.feature_breakdown).map(([feature, tokens]: [string, any]) => {
                            const pct = Math.max(5, Math.min(100, (tokens / (creditUsage.summary?.total_tokens || 1)) * 100));
                            return (
                              <div key={feature} className="space-y-1">
                                <div className="flex justify-between text-xs font-semibold">
                                  <span className="text-brand-text">{feature}</span>
                                  <span className="text-brand-muted">{tokens.toLocaleString()} tokens</span>
                                </div>
                                <div className="h-1.5 w-full bg-brand-bg border border-brand-border rounded-full overflow-hidden">
                                  <div className="h-full bg-brand-primary rounded-full" style={{ width: `${pct}%` }} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-6 text-brand-muted font-medium text-xs">
                    No credit usage statistics loaded.
                  </div>
                )}
              </Card>

              {/* Logs Table */}
              <Card className="bg-brand-card border border-brand-border p-6 rounded-2xl shadow-md space-y-4">
                <h4 className="text-xs font-bold text-brand-text uppercase tracking-wider">Historical Logs</h4>
                
                {isLoadingUsage ? (
                  <div className="flex justify-center items-center py-8">
                    <svg className="animate-spin h-5 w-5 text-brand-primary" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                  </div>
                ) : creditUsage?.logs && creditUsage.logs.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-brand-border/60 text-brand-muted font-bold text-xxs uppercase tracking-wider">
                          <th className="py-2.5">Date</th>
                          <th className="py-2.5">Feature</th>
                          <th className="py-2.5">Model</th>
                          <th className="py-2.5 text-right">Prompt</th>
                          <th className="py-2.5 text-right">Comp.</th>
                          <th className="py-2.5 text-right">Total</th>
                          <th className="py-2.5 text-right">Cost</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-brand-border/40 font-medium">
                        {creditUsage.logs.map((log: any) => (
                          <tr key={log.id} className="text-brand-text hover:bg-brand-bg/30">
                            <td className="py-2.5 text-brand-muted">{new Date(log.used_at).toLocaleDateString()}</td>
                            <td className="py-2.5 font-bold">{log.feature}</td>
                            <td className="py-2.5 text-[10px] uppercase font-mono text-brand-muted">{log.model_name}</td>
                            <td className="py-2.5 text-right font-mono text-brand-muted">{log.prompt_tokens.toLocaleString()}</td>
                            <td className="py-2.5 text-right font-mono text-brand-muted">{log.completion_tokens.toLocaleString()}</td>
                            <td className="py-2.5 text-right font-mono font-bold text-brand-primary">{log.total_tokens.toLocaleString()}</td>
                            <td className="py-2.5 text-right font-mono text-brand-primary">${Number(log.cost).toFixed(5)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-10 border border-dashed border-brand-border rounded-xl">
                    <Coins size={32} className="mx-auto text-brand-muted mb-2 opacity-50" />
                    <h5 className="text-xs font-bold text-brand-text mb-1">No AI Credit Logs Found</h5>
                    <p className="text-[10px] text-brand-muted max-w-sm mx-auto leading-relaxed">
                      There is currently no AI credit usage logged for this workspace. Generative insights generated via campaign proposals using DeepSeek LLM will show up here.
                    </p>
                  </div>
                )}
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

