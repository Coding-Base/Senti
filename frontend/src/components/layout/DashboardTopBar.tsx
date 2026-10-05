'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  Search, 
  Bell, 
  Command
} from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { SentiLogo } from '@/components/brand/SentiLogo';

interface DashboardTopBarProps {
  onSearch?: (term: string) => void;
}

export const DashboardTopBar: React.FC<DashboardTopBarProps> = ({ onSearch }) => {
  const { user } = useAuthStore();
  const [searchTerm, setSearchTerm] = useState('');

  const displayName = [user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.username || user?.email?.split('@')[0] || 'Blessing Osimi';
  const avatarUrl = user?.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80';

  return (
    <header className="h-16 w-full bg-[var(--surface)]/95 border-b border-[var(--line)] px-6 flex items-center justify-between sticky top-0 z-50 backdrop-blur-md transition-colors">
      {/* Left: Brand Identity */}
      <div className="flex items-center gap-3 min-w-[240px]">
        <SentiLogo variant="with-subtitle" href="/dashboard" size={32} />
      </div>

      {/* Center: Search Bar with ⌘ K */}
      <div className="flex-1 max-w-xl mx-8">
        <div className="relative flex items-center">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--muted)]">
            <Search size={15} />
          </div>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              onSearch?.(e.target.value);
            }}
            placeholder="Search campaigns, clients, reports..."
            className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-full text-xs font-medium text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/15 transition-all shadow-inner"
            style={{ height: '38px', paddingLeft: '38px', paddingRight: '44px' }}
          />
          <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
            <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--muted)] bg-[var(--surface)] border border-[var(--line)] rounded">
              <Command size={10} /> K
            </kbd>
          </div>
        </div>
      </div>

      {/* Right Controls: Notifications, Theme Toggle, User Profile */}
      <div className="flex items-center gap-4">
        {/* Notification Bell */}
        <button 
          className="relative p-2 rounded-full text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--bg)] transition-colors cursor-pointer"
          title="Notifications"
          aria-label="Notifications"
        >
          <Bell size={17} />
          <span className="absolute top-1 right-1 w-4 h-4 bg-amber-500 text-[#070B12] text-[9px] font-black rounded-full flex items-center justify-center shadow-[0_0_8px_rgba(245,158,11,0.5)]">
            3
          </span>
        </button>

        {/* Theme Toggle */}
        <ThemeToggle />

        {/* User Profile Mini Badge */}
        <Link 
          href="/profile"
          className="flex items-center gap-3 pl-3 border-l border-[var(--line)] hover:opacity-85 transition-opacity cursor-pointer group"
          title="Manage Profile & Security"
        >
          <div className="w-8 h-8 rounded-full overflow-hidden ring-1 ring-[var(--line)] group-hover:ring-amber-500/50 bg-gradient-to-tr from-amber-500 to-orange-600 flex items-center justify-center shrink-0 transition-all">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img 
              src={avatarUrl} 
              alt={displayName} 
              className="w-full h-full object-cover" 
            />
          </div>
          <div className="flex flex-col text-left">
            <span className="text-[10px] text-[var(--muted)] font-medium leading-none">
              Good morning,
            </span>
            <span className="text-xs font-bold text-[var(--text)] group-hover:text-amber-500 mt-1 leading-none transition-colors">
              {displayName}
            </span>
          </div>
        </Link>
      </div>
    </header>
  );
};
