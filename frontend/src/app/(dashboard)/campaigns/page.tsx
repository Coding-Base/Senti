'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
  PlusCircle, 
  Calendar, 
  DollarSign, 
  ArrowRight
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { Campaign } from '@/lib/types';

export default function CampaignsList() {
  const { activeWorkspace } = useAuthStore();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch campaigns
  useEffect(() => {
    async function loadCampaigns() {
      if (!activeWorkspace) return;
      try {
        setIsLoading(true);
        const data = await api.get<Campaign[]>('/campaigns/', {
          params: { workspace_id: activeWorkspace.id }
        });
        setCampaigns(data);
      } catch (err) {
        console.error('Failed to load campaigns:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadCampaigns();
  }, [activeWorkspace]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-text">
            Campaigns
          </h1>
          <p className="text-sm text-brand-muted mt-1">
            Manage your campaigns, track deliverables, and view sentiment audits.
          </p>
        </div>
        <Link href="/campaigns/new">
          <Button className="inline-flex items-center gap-2">
            <PlusCircle size={16} />
            Create Campaign
          </Button>
        </Link>
      </div>

      {/* Campaigns Listing */}
      {isLoading ? (
        <div className="text-center py-12 text-brand-muted">
          Loading campaigns...
        </div>
      ) : campaigns.length === 0 ? (
        <div className="text-center py-12 bg-brand-card border border-brand-border rounded-xl text-brand-muted">
          No campaigns found. Create your first campaign to begin tracking!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {campaigns.map((c) => (
            <Card key={c.id} hoverable className="space-y-6 flex flex-col justify-between">
              <div className="space-y-4">
                {/* Header & Status */}
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-brand-text truncate">
                      {c.name}
                    </h3>
                    <span className="text-xxs text-brand-primary font-bold uppercase tracking-wider">
                      Brand: {c.brand_name || 'Generic'}
                    </span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-xxs font-bold ${
                    c.status === 'ACTIVE' ? 'bg-brand-primary/10 text-brand-primary' :
                    c.status === 'COMPLETED' ? 'bg-blue-500/10 text-blue-500' :
                    c.status === 'DRAFT' ? 'bg-yellow-500/10 text-yellow-500' :
                    'bg-brand-border text-brand-muted'
                  }`}>
                    {c.status}
                  </span>
                </div>

                {/* Details list */}
                <div className="space-y-2 text-xs text-brand-muted">
                  <div className="flex items-center gap-2">
                    <Calendar size={14} className="text-brand-primary" />
                    <span>{c.start_date} to {c.end_date}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <DollarSign size={14} className="text-brand-primary" />
                    <span className="font-semibold text-brand-text">
                      Budget: ${Number(c.budget).toLocaleString()}
                    </span>
                  </div>
                  {c.goal && (
                    <div className="pt-2 border-t border-brand-border mt-2">
                      <p className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-1">
                        Campaign Goal
                      </p>
                      <p className="text-xxs leading-relaxed italic text-brand-text line-clamp-2">
                        {c.goal}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Link */}
              <div className="pt-4 border-t border-brand-border flex justify-end">
                <Link 
                  href={`/campaigns/${c.id}`} 
                  className="text-xs font-bold text-brand-primary hover:underline inline-flex items-center gap-1.5"
                >
                  Manage Deliverables <ArrowRight size={14} />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
