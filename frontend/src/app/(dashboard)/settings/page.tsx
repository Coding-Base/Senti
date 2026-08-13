'use client';

import React, { useState, useEffect } from 'react';
import { Shield, Sparkles, Activity, Check } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';

export default function SettingsPage() {
  const { activeWorkspace, fetchUserAndWorkspaces } = useAuthStore();
  const [useLlm, setUseLlm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (activeWorkspace) {
      setUseLlm(!!activeWorkspace.use_llm_sentiment_analysis);
    }
  }, [activeWorkspace]);

  const handleToggle = async (checked: boolean) => {
    if (!activeWorkspace) return;
    setUseLlm(checked);
    setIsSaving(true);
    setSaveSuccess(false);
    try {
      await api.patch(`/auth/workspaces/${activeWorkspace.id}/`, {
        use_llm_sentiment_analysis: checked,
      });
      // Refresh user and workspaces in global state
      await fetchUserAndWorkspaces();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to update workspace settings:', err);
      alert('Failed to save settings. Please try again.');
      // Revert local state
      setUseLlm(!checked);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-16">
      {/* Header */}
      <div className="border-b border-brand-border pb-6">
        <h1 className="text-3xl font-black text-brand-text tracking-tight">
          Workspace Settings
        </h1>
        <p className="text-sm text-brand-muted font-semibold mt-1.5">
          Configure model parameters, sentiment engines, and defaults for "{activeWorkspace?.name || 'Your Workspace'}".
        </p>
      </div>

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
              onClick={() => handleToggle(false)}
              className={`p-5 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between h-[150px] relative ${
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
              onClick={() => handleToggle(true)}
              className={`p-5 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between h-[150px] relative ${
                useLlm
                  ? 'border-purple-500 bg-purple-500/5 shadow-[0_0_20px_rgba(168,85,247,0.1)]'
                  : 'border-brand-border bg-brand-bg/50 hover:bg-brand-bg'
              }`}
            >
              <div className="flex justify-between items-start">
                <span className="text-xs font-black text-brand-text uppercase tracking-wider flex items-center gap-1">
                  AI Empowered (DeepSeek LLM) <Sparkles size={12} className="text-purple-400 fill-purple-400/20" />
                </span>
                {useLlm && (
                  <span className="bg-purple-500 text-white p-1 rounded-full">
                    <Check size={12} strokeWidth={3} />
                  </span>
                )}
              </div>
              <p className="text-xxs text-brand-muted leading-relaxed font-semibold">
                Empowers proposal builder with generative AI. Analyzes organic comments to extract drivers of Senti Scores, predictions, and highlights representative opinions.
              </p>
              <span className="text-xxs font-bold text-purple-400">DeepSeek-Chat integration</span>
            </div>
          </div>

          {/* Success / Saving Alerts */}
          <div className="flex items-center justify-between pt-4 border-t border-brand-border/60">
            <span className="text-xxs font-bold text-brand-muted">
              {isSaving ? 'Saving preferences...' : saveSuccess ? 'Settings saved successfully!' : 'Select an engine to update immediately.'}
            </span>
            {saveSuccess && (
              <span className="text-xs font-extrabold text-emerald-400 flex items-center gap-1.5">
                <Check size={14} /> Preference Saved
              </span>
            )}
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
    </div>
  );
}
