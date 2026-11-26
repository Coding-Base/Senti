'use client';

import React, { useState, useEffect } from 'react';
import { Crown, Mail, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, Panel, Pill, Select, buttonClass, cx } from '@/components/ui/kit';
import { useAuthStore } from '@/stores/authStore';
import { useToastStore } from '@/stores/toastStore';
import { api } from '@/lib/api';
import { WorkspaceMember, WorkspaceInvitation } from '@/lib/types';

type Role = 'ADMIN' | 'VIEWER';

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: 'ADMIN', label: 'Admin: edit and invite' },
  { value: 'VIEWER', label: 'Viewer: read only' },
];
const INVITE_ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: 'VIEWER', label: 'Viewer: view analytics and reports' },
  { value: 'ADMIN', label: 'Admin: add creators, edit campaigns, invite' },
];
const INPUT = 'h-10 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--accent)]';

export default function WorkspaceMembersPage() {
  const { activeWorkspace } = useAuthStore();
  const { addToast } = useToastStore();
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Invite modal
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Role>('VIEWER');
  const [isSendingInvite, setIsSendingInvite] = useState(false);

  // Remove member modal
  const [memberToRemove, setMemberToRemove] = useState<WorkspaceMember | null>(null);
  const [isRemovingMember, setIsRemovingMember] = useState(false);

  // Revoke invite modal
  const [inviteToRevoke, setInviteToRevoke] = useState<WorkspaceInvitation | null>(null);
  const [isRevokingInvite, setIsRevokingInvite] = useState(false);

  const fetchMembersAndInvites = async () => {
    if (!activeWorkspace?.id) return;
    try {
      setIsLoading(true);
      const [membersData, invitesData] = await Promise.all([
        api.get<WorkspaceMember[]>(`/auth/workspaces/${activeWorkspace.id}/members/`),
        api.get<WorkspaceInvitation[]>(`/auth/workspaces/${activeWorkspace.id}/invitations/`),
      ]);
      setMembers(membersData);
      setInvitations(invitesData);
    } catch (err: any) {
      addToast(err.message || 'Failed to load team data.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchMembersAndInvites(); }, [activeWorkspace?.id]);

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace?.id || !inviteEmail) return;
    try {
      setIsSendingInvite(true);
      await api.post(`/auth/workspaces/${activeWorkspace.id}/invitations/`, { email: inviteEmail, role: inviteRole });
      addToast(`Invitation sent to ${inviteEmail}.`, 'success');
      setInviteEmail('');
      setIsInviteModalOpen(false);
      fetchMembersAndInvites();
    } catch (err: any) {
      addToast(err.message || 'Failed to send invitation.', 'error');
    } finally {
      setIsSendingInvite(false);
    }
  };

  const handleUpdateRole = async (memberId: number, newRole: Role) => {
    if (!activeWorkspace?.id) return;
    try {
      await api.patch(`/auth/workspaces/${activeWorkspace.id}/members/${memberId}/`, { role: newRole });
      addToast('Member role updated successfully.', 'success');
      fetchMembersAndInvites();
    } catch (err: any) {
      addToast(err.message || 'Failed to update role.', 'error');
    }
  };

  const handleRemoveMember = (member: WorkspaceMember) => {
    if (!activeWorkspace?.id) return;
    if (member.is_owner) {
      addToast('The workspace owner cannot be removed.', 'warning');
      return;
    }
    setMemberToRemove(member);
  };

  const confirmRemoveMember = async () => {
    if (!activeWorkspace?.id || !memberToRemove) return;
    try {
      setIsRemovingMember(true);
      await api.delete(`/auth/workspaces/${activeWorkspace.id}/members/${memberToRemove.id}/remove/`);
      addToast(`${memberToRemove.email} has been removed from workspace.`, 'success');
      setMemberToRemove(null);
      fetchMembersAndInvites();
    } catch (err: any) {
      addToast(err.message || 'Failed to remove member.', 'error');
    } finally {
      setIsRemovingMember(false);
    }
  };

  const handleRevokeInvite = (inv: WorkspaceInvitation) => {
    if (!activeWorkspace?.id) return;
    setInviteToRevoke(inv);
  };

  const confirmRevokeInvite = async () => {
    if (!activeWorkspace?.id || !inviteToRevoke) return;
    try {
      setIsRevokingInvite(true);
      await api.delete(`/auth/workspaces/${activeWorkspace.id}/invitations/${inviteToRevoke.id}/revoke/`);
      addToast(`Invitation for ${inviteToRevoke.email} revoked.`, 'info');
      setInviteToRevoke(null);
      fetchMembersAndInvites();
    } catch (err: any) {
      addToast(err.message || 'Failed to revoke invite.', 'error');
    } finally {
      setIsRevokingInvite(false);
    }
  };

  const closeInvite = () => setIsInviteModalOpen(false);

  return (
    <div className="mx-auto max-w-[1100px] space-y-6 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium leading-[34px] tracking-[-0.02em]">Team and members</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Manage roles and invitations for <span className="font-medium text-[var(--text)]">{activeWorkspace?.name}</span>.
          </p>
        </div>
        <button type="button" onClick={() => setIsInviteModalOpen(true)} className={buttonClass({ variant: 'primary' })}>
          <UserPlus size={16} /> Invite member
        </button>
      </header>

      {/* Members */}
      <Panel className="p-0">
        <div className="flex items-center justify-between p-5 pb-3">
          <h2 className="text-base font-medium">Members <span className="text-[var(--muted)]">({members.length})</span></h2>
          <button type="button" onClick={fetchMembersAndInvites} className={buttonClass({ variant: 'ghost', size: 'sm' })}>
            <RefreshCw size={13} className={cx(isLoading && 'animate-spin')} /> Refresh
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="text-[13px] text-[var(--muted)]">
                <th className="px-6 py-3 font-normal">User</th>
                <th className="px-6 py-3 font-normal">Role</th>
                <th className="px-6 py-3 font-normal">Joined</th>
                <th className="px-6 py-3 text-right font-normal"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.id} className="border-t border-[var(--line)] transition-colors hover:bg-[var(--surface-hover)]">
                  <td className="px-6 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-medium text-[var(--accent-text)]">
                        {member.email.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-medium">{member.email}</span>
                          {member.is_owner && <Pill tone="warn"><Crown size={10} /> Owner</Pill>}
                        </div>
                        <span className="text-xs text-[var(--muted)]">{member.username}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-3.5">
                    {member.is_owner ? (
                      <span className="text-[13px] text-[var(--muted)]">Owner, full access</span>
                    ) : (
                      <Select value={member.role as Role} onChange={(r) => handleUpdateRole(member.id, r)} options={ROLE_OPTIONS} size="sm" />
                    )}
                  </td>
                  <td className="whitespace-nowrap px-6 py-3.5 text-[13px] text-[var(--muted)]">{new Date(member.joined_at).toLocaleDateString()}</td>
                  <td className="px-6 py-3.5 text-right">
                    {!member.is_owner && (
                      <button type="button" onClick={() => handleRemoveMember(member)} title="Remove member" aria-label={`Remove ${member.email}`} className="rounded-lg p-2 text-[var(--muted)] transition-colors hover:bg-[var(--neg-soft)] hover:text-[var(--neg)] cursor-pointer">
                        <Trash2 size={16} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {members.length === 0 && !isLoading && (
                <tr><td colSpan={4} className="px-6 py-8 text-center text-[var(--muted)]">No members in this workspace.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Pending invitations */}
      <Panel className="p-0">
        <div className="p-5 pb-3">
          <h2 className="text-base font-medium">Pending invitations <span className="text-[var(--muted)]">({invitations.length})</span></h2>
        </div>
        {invitations.length === 0 ? (
          <div className="p-5 pt-0"><EmptyState title="No pending invitations" text="Everyone you invited has joined." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="text-[13px] text-[var(--muted)]">
                  <th className="px-6 py-3 font-normal">Email</th>
                  <th className="px-6 py-3 font-normal">Role</th>
                  <th className="px-6 py-3 font-normal">Invited by</th>
                  <th className="px-6 py-3 font-normal">Status</th>
                  <th className="px-6 py-3 text-right font-normal"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {invitations.map((inv) => (
                  <tr key={inv.id} className="border-t border-[var(--line)] transition-colors hover:bg-[var(--surface-hover)]">
                    <td className="px-6 py-3.5 font-medium"><span className="flex items-center gap-2"><Mail size={14} className="text-[var(--muted)]" />{inv.email}</span></td>
                    <td className="px-6 py-3.5"><Pill>{inv.role === 'ADMIN' ? 'Admin' : inv.role === 'VIEWER' ? 'Viewer' : inv.role}</Pill></td>
                    <td className="px-6 py-3.5 text-[13px] text-[var(--muted)]">{inv.invited_by_email}</td>
                    <td className="px-6 py-3.5"><Pill tone="warn">Pending</Pill></td>
                    <td className="px-6 py-3.5 text-right">
                      <button type="button" onClick={() => handleRevokeInvite(inv)} className="text-[13px] font-medium text-[var(--neg)] hover:underline cursor-pointer">Revoke</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Invite modal */}
      <Modal isOpen={isInviteModalOpen} onClose={closeInvite} title="Invite new member">
        <form onSubmit={handleSendInvite} className="space-y-4">
          <p className="text-[13px] text-[var(--muted)]">
            They will receive an email with a one-time link to join <span className="font-medium text-[var(--text)]">{activeWorkspace?.name}</span>.
          </p>
          <div>
            <label htmlFor="invite-email" className="mb-1.5 block text-[13px] text-[var(--muted)]">Email address</label>
            <input id="invite-email" type="email" required value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="colleague@company.com" className={INPUT} />
          </div>
          <div>
            <span className="mb-1.5 block text-[13px] text-[var(--muted)]">Role</span>
            <Select className="w-full [&>button]:w-full [&>button]:justify-between" value={inviteRole} onChange={setInviteRole} options={INVITE_ROLE_OPTIONS} />
          </div>
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button type="button" onClick={closeInvite} className={buttonClass()}>Cancel</button>
            <button type="submit" disabled={isSendingInvite || !inviteEmail} className={buttonClass({ variant: 'primary' })}>
              {isSendingInvite ? 'Sending…' : 'Send invitation'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Remove Member Confirmation Modal */}
      {memberToRemove && (
        <Modal isOpen={!!memberToRemove} onClose={() => setMemberToRemove(null)} title="Remove team member">
          <div className="space-y-4">
            <p className="text-sm text-[var(--muted)] leading-relaxed">
              Are you sure you want to remove <span className="font-semibold text-[var(--text)]">{memberToRemove.email}</span> from <span className="font-semibold text-[var(--text)]">{activeWorkspace?.name}</span>? They will lose access to all campaigns, creators, and reports in this workspace.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setMemberToRemove(null)} className={buttonClass()}>Cancel</button>
              <button
                type="button"
                disabled={isRemovingMember}
                onClick={confirmRemoveMember}
                className={buttonClass({ variant: 'danger' })}
              >
                {isRemovingMember ? 'Removing…' : 'Remove member'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Revoke Invite Confirmation Modal */}
      {inviteToRevoke && (
        <Modal isOpen={!!inviteToRevoke} onClose={() => setInviteToRevoke(null)} title="Revoke invitation">
          <div className="space-y-4">
            <p className="text-sm text-[var(--muted)] leading-relaxed">
              Are you sure you want to revoke the pending invitation for <span className="font-semibold text-[var(--text)]">{inviteToRevoke.email}</span>? The link sent to them will be invalidated immediately.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setInviteToRevoke(null)} className={buttonClass()}>Cancel</button>
              <button
                type="button"
                disabled={isRevokingInvite}
                onClick={confirmRevokeInvite}
                className={buttonClass({ variant: 'danger' })}
              >
                {isRevokingInvite ? 'Revoking…' : 'Revoke invitation'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
