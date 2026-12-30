'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  Activity, 
  ChevronsUpDown, 
  CreditCard,
  FileText, 
  LayoutDashboard, 
  LogOut, 
  Megaphone, 
  PanelLeftClose, 
  PanelLeftOpen, 
  PlayCircle,
  Plus, 
  Settings, 
  Store,
  User as UserIcon, 
  UserCheck, 
  Users 
} from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useToastStore } from '@/stores/toastStore';
import { useSidebarStore } from '@/stores/sidebarStore';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Dropdown, MenuDivider, MenuItem, MenuLabel, cx } from '@/components/ui/kit';
import { SentiLogo, SentiMark } from '@/components/brand/SentiLogo';

/* Only the essentials live in the sidebar.
   Team, workspace settings and profile moved into the workspace menu and the user menu. */
const NAV = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { name: 'Influencer roster', path: '/influencers', icon: Users },
  { name: 'Campaigns', path: '/campaigns', icon: Megaphone },
  { name: 'Reports and export', path: '/reports', icon: FileText },
  { name: 'Workspace store', path: '/workspace-store', icon: Store },
  { name: 'System analytics', path: '/analytics', icon: Activity },
  { name: 'Billing & credits', path: '/billing', icon: CreditCard },
  { name: 'Tutorial', path: '/tutorial', icon: PlayCircle },
];

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'WS';

