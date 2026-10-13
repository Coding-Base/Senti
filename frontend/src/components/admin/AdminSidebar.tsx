'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Building,
  Layers,
  Sparkles,
  FileText,
  Activity,
  Cpu,
  AlertTriangle,
  Clock,
  Database,
  Sliders,
  ShieldCheck,
  LogOut,
  Flame,
  ShieldAlert,
  Terminal,
  DollarSign,
} from 'lucide-react';
import { useAdminAuthStore } from '@/stores/adminAuthStore';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { SentiMark } from '@/components/brand/SentiLogo';

interface NavLinkItem {
  name: string;
  path: string;
  icon: any;
  exact?: boolean;
  roles?: string[];
}

interface NavSection {
  title: string;
  roles?: string[];
  links: NavLinkItem[];
}

export const AdminSidebar: React.FC = () => {
  const pathname = usePathname();
  const { adminUser, logout } = useAdminAuthStore();
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const role = adminUser?.admin_role || 'SUPPORT';

  // Navigation structure with role gate
  const navSections: NavSection[] = [
    {
      title: 'COMMAND CENTER',
      links: [
        { name: 'Dashboard', path: '/admin', icon: LayoutDashboard, exact: true },
      ],
    },
    {
      title: 'CONTENT MANAGEMENT',
      links: [
        { name: 'Users', path: '/admin/users', icon: Users },
        { name: 'Workspaces', path: '/admin/workspaces', icon: Building },
        { name: 'Campaigns', path: '/admin/campaigns', icon: Layers },
        { name: 'Influencer Roster', path: '/admin/influencers', icon: Sparkles },
        { name: 'Reports Archive', path: '/admin/reports', icon: FileText },
      ],
    },
    {
      title: 'DEVELOPER TOOLS',
      roles: ['SUPER_ADMIN', 'DEVELOPER'],
      links: [
        { name: 'System Health', path: '/admin/system', icon: Activity, exact: true },
        { name: 'Celery & Metrics', path: '/admin/system/metrics', icon: Terminal },
        { name: 'API Spend & Usage', path: '/admin/system/api-spend', icon: DollarSign },
        { name: 'Scraper Jobs', path: '/admin/system/scraper-jobs', icon: Cpu },
        { name: 'Error Queue', path: '/admin/system/error-queue', icon: AlertTriangle },
        { name: 'Polling Schedules', path: '/admin/system/polling', icon: Clock },
        { name: 'Database Stats', path: '/admin/system/db-stats', icon: Database },
      ],
    },
    {
      title: 'CONFIGURATION & AUDIT',
      links: [
        { name: 'System Config', path: '/admin/config', icon: Sliders, roles: ['SUPER_ADMIN'] },
        { name: 'Audit Trail', path: '/admin/audit-logs', icon: ShieldCheck, roles: ['SUPER_ADMIN', 'DEVELOPER'] },
      ],
    },
  ];

  const getRoleBadgeClasses = () => {
    switch (role) {
      case 'SUPER_ADMIN':
        return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
      case 'DEVELOPER':
        return 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30';
      default:
        return 'bg-sky-500/15 text-sky-400 border-sky-500/30';
    }
  };

  return (
    <aside
      className={`w-64 flex flex-col h-screen fixed left-0 top-0 z-30 transition-colors duration-200 border-r ${
        isDark
          ? 'bg-[#08090D] border-white/[0.08] text-slate-200'
          : 'bg-white border-slate-200 text-slate-800'
      }`}
    >
      {/* Brand Header */}
      <div className={`p-5 border-b flex items-center justify-between ${
        isDark ? 'border-white/[0.08]' : 'border-slate-200'
      }`}>
        <Link href="/admin" className="flex items-center gap-3 group">
          <SentiMark size={32} className="group-hover:scale-105 transition-transform" />
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-black tracking-tight font-sans">Senti</span>
              <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 border border-amber-500/30">
                OPS
              </span>
            </div>
            <span className="text-[10px] text-slate-500 font-bold tracking-wider uppercase block">
              Admin Command
            </span>
          </div>
        </Link>
      </div>

      {/* Role Badge Indicator */}
      <div className={`px-5 py-3 border-b flex items-center justify-between ${
        isDark ? 'border-white/[0.04] bg-white/[0.01]' : 'border-slate-100 bg-slate-50'
      }`}>
        <div className="flex items-center gap-2">
          <Terminal size={13} className="text-slate-400" />
          <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">
            Access Tier
          </span>
        </div>
        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded border tracking-wider ${getRoleBadgeClasses()}`}>
          {role.replace('_', ' ')}
        </span>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 p-3.5 space-y-6 overflow-y-auto">
        {navSections.map((section, sIdx) => {
          if (section.roles && !section.roles.includes(role)) {
            return null;
          }

          const visibleLinks = section.links.filter(
            (link: any) => !link.roles || link.roles.includes(role)
          );

          if (visibleLinks.length === 0) return null;

          return (
            <div key={sIdx} className="space-y-1.5">
              <span className="px-3 text-[10px] font-black tracking-widest text-slate-500 uppercase block">
                {section.title}
              </span>
              <div className="space-y-0.5">
                {visibleLinks.map((link) => {
                  const Icon = link.icon;
                  const isActive = link.exact
                    ? pathname === link.path
                    : pathname === link.path || (link.path !== '/admin' && pathname.startsWith(link.path));

                  return (
                    <Link
                      key={link.path}
                      href={link.path}
                      className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition-all duration-150 ${
                        isActive
                          ? isDark
                            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30 shadow-sm shadow-amber-500/10'
                            : 'bg-amber-50 text-amber-700 border border-amber-200 shadow-sm'
                          : isDark
                          ? 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      <Icon
                        size={15}
                        className={isActive ? (isDark ? 'text-amber-400' : 'text-amber-700') : 'text-slate-400'}
                      />
                      <span>{link.name}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer Profile & Logout */}
      <div className={`p-4 border-t ${isDark ? 'border-white/[0.08] bg-white/[0.01]' : 'border-slate-200 bg-slate-50'}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500 to-amber-600 flex items-center justify-center font-black text-xs text-slate-900 shrink-0 shadow-sm">
              {adminUser?.email?.charAt(0).toUpperCase() || 'A'}
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold truncate block" title={adminUser?.email}>
                {adminUser?.email?.split('@')[0] || 'Admin'}
              </span>
              <span className="text-[10px] text-slate-500 font-mono block">
                {adminUser?.email?.split('@')[1] || 'sentimentri.com'}
              </span>
            </div>
          </div>
          <button
            onClick={logout}
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              isDark
                ? 'hover:bg-amber-500/15 text-slate-400 hover:text-amber-400'
                : 'hover:bg-amber-100 text-slate-500 hover:text-amber-700'
            }`}
            title="Sign out of operations session"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
};
