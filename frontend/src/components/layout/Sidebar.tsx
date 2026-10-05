'use client';

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  FileText,
  LogOut,
  Building2,
  ChevronDown,
  User as UserIcon,
  Activity,
  Settings,
  Plus,
  UserCheck,
  Megaphone,
} from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { useToastStore } from "@/stores/toastStore";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

export const Sidebar: React.FC = () => {
  const pathname = usePathname();
  const { user, activeWorkspace, workspaces, switchWorkspace, createWorkspace, logout } =
    useAuthStore();
  const { brands, activeBrand, setActiveBrand } = useWorkspaceStore();
  const { addToast } = useToastStore();

  const [isCreateWsOpen, setIsCreateWsOpen] = useState(false);
  const [newWsName, setNewWsName] = useState("");
  const [newWsType, setNewWsType] = useState<"BRAND" | "AGENCY">("BRAND");
  const [isSubmittingWs, setIsSubmittingWs] = useState(false);

  const links = [
    { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { name: "Influencer Roster", path: "/influencers", icon: Users },
    { name: "Campaigns", path: "/campaigns", icon: Megaphone },
    { name: "Reports & Export", path: "/reports", icon: FileText },
    { name: "System Analytics", path: "/analytics", icon: Activity },
    { name: "User Profile", path: "/profile", icon: UserIcon },
    { name: "Team & Members", path: "/settings/members", icon: UserCheck },
    { name: "Workspace Settings", path: "/settings", icon: Settings },
  ];

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim()) return;

    try {
      setIsSubmittingWs(true);
      const ws = await createWorkspace(newWsName.trim(), newWsType);
      addToast(`Workspace "${ws.name}" created successfully!`, "success");
      setNewWsName("");
      setIsCreateWsOpen(false);
    } catch (err: any) {
      addToast(err?.message || "Failed to create workspace", "error");
    } finally {
      setIsSubmittingWs(false);
    }
  };

  const username = user?.username || user?.email?.split('@')[0] || "blessingosimi";
  const displayName = [user?.first_name, user?.last_name].filter(Boolean).join(' ') || username;
  const userEmail = user?.email || "blessingosimi@gmail.com";
  const avatarUrl = user?.avatar_url || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80";

  return (
    <>
      <aside 
        className="w-72 bg-[var(--surface)] border-r border-[var(--line)] flex flex-col h-[calc(100vh-4rem)] fixed left-0 top-16 text-[var(--text)] z-40 select-none transition-colors"
        style={{ width: '18rem' }}
      >
        {/* Workspace & Client Selectors */}
        <div className="p-3.5 space-y-2.5 border-b border-[var(--line)]/70">
          {/* Active Workspace Selector Card */}
          <div className="bg-[var(--bg)] border border-[var(--line)] hover:border-slate-400 rounded-xl p-2.5 transition-all">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] uppercase tracking-wider text-[var(--muted)] font-semibold">
                Active Workspace
              </span>
              <button
                type="button"
                onClick={() => setIsCreateWsOpen(true)}
                className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-500 hover:text-amber-400 transition-colors"
                title="Create new workspace"
              >
                <Plus size={11} />
                <span>New</span>
              </button>
            </div>
            
            <div className="relative flex items-center gap-2.5 mt-0.5">
              <div className="w-7 h-7 rounded-lg bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center shrink-0 text-[var(--text)]">
                <Building2 size={14} />
              </div>
              <div className="flex-1 min-w-0">
                <select
                  value={activeWorkspace?.id || ""}
                  title={activeWorkspace ? `${activeWorkspace.name} (${activeWorkspace.type})` : 'Select Workspace'}
                  onChange={(e) => {
                    const wsId = Number(e.target.value);
                    if (wsId) switchWorkspace(wsId);
                  }}
                  className="w-full bg-transparent text-xs font-bold text-[var(--text)] appearance-none cursor-pointer focus:outline-none truncate pr-5"
                >
                  {workspaces.length > 0 ? (
                    workspaces.map((ws) => (
                      <option key={ws.id} value={ws.id} className="bg-[var(--surface)] text-[var(--text)]">
                        {ws.name} {ws.type ? `(${ws.type})` : ''}
                      </option>
                    ))
                  ) : (
                    <option value="" className="bg-[var(--surface)] text-[var(--text)]">
                      OGG SOLUTIONS (AGENCY)
                    </option>
                  )}
                </select>
              </div>
              <ChevronDown size={14} className="text-[var(--muted)] pointer-events-none absolute right-0" />
            </div>
          </div>

          {/* Active Client Selector Card */}
          <div className="bg-[var(--bg)] border border-[var(--line)] hover:border-slate-400 rounded-xl p-2.5 transition-all">
            <div className="text-[10px] uppercase tracking-wider text-[var(--muted)] font-semibold mb-1">
              Active Client
            </div>
            <div className="relative flex items-center gap-2.5 mt-0.5">
              <div className="w-7 h-7 rounded-lg bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center shrink-0 text-[var(--text)]">
                <UserIcon size={14} />
              </div>
              <div className="flex-1 min-w-0">
                <select
                  value={activeBrand?.id || ""}
                  onChange={(e) => {
                    const br = brands.find((b) => b.id === Number(e.target.value)) || null;
                    setActiveBrand(br);
                  }}
                  className="w-full bg-transparent text-xs font-bold text-[var(--text)] appearance-none cursor-pointer focus:outline-none truncate pr-5"
                >
                  <option value="" className="bg-[var(--surface)] text-[var(--text)]">
                    Top cafe
                  </option>
                  {brands.map((br) => (
                    <option key={br.id} value={br.id} className="bg-[var(--surface)] text-[var(--text)]">
                      {br.name}
                    </option>
                  ))}
                </select>
              </div>
              <ChevronDown size={14} className="text-[var(--muted)] pointer-events-none absolute right-0" />
            </div>
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 py-3 px-2 space-y-1 overflow-y-auto">
          {links.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.path || (link.path === '/dashboard' && pathname === '/');
            return (
              <Link
                key={link.path}
                href={link.path}
                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-200 relative group ${
                  isActive
                    ? "bg-amber-500/10 text-amber-500 border-l-[3px] border-amber-500 pl-2.5 font-bold"
                    : "text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--bg)]"
                }`}
              >
                <Icon 
                  size={16} 
                  className={`transition-colors shrink-0 ${
                    isActive ? "text-amber-500" : "text-[var(--muted)] group-hover:text-[var(--text)]"
                  }`} 
                />
                <span className="truncate">{link.name}</span>
              </Link>
            );
          })}
        </nav>

        {/* Footer Profile Details Card */}
        <div className="p-3 border-t border-[var(--line)] bg-[var(--surface)]">
          <div className="bg-[var(--bg)] border border-[var(--line)] p-2.5 rounded-xl flex items-center justify-between group">
            <Link 
              href="/profile"
              className="flex items-center gap-2.5 min-w-0 flex-1 hover:opacity-85 transition-opacity cursor-pointer mr-2"
              title="Manage User Profile"
            >
              <div className="w-8 h-8 rounded-full overflow-hidden ring-1 ring-[var(--line)] shrink-0 bg-slate-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img 
                  src={avatarUrl} 
                  alt={displayName} 
                  className="w-full h-full object-cover" 
                />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold text-[var(--text)] truncate group-hover:text-amber-500 transition-colors">
                  {displayName}
                </span>
                <span className="text-[10px] text-[var(--muted)] truncate">
                  {userEmail}
                </span>
              </div>
            </Link>
            <button
              onClick={logout}
              className="p-1.5 text-[var(--muted)] hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer shrink-0"
              title="Logout"
              aria-label="Logout"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      {/* Create Workspace Modal */}
      <Modal
        isOpen={isCreateWsOpen}
        onClose={() => {
          if (!isSubmittingWs) setIsCreateWsOpen(false);
        }}
        title="Create New Workspace"
      >
        <form onSubmit={handleCreateWorkspace} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
              Workspace Name
            </label>
            <input
              type="text"
              required
              value={newWsName}
              onChange={(e) => setNewWsName(e.target.value)}
              placeholder="e.g. OGG Solutions or Top cafe"
              className="w-full bg-[var(--bg)] border border-[var(--line)] rounded-lg px-3.5 py-2 text-sm text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
              Organization Type
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setNewWsType("BRAND")}
                className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                  newWsType === "BRAND"
                    ? "border-amber-500 bg-amber-500/10 text-amber-500 font-bold"
                    : "border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                <div className="font-semibold text-xs text-[var(--text)] mb-0.5">Brand</div>
                <div className="text-[10px] text-[var(--muted)]">Single business managing campaigns</div>
              </button>
              <button
                type="button"
                onClick={() => setNewWsType("AGENCY")}
                className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                  newWsType === "AGENCY"
                    ? "border-amber-500 bg-amber-500/10 text-amber-500 font-bold"
                    : "border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                <div className="font-semibold text-xs text-[var(--text)] mb-0.5">Agency</div>
                <div className="text-[10px] text-[var(--muted)]">Multi-client portfolio operations</div>
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-[var(--line)]">
            <Button
              type="button"
              variant="secondary"
              disabled={isSubmittingWs}
              onClick={() => setIsCreateWsOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isSubmittingWs || !newWsName.trim()}
              className="bg-amber-500 hover:bg-amber-600 text-[#070B12] font-bold"
            >
              {isSubmittingWs ? "Creating..." : "Create Workspace"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
};