export const Sidebar: React.FC<{ mobileOpen?: boolean; onMobileClose?: () => void }> = ({ mobileOpen = false, onMobileClose }) => {
  const pathname = usePathname();
  const { user, activeWorkspace, workspaces, switchWorkspace, createWorkspace, logout } = useAuthStore();
  const { addToast } = useToastStore();
  const { isCollapsed, toggleCollapsed } = useSidebarStore();

  const [isCreateWsOpen, setIsCreateWsOpen] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [newWsType, setNewWsType] = useState<'BRAND' | 'AGENCY'>('BRAND');
  const [isSubmittingWs, setIsSubmittingWs] = useState(false);

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim()) return;
    try {
      setIsSubmittingWs(true);
      const ws = await createWorkspace(newWsName.trim(), newWsType);
      addToast(`Workspace "${ws.name}" created successfully!`, 'success');
      setNewWsName('');
      setIsCreateWsOpen(false);
    } catch (err: any) {
      addToast(err?.message || 'Failed to create workspace', 'error');
    } finally {
      setIsSubmittingWs(false);
    }
  };

  const username = user?.username || user?.email?.split('@')[0] || '';
  const displayName = [user?.first_name, user?.last_name].filter(Boolean).join(' ') || username || 'Your account';
  const wsName = activeWorkspace?.name || 'Select workspace';
  const wsType = activeWorkspace?.type ? `${activeWorkspace.type.charAt(0)}${activeWorkspace.type.slice(1).toLowerCase()} workspace` : 'No workspace';

  const isActive = (path: string) =>
    pathname === path || pathname.startsWith(`${path}/`) || (path === '/dashboard' && pathname === '/');

  return (
    <>
      {mobileOpen && (
        <button type="button" aria-label="Close navigation menu" onClick={onMobileClose} className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] lg:hidden" />
      )}

      <aside
        className={cx(
          'fixed inset-y-0 left-0 z-50 flex select-none flex-col border-r border-[var(--line)] bg-[var(--surface)] text-[var(--text)] transition-all duration-300 ease-in-out lg:translate-x-0',
          mobileOpen ? 'w-64 translate-x-0 px-3.5 py-5 gap-5' : '-translate-x-full lg:translate-x-0',
          isCollapsed ? 'lg:w-[72px] lg:px-2.5 lg:py-5 lg:gap-4' : 'lg:w-64 lg:px-3.5 lg:py-5 lg:gap-5'
        )}
      >
        {/* Brand Logo */}
        <div className={cx('transition-all', isCollapsed ? 'flex justify-center' : 'px-1.5')}>
          {isCollapsed ? (
            <Link href="/dashboard" title="Senti Dashboard" className="flex items-center justify-center p-1 hover:opacity-85 transition-opacity">
              <SentiMark size={28} />
            </Link>
          ) : (
            <SentiLogo variant="wordmark" href="/dashboard" size={30} />
          )}
        </div>

        {/* Workspace menu */}
        <Dropdown
          className="w-full"
          menuClassName={isCollapsed ? 'w-60 -left-1 sm:left-14' : 'w-full max-w-none'}
          trigger={({ open, toggle }) => (
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={open}
              onClick={toggle}
              title={isCollapsed ? wsName : undefined}
              className={cx(
                'flex items-center rounded-xl bg-[var(--surface-hover)] transition-colors hover:bg-[var(--line)]',
                isCollapsed ? 'h-10 w-10 mx-auto justify-center p-0' : 'w-full gap-2.5 p-2 text-left',
                open && 'bg-[var(--line)]'
              )}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--accent-soft)] text-xs font-semibold text-[var(--accent-text)]">
                {initials(wsName)}
              </span>
              {!isCollapsed && (
                <>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-sm font-medium">{wsName}</span>
                    <span className="block truncate text-xs text-[var(--muted)]">{wsType}</span>
                  </span>
                  <ChevronsUpDown size={16} className="shrink-0 text-[var(--muted)]" />
                </>
              )}
            </button>
          )}
        >
          {(close) => (
            <>
              <MenuLabel>Workspaces</MenuLabel>
              {workspaces.length === 0 && <p className="px-2.5 py-2 text-sm text-[var(--muted)]">No workspaces yet.</p>}
              {workspaces.map((ws) => (
                <MenuItem
                  key={ws.id}
                  selected={ws.id === activeWorkspace?.id}
                  onClick={() => {
                    if (ws.id !== activeWorkspace?.id) {
                      switchWorkspace(ws.id);
                    }
                    close();
                    onMobileClose?.();
                  }}
                  icon={<span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--accent-soft)] text-[10px] font-semibold text-[var(--accent-text)]">{initials(ws.name)}</span>}
                >
                  <span className="block truncate">{ws.name}</span>
                  {ws.type && <span className="block text-xs font-normal text-[var(--muted)]">{ws.type.charAt(0)}{ws.type.slice(1).toLowerCase()}</span>}
                </MenuItem>
              ))}
              <MenuDivider />
              <MenuItem icon={<Plus size={16} />} onClick={() => { close(); setIsCreateWsOpen(true); }}>Create workspace</MenuItem>
              <MenuItem icon={<UserCheck size={16} />} href="/settings/members" onClick={() => { close(); onMobileClose?.(); }}>Team and members</MenuItem>
              <MenuItem icon={<Settings size={16} />} href="/settings" onClick={() => { close(); onMobileClose?.(); }}>Workspace settings</MenuItem>
            </>
          )}
        </Dropdown>

        {/* Navigation */}
        <nav aria-label="Main" className="flex flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden">
          {NAV.map(({ name, path, icon: Icon }) => {
            const active = isActive(path);
            return (
              <Link
                key={path}
                href={path}
                onClick={onMobileClose}
                aria-current={active ? 'page' : undefined}
                title={isCollapsed ? name : undefined}
                className={cx(
                  'flex items-center rounded-[10px] text-sm font-medium transition-colors',
                  isCollapsed ? 'h-10 w-10 mx-auto justify-center' : 'h-10 gap-3 px-3',
                  active ? 'bg-[var(--accent-soft)] text-[var(--text)]' : 'text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                )}
              >
                <Icon size={18} strokeWidth={1.8} className={cx('shrink-0', active && 'text-[var(--accent-text)]')} />
                {!isCollapsed && <span className="truncate">{name}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Collapse Toggle Button (Desktop) */}
        <div className="pt-2 border-t border-[var(--line)]">
          <button
            type="button"
            onClick={toggleCollapsed}
            className={cx(
              'hidden lg:flex items-center rounded-[10px] text-xs font-medium text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)] transition-colors cursor-pointer',
              isCollapsed ? 'h-10 w-10 mx-auto justify-center' : 'h-9 w-full px-3 gap-3'
            )}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <PanelLeftOpen size={18} />
            ) : (
              <>
                <PanelLeftClose size={18} className="shrink-0" />
                <span className="truncate">Collapse sidebar</span>
              </>
            )}
          </button>
        </div>

        {/* User menu */}
        <Dropdown
          className="w-full"
          placement="up"
          menuClassName={isCollapsed ? 'w-56 -left-1 sm:left-14' : 'w-full max-w-none'}
          trigger={({ open, toggle }) => (
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={open}
              onClick={toggle}
              title={isCollapsed ? displayName : undefined}
              className={cx(
                'flex items-center rounded-xl border-t border-transparent transition-colors hover:bg-[var(--surface-hover)]',
                isCollapsed ? 'h-10 w-10 mx-auto justify-center p-0' : 'w-full gap-2.5 p-2 text-left'
              )}
            >
              {user?.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatar_url} alt="" className="h-8 w-8 shrink-0 rounded-full border border-[var(--line)] object-cover" />
              ) : (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface-hover)] text-xs font-semibold">{initials(displayName)}</span>
              )}
              {!isCollapsed && (
                <>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-sm font-medium">{displayName}</span>
                    <span className="block truncate text-xs text-[var(--muted)]">{user?.email}</span>
                  </span>
                  <ChevronsUpDown size={16} className="shrink-0 text-[var(--muted)]" />
                </>
              )}
            </button>
          )}
        >
          {(close) => (
            <>
              <MenuItem icon={<UserIcon size={16} />} href="/profile" onClick={() => { close(); onMobileClose?.(); }}>Your profile</MenuItem>
              <MenuDivider />
              <MenuItem icon={<LogOut size={16} />} danger onClick={() => { close(); logout(); }}>Sign out</MenuItem>
            </>
          )}
        </Dropdown>
      </aside>

      {/* Create workspace */}
      <Modal isOpen={isCreateWsOpen} onClose={() => { if (!isSubmittingWs) setIsCreateWsOpen(false); }} title="Create workspace">
        <form onSubmit={handleCreateWorkspace} className="space-y-4">
          <div>
            <label htmlFor="ws-name" className="mb-1.5 block text-[13px] text-[var(--muted)]">Workspace name</label>
            <input
              id="ws-name"
              type="text"
              required
              value={newWsName}
              onChange={(e) => setNewWsName(e.target.value)}
              placeholder="e.g. OGG Solutions"
              className="h-10 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--accent)]"
            />
          </div>
          <div>
            <span className="mb-1.5 block text-[13px] text-[var(--muted)]">Organization type</span>
            <div className="grid grid-cols-2 gap-2.5">
              {([
                ['BRAND', 'Brand', 'One business managing its campaigns'],
                ['AGENCY', 'Agency', 'Multiple clients in one portfolio'],
              ] as const).map(([value, title, hint]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={newWsType === value}
                  onClick={() => setNewWsType(value)}
                  className={cx(
                    'rounded-xl border p-3 text-left transition-colors',
                    newWsType === value ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--line)] hover:bg-[var(--surface-hover)]'
                  )}
                >
                  <div className="text-sm font-medium text-[var(--text)]">{title}</div>
                  <div className="mt-0.5 text-xs text-[var(--muted)]">{hint}</div>
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2.5 border-t border-[var(--line)] pt-4">
            <Button type="button" variant="secondary" disabled={isSubmittingWs} onClick={() => setIsCreateWsOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" isLoading={isSubmittingWs} disabled={!newWsName.trim()}>Create workspace</Button>
          </div>
        </form>
      </Modal>
    </>
  );
};
