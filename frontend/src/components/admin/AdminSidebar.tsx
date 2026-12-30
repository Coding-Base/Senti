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
  CreditCard,
  PanelLeftClose,
  PanelLeftOpen,
  PlayCircle,
} from 'lucide-react';
import { useAdminAuthStore } from '@/stores/adminAuthStore';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { useSidebarStore } from '@/stores/sidebarStore';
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

export const AdminSidebar: React.FC<{ mobileOpen?: boolean; onMobileClose?: () => void }> = ({
  mobileOpen = false,
  onMobileClose,
}) => {
  const pathname = usePathname();
  const { adminUser, logout } = useAdminAuthStore();
  const { theme } = useAdminThemeStore();
  const { isAdminCollapsed, toggleAdminCollapsed } = useSidebarStore();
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
        { name: 'Tutorial', path: '/admin/tutorials', icon: PlayCircle },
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
        { name: 'Polling Schedules', path: '/admin/system/polling', icon: Clock, exact: true },
        { name: 'Polling Settings', path: '/admin/system/polling/settings', icon: Sliders },
        { name: 'Database Stats', path: '/admin/system/db-stats', icon: Database },
      ],
    },
    {
      title: 'BILLING & SECURITY',
      links: [
        { name: 'Plans & Top-Ups', path: '/admin/billing/plans', icon: CreditCard },
        { name: 'Anti-Abuse Controls', path: '/admin/billing/anti-abuse', icon: ShieldAlert },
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
        return 'bg-amber-500/15 text-amber-500 border-amber-500/30';
      case 'DEVELOPER':
        return 'bg-indigo-500/15 text-indigo-500 border-indigo-500/30';
      default:
        return 'bg-sky-500/15 text-sky-500 border-sky-500/30';
    }
  };

  return (
    <>
    {mobileOpen && (
      <button
        type="button"
        aria-label="Close admin navigation menu"
        onClick={onMobileClose}
        className="fixed inset-0 z-20 bg-slate-950/50 backdrop-blur-[2px] lg:hidden"
      />
    )}
    <aside
      className={`${
        isAdminCollapsed ? 'w-20' : 'w-64'
      } flex flex-col h-screen fixed left-0 top-0 z-30 transition-all duration-200 border-r lg:translate-x-0 ${
        mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
      } ${
        isDark
          ? 'bg-[#151e27] border-white/[0.08] text-slate-200'
          : 'bg-white border-slate-200 text-slate-900 shadow-[1px_0_4px_rgba(0,0,0,0.03)]'
      }`}
    >
      {/* Brand Header */}
      <div className={`border-b transition-all duration-200 ${
        isAdminCollapsed ? 'p-3 flex flex-col items-center gap-2' : 'p-5 flex items-center justify-between'
      } ${isDark ? 'border-white/[0.08]' : 'border-slate-200 bg-slate-50/50'}`}>
        <Link href="/admin" onClick={onMobileClose} className="flex items-center gap-3 group min-w-0" title="Admin Command Center">
          <SentiMark size={30} className="group-hover:scale-105 transition-transform shrink-0" />
          {!isAdminCollapsed && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-black tracking-tight font-sans text-slate-950 dark:text-white">Senti</span>
                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-500 border border-amber-500/30">
                  OPS
                </span>
              </div>
              <span className="text-[11px] text-slate-700 dark:text-slate-400 font-bold tracking-wider uppercase block truncate">
                Admin Command
              </span>
            </div>
          )}
        </Link>
        <button
          onClick={toggleAdminCollapsed}
          className="hidden lg:flex p-1.5 rounded-lg text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
          title={isAdminCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isAdminCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>
      </div>

      {/* Role Badge Indicator */}
      <div className={`border-b flex items-center transition-all duration-200 ${
        isAdminCollapsed ? 'justify-center py-2.5 px-2' : 'justify-between px-5 py-3'
      } ${isDark ? 'border-white/[0.04] bg-white/[0.01]' : 'border-slate-200 bg-slate-100/70'}`}
        title={`Access Tier: ${role.replace('_', ' ')}`}
      >
        <div className="flex items-center gap-2">
          <Terminal size={14} className="text-slate-700 dark:text-slate-400" />
          {!isAdminCollapsed && (
            <span className="text-[11px] font-black uppercase text-slate-700 dark:text-slate-300 tracking-wider">
              Access Tier
            </span>
          )}
        </div>
        {!isAdminCollapsed && (
          <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded border tracking-wider ${getRoleBadgeClasses()}`}>
            {role.replace('_', ' ')}
          </span>
        )}
      </div>

      {/* Navigation Sections */}
      <nav className={`flex-1 overflow-y-auto ${isAdminCollapsed ? 'p-2 space-y-4' : 'p-3.5 space-y-6'}`}>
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
              {!isAdminCollapsed ? (
                <span className="px-3 text-[11px] font-black tracking-widest text-slate-700 dark:text-slate-400 uppercase block">
                  {section.title}
                </span>
              ) : sIdx > 0 ? (
                <div className="border-t border-slate-200 dark:border-white/[0.06] my-2" />
              ) : null}
              <div className="space-y-1">
                {visibleLinks.map((link) => {
                  const Icon = link.icon;
                  const isActive = link.exact
                    ? pathname === link.path
                    : pathname === link.path || (link.path !== '/admin' && pathname.startsWith(link.path));

                  return (
                    <Link
                      key={link.path}
                      href={link.path}
                      onClick={onMobileClose}
                      title={link.name}
                      className={`group flex items-center rounded-xl text-xs font-bold transition-all duration-150 ${
                        isAdminCollapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2.5'
                      } ${
                        isActive
                          ? isDark
                            ? 'bg-blue-500/15 text-blue-300 border border-blue-400/30 shadow-sm shadow-blue-500/10'
                            : 'bg-blue-50 text-blue-800 border border-blue-200 shadow-xs'
                          : isDark
                          ? 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                          : 'text-slate-800 hover:text-slate-950 hover:bg-slate-100/90'
                      }`}
                    >
                      <Icon
                        size={18}
                        strokeWidth={2}
                        className={
                          isActive
                            ? isDark
                              ? 'text-blue-300'
                              : 'text-blue-700'
                            : 'text-slate-600 dark:text-slate-400 group-hover:text-slate-950 dark:group-hover:text-white transition-colors'
                        }
                      />
                      {!isAdminCollapsed && <span className="tracking-tight">{link.name}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer Profile & Logout */}
      <div className={`border-t transition-all duration-200 ${
        isAdminCollapsed ? 'p-2 flex flex-col items-center gap-2' : 'p-4 flex items-center justify-between'
      } ${isDark ? 'border-white/[0.08] bg-white/[0.01]' : 'border-slate-200 bg-slate-50'}`}>
        {isAdminCollapsed ? (
          <>
            <div
              className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500 to-amber-600 flex items-center justify-center font-black text-xs text-slate-900 shrink-0 shadow-sm"
              title={adminUser?.email}
            >
              {adminUser?.email?.charAt(0).toUpperCase() || 'A'}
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
          </>
        ) : (
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500 to-amber-600 flex items-center justify-center font-black text-xs text-slate-900 shrink-0 shadow-sm">
                {adminUser?.email?.charAt(0).toUpperCase() || 'A'}
              </div>
              <div className="min-w-0">
                <span className="text-xs font-black truncate block text-slate-950 dark:text-white" title={adminUser?.email}>
                  {adminUser?.email?.split('@')[0] || 'Admin'}
                </span>
                <span className="text-[11px] text-slate-700 dark:text-slate-400 font-bold font-mono block truncate">
                  {adminUser?.email?.split('@')[1] || 'sentimentri.com'}
                </span>
              </div>
            </div>
            <button
              onClick={logout}
              className={`p-2 rounded-lg transition-colors cursor-pointer shrink-0 ${
                isDark
                  ? 'hover:bg-amber-500/15 text-slate-400 hover:text-amber-400'
                  : 'hover:bg-rose-50 text-slate-700 hover:text-rose-600'
              }`}
              title="Sign out of operations session"
            >
              <LogOut size={16} />
            </button>
          </div>
        )}
      </div>
    </aside>
    </>
  );
};
