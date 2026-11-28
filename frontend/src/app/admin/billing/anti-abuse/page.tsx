'use client';

import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  Mail,
  Globe,
  Plus,
  Trash2,
  RefreshCw,
  Power,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAdminAuthStore } from '@/stores/adminAuthStore';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import {
  useAdminBlockedDomains,
  useAdminIPBlacklist,
} from '@/hooks/queries/useAdminBilling';
import {
  useCreateBlockedDomain,
  useCreateIPBan,
  useDeleteBlockedDomain,
  useDeleteIPBan,
  useToggleIPBan,
} from '@/hooks/mutations/useAdminBillingMutations';

export default function AdminAntiAbusePage() {
  const { adminUser } = useAdminAuthStore();
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';
  const isSuperAdmin =
    adminUser?.admin_role === 'SUPER_ADMIN' || Boolean(adminUser?.is_superuser);

  const [domainSearch, setDomainSearch] = useState('');
  const [debouncedDomainSearch, setDebouncedDomainSearch] = useState('');
  const [domainPage, setDomainPage] = useState(1);

  const [ipSearch, setIpSearch] = useState('');
  const [debouncedIpSearch, setDebouncedIpSearch] = useState('');
  const [ipPage, setIpPage] = useState(1);

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [domainModalError, setDomainModalError] = useState('');
  const [ipModalError, setIpModalError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedDomainSearch(domainSearch.trim());
      setDomainPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [domainSearch]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedIpSearch(ipSearch.trim());
      setIpPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [ipSearch]);

  const {
    data: domainsData,
    isLoading: domainsLoading,
    isError: domainsError,
    refetch: refetchDomains,
  } = useAdminBlockedDomains({
    page: domainPage,
    search: debouncedDomainSearch || undefined,
  });

  const {
    data: ipData,
    isLoading: ipLoading,
    isError: ipError,
    refetch: refetchIps,
  } = useAdminIPBlacklist({
    page: ipPage,
    search: debouncedIpSearch || undefined,
  });

  const createDomain = useCreateBlockedDomain();
  const deleteDomain = useDeleteBlockedDomain();
  const createIPBan = useCreateIPBan();
  const toggleIPBan = useToggleIPBan();
  const deleteIPBan = useDeleteIPBan();

  const [isDomainModalOpen, setIsDomainModalOpen] = useState(false);
  const [domainForm, setDomainForm] = useState({ domain: '', reason: 'Disposable email provider' });

  const [isIPModalOpen, setIsIPModalOpen] = useState(false);
  const [ipForm, setIpForm] = useState({ ip_address: '', cidr_range: '', reason: '', expires_at: '' });

  const openDomainModal = () => {
    setDomainModalError('');
    setDomainForm({ domain: '', reason: 'Disposable email provider' });
    setIsDomainModalOpen(true);
  };

  const openIPModal = () => {
    setIpModalError('');
    setIpForm({ ip_address: '', cidr_range: '', reason: '', expires_at: '' });
    setIsIPModalOpen(true);
  };

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    setDomainModalError('');
    setFeedback(null);
    try {
      await createDomain.mutateAsync(domainForm);
      setIsDomainModalOpen(false);
      setFeedback({ type: 'ok', text: `Blocked email domain "${domainForm.domain}".` });
    } catch (err: any) {
      setDomainModalError(err?.message || 'Failed to add blocked domain.');
    }
  };

  const handleDeleteDomain = async (id: number, domain: string) => {
    if (!window.confirm(`Remove block for email domain "${domain}"?`)) return;
    setFeedback(null);
    try {
      await deleteDomain.mutateAsync(id);
      setFeedback({ type: 'ok', text: `Unblocked domain "${domain}".` });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to unblock domain.' });
    }
  };

  const handleAddIPBan = async (e: React.FormEvent) => {
    e.preventDefault();
    setIpModalError('');
    setFeedback(null);
    try {
      await createIPBan.mutateAsync({
        ip_address: ipForm.ip_address.trim(),
        cidr_range: ipForm.cidr_range.trim() || undefined,
        reason: ipForm.reason.trim(),
        is_active: true,
        expires_at: ipForm.expires_at ? new Date(ipForm.expires_at).toISOString() : null,
      });
      setIsIPModalOpen(false);
      setFeedback({ type: 'ok', text: 'IP ban saved and synced to Redis edge middleware.' });
    } catch (err: any) {
      setIpModalError(err?.message || 'Failed to create IP ban.');
    }
  };

  const handleToggleIPBan = async (id: number, currentActive: boolean) => {
    setFeedback(null);
    try {
      await toggleIPBan.mutateAsync({ id, is_active: !currentActive });
      setFeedback({
        type: 'ok',
        text: `IP ban ${!currentActive ? 'activated' : 'paused'} and synced to Redis.`,
      });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to update IP ban.' });
    }
  };

  const handleDeleteIPBan = async (id: number, label: string) => {
    if (!window.confirm(`Permanently delete IP ban "${label}"?`)) return;
    setFeedback(null);
    try {
      await deleteIPBan.mutateAsync(id);
      setFeedback({ type: 'ok', text: `Removed IP ban for ${label}.` });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to delete IP ban.' });
    }
  };

  const cardSurface = isDark
    ? 'bg-[#0D0F16] border-white/[0.08]'
    : 'bg-white border-slate-200 shadow-xs';

  const domainTotalPages = domainsData?.total_pages ?? 1;
  const ipTotalPages = ipData?.total_pages ?? 1;

  return (
    <div className="space-y-8 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5 border-slate-200 dark:border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
            <ShieldAlert className="text-rose-500" size={24} /> Anti-Abuse & Edge Protection
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold mt-1">
            Manage disposable/temporary email domain blocks and Redis-enforced IP/CIDR blacklists.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            refetchDomains();
            refetchIps();
          }}
          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
            isDark
              ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <RefreshCw size={13} className={domainsLoading || ipLoading ? 'animate-spin text-amber-500' : ''} />
          <span>Refresh Rules</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold border ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Blocked Email Domains */}
        <div className={`rounded-2xl border overflow-hidden flex flex-col ${cardSurface}`}>
          <div className="p-4 border-b border-slate-200 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Mail size={16} className="text-amber-500" />
              <h2 className="text-sm font-extrabold">
                Blocked Email Domains ({domainsData?.count ?? 0})
              </h2>
            </div>
            {isSuperAdmin && (
              <Button onClick={openDomainModal} className="text-xs px-3 py-1.5 flex items-center gap-1">
                <Plus size={12} /> Block Domain
              </Button>
            )}
          </div>

          <div className="p-3 border-b border-slate-100 dark:border-white/[0.05]">
            <input
              type="text"
              value={domainSearch}
              onChange={(e) => setDomainSearch(e.target.value)}
              placeholder="Filter blocked domains..."
              className="w-full rounded-xl border border-slate-200 dark:border-white/[0.1] bg-transparent px-3 py-1.5 text-xs"
            />
          </div>

          <div className="divide-y divide-slate-100 dark:divide-white/[0.05] flex-1 max-h-[460px] overflow-y-auto">
            {domainsLoading ? (
              <p className="py-8 text-center text-xs text-slate-500">Loading blocked domains...</p>
            ) : domainsError ? (
              <p className="py-8 text-center text-xs text-rose-400">Failed to load blocked domains.</p>
            ) : (domainsData?.results || []).length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500 italic">
                No custom blocked domains matched (built-in disposable-email-domains list remains active).
              </p>
            ) : (
              (domainsData?.results || []).map((item) => (
                <div key={item.id} className="px-4 py-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white">{item.domain}</div>
                    <div className="text-[10px] text-slate-500">
                      {item.reason} {item.added_by_email ? `• by ${item.added_by_email}` : ''}
                    </div>
                  </div>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      disabled={deleteDomain.isPending}
                      onClick={() => handleDeleteDomain(item.id, item.domain)}
                      className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                      title="Unblock Domain"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          {domainTotalPages > 1 && (
            <div className="px-4 py-2.5 border-t border-slate-200 dark:border-white/[0.06] flex items-center justify-between text-xs text-slate-500">
              <span>
                Page {domainPage} of {domainTotalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={domainPage <= 1}
                  onClick={() => setDomainPage((p) => Math.max(1, p - 1))}
                  className="p-1 rounded border border-slate-200 dark:border-white/[0.08] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft size={13} />
                </button>
                <button
                  type="button"
                  disabled={domainPage >= domainTotalPages}
                  onClick={() => setDomainPage((p) => Math.min(domainTotalPages, p + 1))}
                  className="p-1 rounded border border-slate-200 dark:border-white/[0.08] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* IP / CIDR Blacklist */}
        <div className={`rounded-2xl border overflow-hidden flex flex-col ${cardSurface}`}>
          <div className="p-4 border-b border-slate-200 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe size={16} className="text-rose-500" />
              <h2 className="text-sm font-extrabold">
                IP & CIDR Blacklist ({ipData?.count ?? 0})
              </h2>
            </div>
            {isSuperAdmin && (
              <Button onClick={openIPModal} className="text-xs px-3 py-1.5 flex items-center gap-1">
                <Plus size={12} /> Ban IP / CIDR
              </Button>
            )}
          </div>

          <div className="p-3 border-b border-slate-100 dark:border-white/[0.05]">
            <input
              type="text"
              value={ipSearch}
              onChange={(e) => setIpSearch(e.target.value)}
              placeholder="Search IP, CIDR, or reason..."
              className="w-full rounded-xl border border-slate-200 dark:border-white/[0.1] bg-transparent px-3 py-1.5 text-xs"
            />
          </div>

          <div className="divide-y divide-slate-100 dark:divide-white/[0.05] flex-1 max-h-[460px] overflow-y-auto">
            {ipLoading ? (
              <p className="py-8 text-center text-xs text-slate-500">Loading IP blacklist...</p>
            ) : ipError ? (
              <p className="py-8 text-center text-xs text-rose-400">Failed to load IP blacklist.</p>
            ) : (ipData?.results || []).length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500 italic">
                No IP blacklist entries matched.
              </p>
            ) : (
              (ipData?.results || []).map((entry) => {
                const label = entry.cidr_range || entry.ip_address;
                return (
                  <div key={entry.id} className="px-4 py-3 flex items-center justify-between text-xs gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-900 dark:text-white">{label}</span>
                        <span
                          className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                            entry.is_active && !entry.is_expired
                              ? 'bg-rose-500/15 text-rose-400'
                              : 'bg-slate-500/20 text-slate-400'
                          }`}
                        >
                          {entry.is_expired ? 'Expired' : entry.is_active ? 'Blocked' : 'Paused'}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {entry.reason || 'No reason specified'}
                        {entry.expires_at ? ` • Expires ${new Date(entry.expires_at).toLocaleString()}` : ' • Permanent'}
                      </div>
                    </div>

                    {isSuperAdmin && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={toggleIPBan.isPending}
                          onClick={() => handleToggleIPBan(entry.id, entry.is_active)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-white/[0.08] text-slate-400 hover:text-amber-400 cursor-pointer disabled:opacity-50"
                          title={entry.is_active ? 'Pause Ban' : 'Activate Ban'}
                        >
                          <Power size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={deleteIPBan.isPending}
                          onClick={() => handleDeleteIPBan(entry.id, label)}
                          className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                          title="Delete Ban"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {ipTotalPages > 1 && (
            <div className="px-4 py-2.5 border-t border-slate-200 dark:border-white/[0.06] flex items-center justify-between text-xs text-slate-500">
              <span>
                Page {ipPage} of {ipTotalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={ipPage <= 1}
                  onClick={() => setIpPage((p) => Math.max(1, p - 1))}
                  className="p-1 rounded border border-slate-200 dark:border-white/[0.08] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft size={13} />
                </button>
                <button
                  type="button"
                  disabled={ipPage >= ipTotalPages}
                  onClick={() => setIpPage((p) => Math.min(ipTotalPages, p + 1))}
                  className="p-1 rounded border border-slate-200 dark:border-white/[0.08] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal
        isOpen={isDomainModalOpen}
        onClose={() => setIsDomainModalOpen(false)}
        title="Block Disposable Email Domain"
      >
        <form onSubmit={handleAddDomain} className="space-y-3 text-xs font-sans">
          {domainModalError && (
            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 font-semibold">
              {domainModalError}
            </div>
          )}
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Domain</label>
            <input
              required
              placeholder="e.g., throwawaymail.xyz"
              value={domainForm.domain}
              onChange={(e) => setDomainForm({ ...domainForm, domain: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Reason</label>
            <input
              value={domainForm.reason}
              onChange={(e) => setDomainForm({ ...domainForm, reason: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setIsDomainModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createDomain.isPending}>
              Add Domain Block
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isIPModalOpen}
        onClose={() => setIsIPModalOpen(false)}
        title="Blacklist IP Address or CIDR Range"
      >
        <form onSubmit={handleAddIPBan} className="space-y-3 text-xs font-sans">
          {ipModalError && (
            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 font-semibold">
              {ipModalError}
            </div>
          )}
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">IP Address</label>
            <input
              required
              placeholder="198.51.100.42"
              value={ipForm.ip_address}
              onChange={(e) => setIpForm({ ...ipForm, ip_address: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Optional CIDR Range (min /8 IPv4, /32 IPv6)
            </label>
            <input
              placeholder="198.51.100.0/24"
              value={ipForm.cidr_range}
              onChange={(e) => setIpForm({ ...ipForm, cidr_range: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Expiration (leave empty for permanent)
            </label>
            <input
              type="datetime-local"
              value={ipForm.expires_at}
              onChange={(e) => setIpForm({ ...ipForm, expires_at: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Reason</label>
            <input
              placeholder="Automated trial abuse / botnet"
              value={ipForm.reason}
              onChange={(e) => setIpForm({ ...ipForm, reason: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setIsIPModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createIPBan.isPending}>
              Block IP & Sync Redis
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
