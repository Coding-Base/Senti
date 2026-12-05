'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  Menu,
  Search,
  X,
  CheckCheck,
  Layers,
  Users,
  FileText,
  TrendingUp,
  Sparkles,
  Clock,
  ExternalLink,
  ChevronRight,
  Sliders,
  Coins,
} from 'lucide-react';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Pill, cx } from '@/components/ui/kit';
import { useNotifications, useDebouncedGlobalSearch } from '@/hooks/queries/useNotifications';
import { useWallet } from '@/hooks/queries/useBilling';
import { useMarkNotificationRead } from '@/hooks/mutations/useAuthMutations';
import { useAuthStore } from '@/stores/authStore';
import { SearchResultItem, NotificationItem } from '@/lib/types';

interface DashboardTopBarProps {
  onSearch?: (term: string) => void;
  onMenuClick?: () => void;
}

export const DashboardTopBar: React.FC<DashboardTopBarProps> = ({ onSearch, onMenuClick }) => {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Notification state
  const [isNotifOpen, setIsNotifOpen] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const notifContainerRef = useRef<HTMLDivElement>(null);

  const activeWorkspaceId = useAuthStore((s) => s.activeWorkspaceId);
  const { data: walletData } = useWallet();

  // Declarative Notifications (Zero useEffect)
  const { data: notifData } = useNotifications();
  const notifications: NotificationItem[] = notifData?.results || [];
  const unreadCount = notifData?.unread_count ?? notifications.filter((n) => !n.read).length;
  const markReadMutation = useMarkNotificationRead();

  // Declarative Search (Zero useEffect network calls)
  const { data: searchResults = [], isSearching } = useDebouncedGlobalSearch(searchTerm, activeWorkspaceId);

  // Global Ctrl/Cmd + K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setIsSearchOpen(true);
      }
      if (e.key === 'Escape') {
        setIsSearchOpen(false);
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Click outside listeners
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setIsSearchOpen(false);
      }
      if (notifContainerRef.current && !notifContainerRef.current.contains(event.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markAllAsRead = () => {
    const all_ids = notifications.map((n) => n.id);
    markReadMutation.mutate({ all_ids });
  };

  const clearNotification = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    markReadMutation.mutate({ id });
  };

  const handleSelectResult = (url: string) => {
    setIsSearchOpen(false);
    setSearchTerm('');
    router.push(url);
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--surface)_92%,transparent)] px-4 backdrop-blur-md sm:px-6 lg:px-8">
      {/* Mobile menu trigger */}
      <button
        type="button"
        onClick={onMenuClick}
        aria-label="Open navigation menu"
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--line)] text-[var(--muted)] hover:bg-[var(--surface-hover)] lg:hidden"
      >
        <Menu size={18} />
      </button>

      {/* Central Global Search */}
      <div ref={searchContainerRef} className="relative hidden w-full max-w-md sm:block">
        <label className="relative flex h-10 w-full items-center">
          <Search size={16} className="pointer-events-none absolute left-3.5 text-[var(--muted)]" />
          <input
            ref={inputRef}
            type="text"
            value={searchTerm}
            onFocus={() => setIsSearchOpen(true)}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setIsSearchOpen(true);
              onSearch?.(e.target.value);
            }}
            placeholder="Search campaigns, creators, reports…"
            aria-label="Global search"
            className="h-10 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] pl-10 pr-20 text-sm text-[var(--text)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--accent)]"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
              }}
              className="absolute right-12 text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
          <kbd className="pointer-events-none absolute right-3 rounded-md border border-[var(--line)] px-1.5 text-[11px] font-medium text-[var(--muted)]">
            Ctrl K
          </kbd>
        </label>

        {/* Search Results Dropdown */}
        {isSearchOpen && (
          <div className="absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-lg animate-in fade-in-50 slide-in-from-top-1">
            {searchTerm.trim() ? (
              <div className="max-h-80 overflow-y-auto p-2">
                {isSearching ? (
                  <div className="py-6 text-center text-xs text-[var(--muted)]">Searching database…</div>
                ) : searchResults.length > 0 ? (
                  <div className="space-y-1">
                    {searchResults.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectResult(item.url)}
                        className="flex w-full items-center justify-between gap-3 rounded-xl p-2.5 text-left text-sm transition-colors hover:bg-[var(--surface-hover)] cursor-pointer"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-hover)] text-[var(--muted)]">
                            {item.type === 'campaign' ? <Layers size={15} /> : <Users size={15} />}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[var(--text)]">{item.title}</p>
                            <p className="truncate text-xs text-[var(--muted)]">{item.subtitle}</p>
                          </div>
                        </div>
                        {item.badge && (
                          <Pill tone={item.type === 'influencer' ? 'accent' : 'muted'} className="shrink-0 text-xs">
                            {item.badge}
                          </Pill>
                        )}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="py-6 text-center text-xs text-[var(--muted)]">
                    No matching campaigns or creators found for &ldquo;{searchTerm}&rdquo;
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3">
                <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Quick Links
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSelectResult('/campaigns')}
                    className="flex items-center gap-2 rounded-xl p-2 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] cursor-pointer"
                  >
                    <Layers size={14} className="text-[var(--accent)]" /> Campaigns
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectResult('/influencers')}
                    className="flex items-center gap-2 rounded-xl p-2 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] cursor-pointer"
                  >
                    <Users size={14} className="text-[var(--pos)]" /> Creator Roster
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectResult('/analytics')}
                    className="flex items-center gap-2 rounded-xl p-2 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] cursor-pointer"
                  >
                    <TrendingUp size={14} className="text-[var(--neu)]" /> Analytics
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectResult('/reports')}
                    className="flex items-center gap-2 rounded-xl p-2 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] cursor-pointer"
                  >
                    <FileText size={14} className="text-[var(--warn)]" /> Reports & PDF
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right controls */}
      <div className="ml-auto flex items-center gap-2.5">
        <Link
          href="/billing"
          title="Credit Balance & Top-Up"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-hover)]"
        >
          <Coins size={14} className="text-amber-500" />
          <span className="font-mono">
            {walletData ? walletData.credit_balance.toLocaleString() : '—'}
          </span>
          <span className="hidden sm:inline text-[var(--muted)] font-semibold">cr</span>
        </Link>
        <ThemeToggle />

        {/* Notifications Popover */}
        <div ref={notifContainerRef} className="relative">
          <button
            type="button"
            onClick={() => setIsNotifOpen((prev) => !prev)}
            title="Notifications"
            aria-label="Notifications"
            className={cx(
              'relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)] cursor-pointer',
              isNotifOpen && 'border-[var(--accent)] bg-[var(--surface-hover)] text-[var(--text)]'
            )}
          >
            <Bell size={17} />
            {unreadCount > 0 && (
              <span className="absolute right-2 top-2 flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--accent)] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--accent)]" />
              </span>
            )}
          </button>

          {isNotifOpen && (
            <div className="absolute right-0 top-12 z-50 w-[calc(100vw-2rem)] max-w-80 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-lg animate-in fade-in-50 slide-in-from-top-1 sm:w-96 sm:max-w-none">
              <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-[var(--text)]">Notifications</h3>
                  {unreadCount > 0 && (
                    <Pill tone="accent" className="text-[11px] px-1.5 py-0.5">
                      {unreadCount} new
                    </Pill>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllAsRead}
                    className="flex items-center gap-1 text-xs text-[var(--muted)] transition-colors hover:text-[var(--text)] cursor-pointer"
                  >
                    <CheckCheck size={13} /> Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 divide-y divide-[var(--line)] overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[var(--muted)]">
                    All caught up! Zero unread notifications.
                  </div>
                ) : (
                  notifications.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (!item.read) {
                          markReadMutation.mutate({ id: item.id });
                        }
                        if (item.url) {
                          setIsNotifOpen(false);
                          router.push(item.url);
                        }
                      }}
                      className={cx(
                        'group flex items-start justify-between gap-3 p-3.5 transition-colors hover:bg-[var(--surface-hover)]',
                        item.url && 'cursor-pointer',
                        !item.read && 'bg-[color-mix(in_srgb,var(--accent)_4%,transparent)]'
                      )}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={cx(
                              'h-1.5 w-1.5 shrink-0 rounded-full',
                              item.type === 'success' ? 'bg-[var(--pos)]' : item.type === 'alert' ? 'bg-[var(--neg)]' : 'bg-[var(--accent)]'
                            )}
                          />
                          <p className="truncate text-xs font-semibold text-[var(--text)]">{item.title}</p>
                          <span className="ml-auto text-[10px] text-[var(--muted)]">{item.time}</span>
                        </div>
                        <p className="text-xs leading-relaxed text-[var(--muted)]">{item.message}</p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => clearNotification(item.id, e)}
                        title="Dismiss"
                        className="text-[var(--muted)] opacity-0 transition-opacity hover:text-[var(--text)] group-hover:opacity-100 cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="border-t border-[var(--line)] bg-[var(--surface-hover)] p-2 text-center">
                <Link
                  href="/analytics"
                  onClick={() => setIsNotifOpen(false)}
                  className="text-xs font-medium text-[var(--accent-text)] hover:underline"
                >
                  View live system activity →
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
