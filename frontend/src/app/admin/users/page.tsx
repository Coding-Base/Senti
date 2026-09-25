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
} from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { useAdminAuthStore } from '@/stores/adminAuthStore';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { DataTable, Column } from '@/components/admin/DataTable';
import { AdminUser, AdminRole } from '@/lib/types';

export default function AdminUsersPage() {
  const { adminUser } = useAdminAuthStore();
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [adminRoleFilter, setAdminRoleFilter] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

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

  useEffect(() => {
    loadUsers(1);
  }, [roleFilter, adminRoleFilter]);

  const handleToggleActive = async (user: AdminUser) => {
    try {
      await adminApi.post(`/users/${user.id}/toggle-active/`);
      setSuccessMsg(`User ${user.email} status toggled.`);
      loadUsers();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to toggle status.');
    }
  };

  const handleSetAdminRole = async (user: AdminUser, newRole: AdminRole) => {
    try {
      await adminApi.post(`/users/${user.id}/set-admin-role/`, { admin_role: newRole });
      setSuccessMsg(`Assigned role [${newRole}] to ${user.email}.`);
      loadUsers();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to set admin role.');
    }
  };

  const columns: Column<AdminUser>[] = [
    {
      key: 'email',
      header: 'User Account',
      render: (u) => (
        <div className="min-w-0">
          <span className="font-bold text-xs truncate block">{u.email}</span>
          <span className="text-[10px] text-slate-500 font-mono block">@{u.username}</span>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Workspace Role',
      render: (u) => (
        <span
          className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${
            u.role === 'ADMIN'
              ? 'bg-purple-500/15 text-purple-400 border-purple-500/30'
              : 'bg-slate-500/15 text-slate-400 border-slate-500/30'
          }`}
        >
          {u.role}
        </span>
      ),
    },
    {
      key: 'admin_role',
      header: 'Platform Admin',
      render: (u) => (
        <div>
          {u.is_platform_admin ? (
            <span
              className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border tracking-wider ${
                u.admin_role === 'SUPER_ADMIN'
                  ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                  : u.admin_role === 'DEVELOPER'
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                  : 'bg-blue-500/15 text-blue-400 border-blue-500/30'
              }`}
            >
              {u.admin_role || 'ADMIN'}
            </span>
          ) : (
            <span className="text-[10px] text-slate-500 font-medium">Standard User</span>
          )}
        </div>
      ),
    },
    {
      key: 'workspaces',
      header: 'Workspaces',
      align: 'center',
      render: (u) => (
        <span className="font-mono text-xs font-bold text-slate-400">
          {u.owned_workspaces_count + u.memberships_count}
        </span>
      ),
    },
    {
      key: 'is_active',
      header: 'Account Status',
      render: (u) => (
        <span
          className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded ${
            u.is_active
              ? 'bg-emerald-500/15 text-emerald-400'
              : 'bg-rose-500/15 text-rose-400'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${u.is_active ? 'bg-emerald-400' : 'bg-rose-400'}`} />
          {u.is_active ? 'Active' : 'Suspended'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Admin Actions',
      align: 'right',
      render: (u) => (
        <div className="flex items-center justify-end gap-2">
          {isSuperAdmin && (
            <select
              value={u.admin_role || ''}
              onChange={(e) => handleSetAdminRole(u, e.target.value as AdminRole)}
              className={`text-[10px] font-bold rounded-lg px-2 py-1 border transition-colors cursor-pointer ${
                isDark
                  ? 'bg-[#141722] border-white/[0.08] text-slate-300'
                  : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}
            >
              <option value="SUPPORT">Tier: Support</option>
              <option value="DEVELOPER">Tier: Developer</option>
              <option value="SUPER_ADMIN">Tier: Super Admin</option>
            </select>
          )}

          <button
            onClick={() => handleToggleActive(u)}
            className={`p-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
              u.is_active
                ? 'hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 border-white/[0.08]'
                : 'hover:bg-emerald-500/20 text-slate-400 hover:text-emerald-400 border-white/[0.08]'
            }`}
            title={u.is_active ? 'Suspend User Account' : 'Reactivate User Account'}
          >
            {u.is_active ? <UserX size={14} /> : <UserCheck size={14} />}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5 border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
            <Users className="text-rose-500" size={24} /> User Directory & Access Control
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Audit, provision, and configure operational access tiers for platform accounts.
          </p>
        </div>

        <button
          onClick={() => loadUsers(page)}
          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
            isDark
              ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <RefreshCw size={13} className={isLoading ? 'animate-spin text-rose-500' : ''} />
          <span>Refresh List</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
          {successMsg}
        </div>
      )}

      {/* Users DataTable */}
      <DataTable
        columns={columns}
        data={users}
        isLoading={isLoading}
        searchPlaceholder="Search email or username..."
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          loadUsers(1);
        }}
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        onPageChange={(p) => {
          setPage(p);
          loadUsers(p);
        }}
        filterComponent={
          <div className="flex items-center gap-2">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className={`text-xs rounded-xl px-2.5 py-1.5 border font-bold ${
                isDark ? 'bg-[#141722] border-white/[0.08] text-slate-300' : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              <option value="">All Roles</option>
              <option value="ADMIN">Workspace Admin</option>
              <option value="VIEWER">Workspace Viewer</option>
            </select>

            <select
              value={adminRoleFilter}
              onChange={(e) => setAdminRoleFilter(e.target.value)}
              className={`text-xs rounded-xl px-2.5 py-1.5 border font-bold ${
                isDark ? 'bg-[#141722] border-white/[0.08] text-slate-300' : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              <option value="">All Admin Tiers</option>
              <option value="SUPER_ADMIN">Super Admin</option>
              <option value="DEVELOPER">Developer</option>
              <option value="SUPPORT">Support</option>
            </select>
          </div>
        }
      />
    </div>
  );
}
