'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Search,
  Bell,
  Sun,
  Moon,
  CheckCircle,
  AlertTriangle,
  X,
  ExternalLink,
  Shield,
  Activity,
  Menu,
} from 'lucide-react';
import { useAdminAuthStore } from '@/stores/adminAuthStore';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { adminApi } from '@/lib/adminApi';
import { AdminNotification } from '@/lib/types';

export const AdminHeader: React.FC<{ onMenuClick?: () => void }> = ({ onMenuClick }) => {
  const pathname = usePathname();
  const { adminUser } = useAdminAuthStore();
  const { theme, toggleTheme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch notifications
  const loadNotifications = async () => {
    try {
      const res = await adminApi.get<{ unread_count: number; results: AdminNotification[] }>('/notifications/');
      setNotifications(res.results || []);
      setUnreadCount(res.unread_count || 0);
    } catch (e) {
      // Ignore background notification poll errors
    }
  };

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 30000); // 30s poll
    return () => clearInterval(interval);
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await adminApi.post('/notifications/', {});
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (e) {
      console.error(e);
    }
  };

  // Compute breadcrumb path
  const getBreadcrumbs = () => {
    const parts = pathname.split('/').filter(Boolean);
    if (parts.length === 0 || parts[0] !== 'admin') return ['Dashboard'];
    if (parts.length === 1) return ['Dashboard'];

    return parts.slice(1).map((part) =>
      part
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ')
    );
  };

  return (
    <header
      className={`h-16 px-3 sm:px-6 lg:px-8 flex items-center justify-between border-b sticky top-0 z-20 backdrop-blur-md transition-colors duration-200 ${
        isDark
          ? 'bg-[#151e27]/90 border-white/[0.08]'
          : 'bg-white/80 border-slate-200'
      }`}
    >
      {/* Left: Breadcrumbs & Global Search */}
      <div className="flex items-center gap-3 sm:gap-6 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          className="lg:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-500/20 text-slate-400 hover:bg-slate-500/10"
          aria-label="Open admin navigation menu"
        >
          <Menu size={18} />
        </button>
        <div className="flex items-center gap-1.5 sm:gap-2 text-xs font-bold text-slate-800 dark:text-slate-300 min-w-0 overflow-hidden">
          <Link href="/admin" className="shrink-0 hover:text-amber-600 dark:hover:text-amber-500 transition-colors">
            Ops Center
          </Link>
          {getBreadcrumbs().map((b, idx) => (
            <React.Fragment key={idx}>
              <span className="shrink-0 text-slate-400 dark:text-slate-600 font-semibold">/</span>
              <span className={`truncate ${idx === getBreadcrumbs().length - 1 ? (isDark ? 'text-white font-black' : 'text-slate-950 font-black') : 'text-slate-700 dark:text-slate-300 font-bold'}`}>
                {b}
              </span>
            </React.Fragment>
          ))}
        </div>

        {/* Global Search Bar */}
        <div className="relative hidden md:block w-72">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Global admin lookup... (Ctrl+K)"
            className={`w-full text-xs rounded-xl pl-8 pr-4 py-2 border transition-all focus:outline-none focus:border-amber-500/60 font-sans font-medium ${
              isDark
                ? 'bg-white/[0.03] border-white/[0.08] text-white placeholder-slate-500'
                : 'bg-slate-100 border-slate-300 text-slate-950 placeholder-slate-500'
            }`}
          />
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
        </div>
      </div>

      {/* Right Controls: Health Pill, Theme Toggle, Notification Bell */}
      <div className="flex items-center gap-2 sm:gap-4">
        {/* Live System Status Pill */}
        <Link href="/admin/system">
          <div
            className={`hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold border cursor-pointer hover:scale-105 transition-transform ${
              isDark
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                : 'bg-emerald-50 text-emerald-600 border-emerald-200'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            <span>Infra Online</span>
          </div>
        </Link>

        {/* Theme Toggler Button */}
        <button
          onClick={toggleTheme}
          className={`p-2 rounded-xl border transition-all cursor-pointer ${
            isDark
              ? 'bg-white/[0.03] border-white/[0.08] text-amber-400 hover:bg-white/[0.08]'
              : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
          }`}
          title={isDark ? 'Switch to Executive Light Theme' : 'Switch to Dark Obsidian Theme'}
        >
          {isDark ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        {/* Notifications Popover */}
        <div className="relative">
          <button
            onClick={() => setIsNotifOpen(!isNotifOpen)}
            className={`p-2 rounded-xl border relative transition-all cursor-pointer ${
              isDark
                ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
                : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
            }`}
            title="System Alert Center"
          >
            <Bell size={16} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-amber-500 text-slate-900 text-[9px] font-black flex items-center justify-center animate-pulse">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown Drawer */}
          {isNotifOpen && (
            <div
              className={`absolute right-0 mt-3 w-[calc(100vw-1.5rem)] max-w-80 sm:w-96 sm:max-w-none rounded-2xl shadow-2xl border p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-150 ${
                isDark
                  ? 'bg-[#1b2631] border-white/[0.12] text-slate-200 shadow-black/40'
                  : 'bg-white border-slate-200 text-slate-900 shadow-slate-300'
              }`}
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.06] mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black uppercase tracking-wider">Alert Center</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400">
                    {unreadCount} unread
                  </span>
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="text-[10px] font-bold text-amber-500 hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {notifications.length === 0 ? (
                  <div className="text-center py-8 text-xs text-slate-500">
                    <CheckCircle size={24} className="mx-auto mb-2 text-emerald-500 opacity-60" />
                    All platform systems operational. Zero active alerts.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-3 rounded-xl border text-xs space-y-1 transition-colors ${
                        n.is_read
                          ? isDark
                            ? 'bg-white/[0.01] border-white/[0.04] opacity-70'
                            : 'bg-slate-50 border-slate-100 opacity-70'
                          : isDark
                          ? 'bg-white/[0.04] border-white/[0.1]'
                          : 'bg-amber-50/50 border-amber-100'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded ${
                            n.severity === 'CRITICAL'
                              ? 'bg-amber-600/20 text-amber-400 border border-amber-500/30'
                              : n.severity === 'WARNING'
                              ? 'bg-amber-500/20 text-amber-400'
                              : 'bg-indigo-500/20 text-indigo-400'
                          }`}
                        >
                          {n.category.replace('_', ' ')}
                        </span>
                        <span className="text-[9px] text-slate-500">
                          {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="font-bold text-xs">{n.title}</p>
                      <p className="text-[11px] text-slate-400 leading-relaxed">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
