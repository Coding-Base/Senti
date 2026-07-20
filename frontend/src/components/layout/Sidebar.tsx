import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Layers,
  FileText,
  LogOut,
  Building,
  ChevronDown,
  User as UserIcon,
  Activity,
} from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";

export const Sidebar: React.FC = () => {
  const pathname = usePathname();
  const { user, activeWorkspace, workspaces, setActiveWorkspace, logout } =
    useAuthStore();
  const { brands, activeBrand, setActiveBrand } = useWorkspaceStore();
  const links = [
    { name: "Dashboard", path: "/", icon: LayoutDashboard },
    { name: "Influencer Roster", path: "/influencers", icon: Users },
    { name: "Campaigns", path: "/campaigns", icon: Layers },
    { name: "Reports & Export", path: "/reports", icon: FileText },
    { name: "System Analytics", path: "/analytics", icon: Activity },
  ];

  return (
    <aside className="w-64 bg-brand-card border-r border-brand-border flex flex-col h-screen fixed left-0 top-0 text-brand-text">
      {/* Brand Header */}
      <div className="p-6 border-b border-brand-border flex items-center justify-between">
        <span className="text-xl font-black tracking-wider text-brand-primary">
          SENTIMENTRI
        </span>
        <span className="bg-brand-primary/10 text-brand-primary text-xxs font-extrabold px-2 py-1 rounded">
          MVP
        </span>
      </div>

      {/* Selectors Section */}
      <div className="p-4 space-y-3 border-b border-brand-border">
        {/* Workspace Dropdown */}
        <div>
          <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-1">
            Active Workspace
          </label>
          <div className="relative">
            <select
              value={activeWorkspace?.id || ""}
              onChange={(e) => {
                const ws =
                  workspaces.find((w) => w.id === Number(e.target.value)) ||
                  null;
                setActiveWorkspace(ws);
              }}
              className="w-full bg-brand-bg border border-brand-border rounded-lg px-3 py-2 text-xs font-semibold text-brand-text appearance-none cursor-pointer focus:outline-none focus:border-brand-primary"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
            <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-brand-muted">
              <ChevronDown size={14} />
            </div>
          </div>
        </div>

        {/* Brand Client Selector (Only visible for Agency workspaces) */}
        {activeWorkspace?.type === "AGENCY" && (
          <div>
            <label className="text-xxs uppercase tracking-wider text-brand-muted font-bold block mb-1">
              Active Client
            </label>
            <div className="relative">
              <select
                value={activeBrand?.id || ""}
                onChange={(e) => {
                  const br =
                    brands.find((b) => b.id === Number(e.target.value)) || null;
                  setActiveBrand(br);
                }}
                className="w-full bg-brand-bg border border-brand-border rounded-lg px-3 py-2 text-xs font-semibold text-brand-text appearance-none cursor-pointer focus:outline-none focus:border-brand-primary"
              >
                <option value="">Select client brand...</option>
                {brands.map((br) => (
                  <option key={br.id} value={br.id}>
                    {br.name}
                  </option>
                ))}
              </select>
              <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-brand-muted">
                <ChevronDown size={14} />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Nav Links */}
      <nav className="flex-1 p-4 space-y-1">
        {links.map((link) => {
          const Icon = link.icon;
          const isActive = pathname === link.path;
          return (
            <Link
              key={link.path}
              href={link.path}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all duration-200 ${
                isActive
                  ? "bg-brand-primary/10 text-brand-primary border-l-4 border-brand-primary"
                  : "text-brand-muted hover:text-brand-text hover:bg-brand-bg"
              }`}
            >
              <Icon size={18} />
              {link.name}
            </Link>
          );
        })}
      </nav>

      {/* Footer Profile Details */}
      <div className="p-4 border-t border-brand-border flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <div className="bg-brand-border p-2 rounded-lg text-brand-primary">
            <UserIcon size={16} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-bold text-brand-text truncate">
              {user?.email}
            </div>
            <div className="text-xxs text-brand-muted uppercase font-bold">
              {user?.role} • {activeWorkspace?.type}
            </div>
          </div>
        </div>

        <button
          onClick={logout}
          className="flex items-center justify-center gap-2 w-full py-2 bg-brand-bg hover:bg-brand-border border border-brand-border rounded-lg text-xs font-bold text-sentiment-neg hover:text-red-500 transition-colors"
        >
          <LogOut size={14} />
          Sign Out
        </button>
      </div>
    </aside>
  );
};
