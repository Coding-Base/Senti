'use client';

import React, { useEffect, useState } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  RefreshCw,
  UserPlus,
  Mail,
  Crown,
  Clock,
  Trash2,
  Coins,
  CheckCircle2,
} from 'lucide-react';
import { useAdminAuthStore } from '@/stores/adminAuthStore';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { DataTable, Column } from '@/components/admin/DataTable';
import { AdminUserWalletModal } from '@/components/admin/AdminUserWalletModal';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { AdminUser, AdminRole } from '@/lib/types';
import { useAdminInvitations, useAdminUsers } from '@/hooks/queries/useAdminBilling';
import {
  useDeleteAdminUser,
  useRevokeAdminInvite,
  useSendAdminInvite,
  useSetAdminUserRole,
  useToggleAdminUserActive,
} from '@/hooks/mutations/useAdminBillingMutations';

export default function AdminUsersPage() {
  const { adminUser } = useAdminAuthStore();
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [inviteModalError, setInviteModalError] = useState('');

  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'SUPER_ADMIN' | 'DEVELOPER' | 'SUPPORT'>('SUPPORT');
  const [userToDelete, setUserToDelete] = useState<AdminUser | null>(null);
  const [walletUser, setWalletUser] = useState<AdminUser | null>(null);

  const isSuperAdmin =
    adminUser?.admin_role === 'SUPER_ADMIN' || Boolean(adminUser?.is_superuser);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const {
    data: usersData,
    isLoading,
    isFetching,
    isError: usersError,
    refetch: refetchUsers,
  } = useAdminUsers({
    page,
    search: debouncedSearch || undefined,
  });

  const { data: invitations = [], refetch: refetchInvitations } = useAdminInvitations(isSuperAdmin);

  const users = usersData?.results || [];
  const totalPages = usersData?.total_pages || 1;
  const totalCount = usersData?.count || 0;

  const deleteUserMutation = useDeleteAdminUser();
  const toggleActiveMutation = useToggleAdminUserActive();
  const setRoleMutation = useSetAdminUserRole();
  const sendInviteMutation = useSendAdminInvite();
  const revokeInviteMutation = useRevokeAdminInvite();

  const openInviteModal = () => {
    setInviteModalError('');
    setInviteEmail('');
    setInviteRole('SUPPORT');
    setIsInviteModalOpen(true);
  };

  const handleDeleteUserConfirm = async () => {
    if (!userToDelete) return;
    setFeedback(null);
    try {
      await deleteUserMutation.mutateAsync(userToDelete.id);
      setFeedback({ type: 'ok', text: `User ${userToDelete.email} has been permanently deleted.` });
      setUserToDelete(null);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to delete user.' });
    }
  };

  const handleToggleActive = async (user: AdminUser) => {
    if (user.admin_role === 'SUPER_ADMIN') {
      setFeedback({ type: 'err', text: 'The Super Admin account cannot be deactivated.' });
      return;
    }
    setFeedback(null);
    try {
      await toggleActiveMutation.mutateAsync(user);
      setFeedback({ type: 'ok', text: `User ${user.email} status toggled.` });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to toggle status.' });
    }
  };

  const handleSetAdminRole = async (user: AdminUser, newRole: AdminRole) => {
    if (user.admin_role === 'SUPER_ADMIN' && newRole !== 'SUPER_ADMIN') {
      setFeedback({ type: 'err', text: 'The Super Admin cannot be demoted.' });
      return;
    }
    setFeedback(null);
    try {
      await setRoleMutation.mutateAsync({ user, newRole });
      setFeedback({ type: 'ok', text: `Assigned role [${newRole}] to ${user.email}.` });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to update admin role.' });
    }
  };

  const handleSendAdminInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail) return;
    setInviteModalError('');
    setFeedback(null);
    try {
      await sendInviteMutation.mutateAsync({ email: inviteEmail, admin_role: inviteRole });
      setFeedback({
        type: 'ok',
        text: `Admin invitation sent to ${inviteEmail} with role [${inviteRole}].`,
      });
      setIsInviteModalOpen(false);
    } catch (err: any) {
      setInviteModalError(err?.message || 'Failed to send admin invitation.');
    }
  };

  const handleRevokeAdminInvite = async (inviteId: number) => {
    setFeedback(null);
    try {
      await revokeInviteMutation.mutateAsync(inviteId);
      setFeedback({ type: 'ok', text: 'Admin invitation revoked.' });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to revoke invitation.' });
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
              {u.is_email_verified && (
                <span title="Email Verified">
                  <CheckCircle2 size={12} className="text-emerald-400" />
                </span>
              )}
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
      key: 'credits',
      header: 'Wallet & Plan',
      render: (u) => (
        <div className="text-xs">
          <div className="font-mono font-extrabold text-amber-500 flex items-center gap-1">
            <Coins size={12} />
            {(u.credit_balance ?? 0).toLocaleString()} cr
          </div>
          <div className="text-[10px] text-slate-500">
            {u.plan_name || 'No Plan'} • {u.subscription_status || 'none'}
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
        const isTargetSuper = u.admin_role === 'SUPER_ADMIN' || u.is_superuser;
        return (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setWalletUser(u)}
              className="px-2 py-1 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              title="Inspect Wallet & Adjust Credits"
            >
              <Coins size={12} /> Wallet
            </button>

            {isSuperAdmin && u.is_platform_admin && !isTargetSuper && (
              <select
                disabled={setRoleMutation.isPending}
                value={u.admin_role || 'SUPPORT'}
                onChange={(e) => handleSetAdminRole(u, e.target.value as AdminRole)}
                className={`text-[10px] font-bold rounded-lg px-2 py-1 border transition-colors cursor-pointer disabled:opacity-50 ${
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

            {isSuperAdmin && !isTargetSuper ? (
              <>
                <button
                  type="button"
                  disabled={toggleActiveMutation.isPending}
                  onClick={() => handleToggleActive(u)}
                  className={`p-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                    u.is_active
                      ? 'hover:bg-amber-500/20 text-slate-600 dark:text-slate-400 hover:text-amber-500 border-slate-200 dark:border-white/[0.08]'
                      : isDark
                      ? 'hover:bg-emerald-500/20 text-slate-400 hover:text-emerald-400 border-white/[0.08]'
                      : 'hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 border-slate-200'
                  }`}
                  title={u.is_active ? 'Suspend User Account' : 'Reactivate User Account'}
                >
                  {u.is_active ? <UserX size={14} /> : <UserCheck size={14} />}
                </button>
                <button
                  type="button"
                  onClick={() => setUserToDelete(u)}
                  className="p-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-xs font-bold transition-all cursor-pointer"
                  title="Delete User Permanently"
                >
                  <Trash2 size={14} />
                </button>
              </>
            ) : isTargetSuper ? (
              <span className="text-[10px] text-slate-600 font-semibold italic">Protected</span>
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5 border-slate-200 dark:border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
            <Users className="text-amber-500" size={24} /> User Directory & Access Control
          </h1>
          <p className="text-xs text-slate-700 dark:text-slate-400 font-semibold mt-1">
            Audit platform users, manage credit wallets, configure admin tiers, and send administrator invites.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {isSuperAdmin && (
            <Button
              onClick={openInviteModal}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl"
            >
              <UserPlus size={14} />
              <span>Invite Administrator</span>
            </Button>
          )}

          <button
            type="button"
            disabled={isFetching}
            onClick={() => {
              refetchUsers();
              if (isSuperAdmin) refetchInvitations();
            }}
            className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60 ${
              isDark
                ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <RefreshCw size={13} className={isLoading || isFetching ? 'animate-spin text-amber-500' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold border ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {usersError && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold">
          Failed to load user directory. Please retry.
        </div>
      )}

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
                    type="button"
                    disabled={revokeInviteMutation.isPending}
                    onClick={() => handleRevokeAdminInvite(inv.id)}
                    className="text-rose-600 dark:text-rose-400 hover:underline text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Revoke
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <DataTable
        columns={columns}
        data={users}
        isLoading={isLoading}
        searchValue={search}
        onSearchChange={setSearch}
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        onPageChange={setPage}
        emptyMessage="No user accounts matched the filter criteria."
      />

      <AdminUserWalletModal
        key={walletUser?.id ?? 'closed'}
        user={walletUser}
        isSuperAdmin={isSuperAdmin}
        onClose={() => setWalletUser(null)}
      />

      <Modal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        title="Invite Platform Administrator"
      >
        <form onSubmit={handleSendAdminInvite} className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Send an email invitation with a secure one-time authorization link. The invitee will set their password and receive the designated administrative permissions.
          </p>
          {inviteModalError && (
            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold">
              {inviteModalError}
            </div>
          )}

          <div>
            <label className="text-xs text-slate-400 font-medium block mb-1">Operator Email Address</label>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="operator@sentimetri.com"
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-purple-500"
            />
          </div>

          <div>
            <label className="text-xs text-slate-500 dark:text-slate-400 font-medium block mb-1">Designated Admin Role</label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as any)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-slate-200 focus:outline-none focus:border-purple-500 cursor-pointer"
            >
              <option value="SUPPORT">Support — Read-only auditing & basic operations</option>
              <option value="DEVELOPER">Developer — Full scraper diagnostics & technical tools</option>
              <option value="SUPER_ADMIN">Super Admin — Full system authority & admin invitation rights</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3">
            <Button type="button" variant="secondary" onClick={() => setIsInviteModalOpen(false)} className="text-xs">
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={sendInviteMutation.isPending || !inviteEmail}
              className="bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100 text-xs font-semibold px-4 py-2 rounded-lg"
            >
              {sendInviteMutation.isPending ? 'Sending...' : 'Send Admin Invitation'}
            </Button>
          </div>
        </form>
      </Modal>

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
              Accounts with billing or credit ledger history cannot be hard-deleted (use Suspend instead).
            </p>
            <div className="flex items-center justify-end gap-3 pt-3">
              <Button type="button" variant="secondary" onClick={() => setUserToDelete(null)} className="text-xs">
                Cancel
              </Button>
              <button
                type="button"
                onClick={handleDeleteUserConfirm}
                disabled={deleteUserMutation.isPending}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
              >
                {deleteUserMutation.isPending ? <RefreshCw size={12} className="animate-spin" /> : <Trash2 size={12} />}
                <span>Confirm Delete</span>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
