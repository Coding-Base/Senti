'use client';

import React, { useState, useEffect } from 'react';
import {
  Users,
  ShieldAlert,
  UserCheck,
  UserX,
  RefreshCw,
  Search,
  Key,
  UserPlus,
  Mail,
  Crown,
  Clock,
  Trash2,
} from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { useAdminAuthStore } from '@/stores/adminAuthStore';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { DataTable, Column } from '@/components/admin/DataTable';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { AdminUser, AdminRole, AdminInvitation } from '@/lib/types';

export default function AdminUsersPage() {
  const { adminUser } = useAdminAuthStore();
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [invitations, setInvitations] = useState<AdminInvitation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [adminRoleFilter, setAdminRoleFilter] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Admin invite modal state
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'SUPER_ADMIN' | 'DEVELOPER' | 'SUPPORT'>('SUPPORT');
  const [isSendingInvite, setIsSendingInvite] = useState(false);
  const [userToDelete, setUserToDelete] = useState<AdminUser | null>(null);
  const [isDeletingUser, setIsDeletingUser] = useState(false);

  const handleDeleteUserConfirm = async () => {
    if (!userToDelete) return;
    try {
      setIsDeletingUser(true);
      setErrorMsg('');
      await adminApi.delete(`/users/${userToDelete.id}/`);
      setSuccessMsg(`User ${userToDelete.email} has been permanently deleted.`);
      setUserToDelete(null);
      loadUsers(page);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete user.');
    } finally {
      setIsDeletingUser(false);
    }
  };

  const isSuperAdmin = adminUser?.admin_role === 'SUPER_ADMIN';

  const loadUsers = async (targetPage = 1) => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const params: any = { page: targetPage };
      if (search) params.search = search;
      if (roleFilter) params.role = roleFilter;
      if (adminRoleFilter) params.admin_role = adminRoleFilter;

      const data = await adminApi.get<any>('/users/', { params });
      if (data && data.results) {
        setUsers(data.results);
        setTotalPages(data.total_pages || 1);
        setTotalCount(data.count || 0);
        setPage(data.current_page || targetPage);
      } else {
        setUsers(Array.isArray(data) ? data : []);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to fetch user accounts.');
    } finally {
      setIsLoading(false);
    }
  };

  const loadInvitations = async () => {
    if (!isSuperAdmin) return;
    try {
      const data = await adminApi.get<any>('/invitations/');
      const list = data?.results || (Array.isArray(data) ? data : []);
      setInvitations(list);
    } catch (err) {
      console.warn('Could not load admin invitations:', err);
    }
  };

  useEffect(() => {
    loadUsers(1);
    if (isSuperAdmin) {
      loadInvitations();
    }
  }, [roleFilter, adminRoleFilter, isSuperAdmin]);

  const handleToggleActive = async (user: AdminUser) => {
    if (user.admin_role === 'SUPER_ADMIN') {
      setErrorMsg('The Super Admin account cannot be deactivated.');
      return;
    }
    try {
      await adminApi.post(`/users/${user.id}/toggle-active/`);
      setSuccessMsg(`User ${user.email} status toggled.`);
      loadUsers();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to toggle status.');
    }
  };

  const handleSetAdminRole = async (user: AdminUser, newRole: AdminRole) => {
    if (user.admin_role === 'SUPER_ADMIN' && newRole !== 'SUPER_ADMIN') {
      setErrorMsg('The Super Admin cannot be demoted.');
      return;
    }
    try {
      await adminApi.post(`/users/${user.id}/set-admin-role/`, { admin_role: newRole });
      setSuccessMsg(`Assigned role [${newRole}] to ${user.email}.`);
      loadUsers();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update admin role.');
    }
  };

  const handleSendAdminInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail) return;

    try {
      setIsSendingInvite(true);
      setErrorMsg('');
      await adminApi.post('/invitations/', {
        email: inviteEmail,
        admin_role: inviteRole,
      });
      setSuccessMsg(`Admin invitation sent to ${inviteEmail} with role [${inviteRole}].`);
      setInviteEmail('');
      setIsInviteModalOpen(false);
      loadInvitations();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to send admin invitation.');
    } finally {
      setIsSendingInvite(false);
    }
  };

  const handleRevokeAdminInvite = async (inviteId: number) => {
    try {
      await adminApi.delete(`/invitations/${inviteId}/`);
      setSuccessMsg('Admin invitation revoked.');
      loadInvitations();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to revoke invitation.');
    }
  };

  const columns: Column<AdminUser>[] = [
    {
      key: 'user',
      header: 'Account Identity',
      render: (u) => (
        <div className="flex items-center gap-3">
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
              u.admin_role === 'SUPER_ADMIN'
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                : u.is_platform_admin
                ? 'bg-zinc-100 text-zinc-900 border border-zinc-200 dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700'
                : 'bg-slate-500/20 text-slate-400 border border-slate-500/30'
            }`}
          >
            {u.email.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-xs text-slate-900 dark:text-white">{u.email}</span>
              {u.admin_role === 'SUPER_ADMIN' && (
                <span className="flex items-center gap-1 text-[10px] bg-amber-500/15 text-amber-400 border border-amber-500/30 px-1.5 py-0.2 rounded font-extrabold">
                  <Crown size={10} /> Super Admin
                </span>
              )}
            </div>
            <span className="text-[10px] text-slate-700 dark:text-slate-400 font-semibold">@{u.username}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'admin_role',
      header: 'Operational Role',
      render: (u) => (
        <div>
          {u.is_platform_admin ? (
            <span
              className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded border ${
                u.admin_role === 'SUPER_ADMIN'
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                  : u.admin_role === 'DEVELOPER'
                  ? 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30'
                  : 'bg-sky-500/15 text-sky-400 border-sky-500/30'
              }`}
            >
              {u.admin_role || 'ADMIN'}
            </span>
          ) : (
            <span className="text-[10px] text-slate-700 dark:text-slate-400 font-semibold">Standard User</span>
          )}
        </div>
      ),
    },
    {
      key: 'workspaces',
      header: 'Workspaces',
      align: 'center',
      render: (u) => (
        <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-200">
          {(u.owned_workspaces_count || 0) + (u.memberships_count || 0)}
        </span>
      ),
    },
    {
      key: 'is_active',
      header: 'Account Status',
      render: (u) => (
        <span
          className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded ${
            u.is_active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-700/40 text-slate-400'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${u.is_active ? 'bg-emerald-400' : 'bg-slate-500'}`} />
          {u.is_active ? 'Active' : 'Suspended'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Admin Actions',
      align: 'right',
      render: (u) => {
        const isTargetSuper = u.admin_role === 'SUPER_ADMIN';
        return (
          <div className="flex items-center justify-end gap-2">
            {isSuperAdmin && !isTargetSuper && (
              <select
                value={u.admin_role || ''}
                onChange={(e) => handleSetAdminRole(u, e.target.value as AdminRole)}
                className={`text-[10px] font-bold rounded-lg px-2 py-1 border transition-colors cursor-pointer ${
                  isDark
                    ? 'bg-white dark:bg-[#141722] border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-300'
                    : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                <option value="SUPPORT">Tier: Support</option>
                <option value="DEVELOPER">Tier: Developer</option>
                <option value="SUPER_ADMIN">Tier: Super Admin</option>
              </select>
            )}

            {!isTargetSuper ? (
              <>
                <button
                  onClick={() => handleToggleActive(u)}
                  className={`p-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                    u.is_active
                      ? 'hover:bg-amber-500/20 text-slate-600 dark:text-slate-400 hover:text-amber-500 border-slate-200 dark:border-white/[0.08]'
                      : isDark ? 'hover:bg-emerald-500/20 text-slate-400 hover:text-emerald-400 border-white/[0.08]' : 'hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 border-slate-200'
                  }`}
                  title={u.is_active ? 'Suspend User Account' : 'Reactivate User Account'}
                >
                  {u.is_active ? <UserX size={14} /> : <UserCheck size={14} />}
                </button>
                {isSuperAdmin && (
                  <button
                    onClick={() => setUserToDelete(u)}
                    className="p-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-xs font-bold transition-all cursor-pointer"
                    title="Delete User Permanently"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </>
            ) : (
              <span className="text-[10px] text-slate-600 font-semibold italic">Protected</span>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5 border-slate-200 dark:border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
            <Users className="text-amber-500" size={24} /> User Directory & Access Control
          </h1>
          <p className="text-xs text-slate-700 dark:text-slate-400 font-semibold mt-1">
            Audit platform users, configure admin tiers, and send one-time administrator invites.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {isSuperAdmin && (
            <Button
              onClick={() => setIsInviteModalOpen(true)}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl"
            >
              <UserPlus size={14} />
              <span>Invite Administrator</span>
            </Button>
          )}

          <button
            onClick={() => {
              loadUsers(page);
              loadInvitations();
            }}
            className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
              isDark
                ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <RefreshCw size={13} className={isLoading ? 'animate-spin text-amber-500' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
          {successMsg}
        </div>
      )}

      {/* Pending Admin Invitations (Super Admin Only) */}
      {isSuperAdmin && invitations.length > 0 && (
        <div className="bg-white dark:bg-[#151e27] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-amber-500 dark:text-amber-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Pending Administrator Invitations ({invitations.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {invitations.map((inv) => (
              <div key={inv.id} className="py-2.5 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Mail size={14} className="text-slate-400" />
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{inv.email}</span>
                  <span className="text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-400 dark:border-indigo-500/30 px-2 py-0.5 rounded font-bold">
                    {inv.admin_role}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">Sent by {inv.invited_by_email}</span>
                  <button
                    onClick={() => handleRevokeAdminInvite(inv.id)}
                    className="text-rose-600 dark:text-rose-400 hover:underline text-xs font-semibold cursor-pointer"
                  >
                    Revoke
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Users DataTable */}
      <DataTable
        columns={columns}
        data={users}
        isLoading={isLoading}
        emptyMessage="No user accounts matched the filter criteria."
      />

      {/* Invite Administrator Modal */}
      <Modal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        title="Invite Platform Administrator"
      >
        <form onSubmit={handleSendAdminInvite} className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Send an email invitation with a secure one-time authorization link. The invitee will set their password and receive the designated administrative permissions.
          </p>

          <div>
            <label className="text-xs text-slate-400 font-medium block mb-1">
              Operator Email Address
            </label>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="operator@sentimentri.com"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-purple-500"
            />
          </div>

          <div>
            <label className="text-xs text-slate-400 font-medium block mb-1">
              Designated Admin Role
            </label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as any)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-purple-500 cursor-pointer"
            >
              <option value="SUPPORT">Support — Read-only auditing & basic operations</option>
              <option value="DEVELOPER">Developer — Full scraper diagnostics & technical tools</option>
              <option value="SUPER_ADMIN">Super Admin — Full system authority & admin invitation rights</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsInviteModalOpen(false)}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSendingInvite || !inviteEmail}
              className="bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100 text-xs font-semibold px-4 py-2 rounded-lg"
            >
              {isSendingInvite ? 'Sending...' : 'Send Admin Invitation'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete User Confirmation Modal */}
      {userToDelete && (
        <Modal
          isOpen={!!userToDelete}
          onClose={() => setUserToDelete(null)}
          title="Delete User Account"
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              Are you sure you want to permanently delete user{' '}
              <span className="font-bold text-slate-900 dark:text-white">{userToDelete.email}</span>?
              All associated session tokens, workspace memberships, and preferences will be permanently wiped.
            </p>
            <div className="flex items-center justify-end gap-3 pt-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setUserToDelete(null)}
                className="text-xs"
              >
                Cancel
              </Button>
              <button
                onClick={handleDeleteUserConfirm}
                disabled={isDeletingUser}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors"
              >
                {isDeletingUser ? <RefreshCw size={12} className="animate-spin" /> : <Trash2 size={12} />}
                <span>Confirm Delete</span>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
