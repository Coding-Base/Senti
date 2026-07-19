'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { api } from '@/lib/api';
import { Influencer, Brand } from '@/lib/types';

export default function CreateCampaign() {
  const router = useRouter();
  const { activeWorkspace } = useAuthStore();
  const { brands } = useWorkspaceStore();

  const [name, setName] = useState('');
  const [selectedBrandId, setSelectedBrandId] = useState('');
  const [budget, setBudget] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [goal, setGoal] = useState('');
  const [status, setStatus] = useState<'DRAFT' | 'ACTIVE'>('DRAFT');

  // Multi-influencer assignment states
  const [roster, setRoster] = useState<Influencer[]>([]);
  const [selectedCreators, setSelectedCreators] = useState<{ influencer_id: number; name: string; fee: string }[]>([]);
  const [creatorSelectId, setCreatorSelectId] = useState('');
  const [creatorSelectFee, setCreatorSelectFee] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Load roster for assignments
  useEffect(() => {
    async function loadRoster() {
      if (!activeWorkspace) return;
      try {
        const data = await api.get<Influencer[]>('/influencers/', {
          params: { workspace_id: activeWorkspace.id }
        });
        setRoster(data);
      } catch (err) {
        console.error('Failed to load roster:', err);
      }
    }
    loadRoster();
  }, [activeWorkspace]);

  // Pre-select first brand if available
  useEffect(() => {
    if (brands.length > 0 && !selectedBrandId) {
      setSelectedBrandId(String(brands[0].id));
    }
  }, [brands]);

  // Creator selection list helpers
  const handleAddCreator = () => {
    if (!creatorSelectId) return;
    const target = roster.find(i => i.id === Number(creatorSelectId));
    if (!target) return;

    // Check if already added
    if (selectedCreators.some(c => c.influencer_id === target.id)) return;

    setSelectedCreators([
      ...selectedCreators,
      {
        influencer_id: target.id,
        name: target.display_name,
        fee: creatorSelectFee || '0.00'
      }
    ]);

    setCreatorSelectId('');
    setCreatorSelectFee('');
  };

  const handleRemoveCreator = (id: number) => {
    setSelectedCreators(selectedCreators.filter(c => c.influencer_id !== id));
  };

  // Submit handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || !selectedBrandId) {
      setErrorMsg('Workspace or Brand client selection is missing.');
      return;
    }

    setIsLoading(true);
    setErrorMsg('');

    try {
      await api.post('/campaigns/', {
        workspace: activeWorkspace.id,
        name,
        brand: Number(selectedBrandId),
        budget: Number(budget),
        start_date: startDate,
        end_date: endDate,
        goal,
        status,
        influencers: selectedCreators.map(c => ({
          influencer_id: c.influencer_id,
          fee: Number(c.fee)
        }))
      });

      router.push('/campaigns');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create campaign. Please check dates and values.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Back Header */}
      <div>
        <Link 
          href="/campaigns" 
          className="text-xs font-bold text-brand-muted hover:text-brand-text inline-flex items-center gap-1 mb-3"
        >
          <ChevronLeft size={16} /> Back to Campaigns
        </Link>
        <h1 className="text-2xl font-bold text-brand-text">Create Campaign</h1>
      </div>

      {errorMsg && (
        <div className="bg-sentiment-neg/10 border border-sentiment-neg/30 text-sentiment-neg text-xs font-semibold px-4 py-3 rounded-lg">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main form details */}
        <Card className="lg:col-span-2 space-y-4">
          <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider text-brand-muted">
            Campaign Setup Details
          </h3>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
                Campaign Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Summer Launch Promo 2026"
                className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
                  Brand Client
                </label>
                <select
                  value={selectedBrandId}
                  onChange={(e) => setSelectedBrandId(e.target.value)}
                  className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary"
                >
                  {brands.length === 0 ? (
                    <option value="">No brands available</option>
                  ) : (
                    brands.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
                  Total Budget ($)
                </label>
                <input
                  type="number"
                  required
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  placeholder="5000"
                  className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
                Campaign Goal / Description
              </label>
              <textarea
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Brief description of deliverables, targets, and goals..."
                rows={4}
                className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary resize-none"
              />
            </div>
          </div>
        </Card>

        {/* Sidebar: assignments */}
        <div className="space-y-6">
          {/* Status & Submit */}
          <Card className="space-y-4">
            <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider text-brand-muted">
              Publish Settings
            </h3>
            
            <div>
              <label className="text-xs font-bold text-brand-muted uppercase block mb-1">
                Status on Creation
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full bg-brand-bg border border-brand-border text-brand-text text-sm rounded-lg px-4 py-2 focus:outline-none focus:border-brand-primary"
              >
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active (Start Ingesting)</option>
              </select>
            </div>

            <Button
              type="submit"
              isLoading={isLoading}
              className="w-full py-2.5 text-sm font-bold mt-2"
            >
              Create Campaign
            </Button>
          </Card>

          {/* Creators allocation */}
          <Card className="space-y-4">
            <h3 className="text-sm font-bold text-brand-text uppercase tracking-wider text-brand-muted">
              Assign Creators & Fees
            </h3>

            {/* Select Input */}
            <div className="space-y-3">
              <div>
                <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-1">
                  Select Creator
                </label>
                <select
                  value={creatorSelectId}
                  onChange={(e) => setCreatorSelectId(e.target.value)}
                  className="w-full bg-brand-bg border border-brand-border text-brand-text text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-brand-primary"
                >
                  <option value="">Choose creator...</option>
                  {roster.map(r => (
                    <option key={r.id} value={r.id}>{r.display_name}</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-1">
                    Allocation Fee ($)
                  </label>
                  <input
                    type="number"
                    value={creatorSelectFee}
                    onChange={(e) => setCreatorSelectFee(e.target.value)}
                    placeholder="500"
                    className="w-full bg-brand-bg border border-brand-border text-brand-text text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-brand-primary"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddCreator}
                  className="px-4 bg-brand-border hover:bg-brand-primary hover:text-brand-bg rounded-lg text-xs font-bold transition-all border border-brand-border mt-5"
                >
                  Add
                </button>
              </div>
            </div>

            {/* Selected items list */}
            {selectedCreators.length > 0 && (
              <div className="pt-2 border-t border-brand-border space-y-2">
                <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-1">
                  Assigned Creators
                </label>
                <div className="space-y-2">
                  {selectedCreators.map(c => (
                    <div 
                      key={c.influencer_id} 
                      className="flex items-center justify-between text-xs p-2 bg-brand-bg border border-brand-border rounded-lg"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-brand-text truncate">{c.name}</div>
                        <div className="text-xxs text-brand-muted">Fee: ${c.fee}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveCreator(c.influencer_id)}
                        className="text-sentiment-neg hover:underline text-xxs font-bold"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </div>
      </form>
    </div>
  );
}
