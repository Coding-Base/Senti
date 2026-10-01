'use client';

import React, { useState, useEffect } from 'react';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { WorkspaceMember, WorkspaceInvitation } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import {
  Users,
  UserPlus,
  Shield,
  Trash2,
  RefreshCw,
  Mail,
  Crown,
  CheckCircle2,
  AlertCircle,
  Clock,
} from 'lucide-react';

export default function WorkspaceMembersPage() {
  const { activeWorkspace } = useAuthStore();

  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Invite modal state
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'ADMIN' | 'VIEWER'>('VIEWER');
  const [isSendingInvite, setIsSendingInvite] = useState(false);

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
      setFeedbackMsg({ type: 'error', text: err.message || 'Failed to load team data.' });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMembersAndInvites();
  }, [activeWorkspace?.id]);

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace?.id || !inviteEmail) return;

    try {
      setIsSendingInvite(true);
      setFeedbackMsg(null);
      await api.post(`/auth/workspaces/${activeWorkspace.id}/invitations/`, {
        email: inviteEmail,
        role: inviteRole,
      });
      setFeedbackMsg({ type: 'success', text: `Invitation sent to ${inviteEmail}.` });
      setInviteEmail('');
      setIsInviteModalOpen(false);
      fetchMembersAndInvites();
    } catch (err: any) {
      setFeedbackMsg({ type: 'error', text: err.message || 'Failed to send invitation.' });
    } finally {
      setIsSendingInvite(false);
    }
  };

  const handleUpdateRole = async (memberId: number, newRole: 'ADMIN' | 'VIEWER') => {
    if (!activeWorkspace?.id) return;
    try {
      await api.patch(`/auth/workspaces/${activeWorkspace.id}/members/${memberId}/`, {
        role: newRole,
      });
      setFeedbackMsg({ type: 'success', text: 'Member role updated.' });
      fetchMembersAndInvites();
    } catch (err: any) {
      setFeedbackMsg({ type: 'error', text: err.message || 'Failed to update role.' });
    }
  };

  const handleRemoveMember = async (member: WorkspaceMember) => {
    if (!activeWorkspace?.id) return;
    if (member.is_owner) {
      setFeedbackMsg({ type: 'error', text: 'The workspace owner cannot be removed.' });
      return;
    }

    if (!confirm(`Are you sure you want to remove ${member.email} from this workspace?`)) return;

    try {
      await api.delete(`/auth/workspaces/${activeWorkspace.id}/members/${member.id}/remove/`);
      setFeedbackMsg({ type: 'success', text: `${member.email} has been removed.` });
      fetchMembersAndInvites();
    } catch (err: any) {
      setFeedbackMsg({ type: 'error', text: err.message || 'Failed to remove member.' });
    }
  };

  const handleRevokeInvite = async (inviteId: number) => {
    if (!activeWorkspace?.id) return;
    try {
      await api.delete(`/auth/workspaces/${activeWorkspace.id}/invitations/${inviteId}/revoke/`);
      setFeedbackMsg({ type: 'success', text: 'Invitation revoked.' });
      fetchMembersAndInvites();
    } catch (err: any) {
      setFeedbackMsg({ type: 'error', text: err.message || 'Failed to revoke invite.' });
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-brand-border/60 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Users className="text-brand-primary" size={24} />
            <h1 className="text-2xl font-bold text-white tracking-tight">Team & Members</h1>
          </div>
          <p className="text-sm text-brand-muted">
            Manage members, role permissions, and email invitations for{' '}
            <span className="text-brand-text font-semibold">{activeWorkspace?.name}</span>
          </p>
        </div>

        <Button
          onClick={() => setIsInviteModalOpen(true)}
          className="flex items-center gap-2 bg-brand-primary hover:bg-brand-primary/90 text-white font-medium px-4 py-2 rounded-lg text-sm transition"
        >
          <UserPlus size={16} />
          <span>Invite Member</span>
        </Button>
      </div>

      {/* Feedback Banner */}
      {feedbackMsg && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between gap-3 text-sm ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
              : 'bg-red-500/10 border-red-500/20 text-red-400'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedbackMsg.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{feedbackMsg.text}</span>
          </div>
          <button onClick={() => setFeedbackMsg(null)} className="text-xs hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Active Members Card */}
      <div className="bg-brand-card border border-brand-border rounded-2xl overflow-hidden shadow-sm">
        <div className="p-5 border-b border-brand-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield size={18} className="text-brand-muted" />
            <h2 className="text-base font-bold text-white">Active Members ({members.length})</h2>
          </div>
          <button
            onClick={fetchMembersAndInvites}
            className="text-xs text-brand-muted hover:text-brand-text flex items-center gap-1 transition"
          >
            <RefreshCw size={12} className={isLoading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-brand-bg/50 text-xxs uppercase tracking-wider text-brand-muted border-b border-brand-border">
              <tr>
                <th className="px-6 py-3 font-semibold">User</th>
                <th className="px-6 py-3 font-semibold">Role</th>
                <th className="px-6 py-3 font-semibold">Joined Date</th>
                <th className="px-6 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border/60">
              {members.map((member) => (
                <tr key={member.id} className="hover:bg-brand-bg/20 transition">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-brand-primary/10 border border-brand-primary/20 flex items-center justify-center text-xs font-bold text-brand-primary">
                        {member.email.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-brand-text">{member.email}</span>
                          {member.is_owner && (
                            <span className="flex items-center gap-1 text-xxs bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded-full font-bold">
                              <Crown size={10} />
                              Owner
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-brand-muted">{member.username}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    {member.is_owner ? (
                      <span className="text-xs font-semibold text-brand-muted">Owner (Full Access)</span>
                    ) : (
                      <select
                        value={member.role}
                        onChange={(e) => handleUpdateRole(member.id, e.target.value as any)}
                        className="bg-brand-bg border border-brand-border rounded-md px-2.5 py-1 text-xs text-brand-text focus:outline-none focus:border-brand-primary cursor-pointer"
                      >
                        <option value="ADMIN">Admin (Full Edit & Invites)</option>
                        <option value="VIEWER">Viewer (Read Only)</option>
                      </select>
                    )}
                  </td>
                  <td className="px-6 py-4 text-xs text-brand-muted">
                    {new Date(member.joined_at).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 text-right">
                    {!member.is_owner && (
                      <button
                        onClick={() => handleRemoveMember(member)}
                        className="text-brand-muted hover:text-red-400 p-1.5 rounded-md hover:bg-red-500/10 transition"
                        title="Remove member"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {members.length === 0 && !isLoading && (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-sm text-brand-muted">
                    No members found in this workspace.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pending Invitations Card */}
      <div className="bg-brand-card border border-brand-border rounded-2xl overflow-hidden shadow-sm">
        <div className="p-5 border-b border-brand-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock size={18} className="text-brand-muted" />
            <h2 className="text-base font-bold text-white">Pending Invitations ({invitations.length})</h2>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-brand-bg/50 text-xxs uppercase tracking-wider text-brand-muted border-b border-brand-border">
              <tr>
                <th className="px-6 py-3 font-semibold">Invitee Email</th>
                <th className="px-6 py-3 font-semibold">Assigned Role</th>
                <th className="px-6 py-3 font-semibold">Invited By</th>
                <th className="px-6 py-3 font-semibold">Status</th>
                <th className="px-6 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border/60">
              {invitations.map((inv) => (
                <tr key={inv.id} className="hover:bg-brand-bg/20 transition">
                  <td className="px-6 py-4 font-medium text-brand-text">
                    <div className="flex items-center gap-2">
                      <Mail size={14} className="text-brand-muted" />
                      <span>{inv.email}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-xs font-semibold">
                    <span className="bg-brand-bg border border-brand-border px-2 py-0.5 rounded text-brand-text">
                      {inv.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-xs text-brand-muted">{inv.invited_by_email}</td>
                  <td className="px-6 py-4 text-xs">
                    <span className="bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded-full font-medium">
                      Pending
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => handleRevokeInvite(inv.id)}
                      className="text-xs text-red-400 hover:text-red-300 hover:underline transition"
                    >
                      Revoke
                    </button>
                  </td>
                </tr>
              ))}
              {invitations.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-sm text-brand-muted">
                    No pending invitations. All invited members have joined!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invite Member Modal */}
      <Modal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        title="Invite New Member"
      >
        <form onSubmit={handleSendInvite} className="space-y-4">
          <p className="text-xs text-brand-muted">
            The user will receive an email with a secure one-time authorization link to join{' '}
            <span className="text-white font-medium">{activeWorkspace?.name}</span>.
          </p>

          <div>
            <label className="text-xs text-brand-muted font-medium block mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="colleague@company.com"
              className="w-full bg-brand-bg border border-brand-border rounded-lg px-3 py-2 text-sm text-brand-text placeholder-brand-muted/40 focus:outline-none focus:border-brand-primary"
            />
          </div>

          <div>
            <label className="text-xs text-brand-muted font-medium block mb-1">
              Assign Role
            </label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as any)}
              className="w-full bg-brand-bg border border-brand-border rounded-lg px-3 py-2 text-sm text-brand-text focus:outline-none focus:border-brand-primary cursor-pointer"
            >
              <option value="VIEWER">Viewer — Can view campaign analytics & reports</option>
              <option value="ADMIN">Admin — Can add influencers, edit campaigns & invite members</option>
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
              className="bg-brand-primary hover:bg-brand-primary/90 text-white text-xs font-semibold px-4 py-2 rounded-lg"
            >
              {isSendingInvite ? 'Sending Invite...' : 'Send Invitation'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
