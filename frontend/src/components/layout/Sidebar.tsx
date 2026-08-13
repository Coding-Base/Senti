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
  Flame,
  Settings,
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
    { name: "Workspace Settings", path: "/settings", icon: Settings },
  ];

  return (
    <aside className="w-64 bg-brand-card border-r border-brand-border flex flex-col h-screen fixed left-0 top-0 text-brand-text">
      {/* Brand Header */}
      <div className="p-6 border-b border-brand-border flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-brand-primary/10 flex items-center justify-center">
          <Flame className="text-brand-primary fill-brand-primary/20" size={18} />
        </div>
        <span className="text-xl font-bold tracking-wide text-white">
          Sentimentri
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
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
                isActive
                  ? "bg-brand-primary text-white"
                  : "text-brand-muted hover:text-brand-text hover:bg-brand-bg/50"
              }`}
            >
              <Icon size={18} className={isActive ? "text-white" : "text-brand-muted"} />
              {link.name}
            </Link>
          );
        })}
      </nav>

      {/* Footer Profile Details */}
      <div className="p-4 border-t border-brand-border space-y-2">
        <div className="flex items-center justify-between p-2 rounded-xl hover:bg-brand-bg/50 cursor-pointer transition-colors group">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full overflow-hidden bg-brand-border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="https://i.pravatar.cc/150?u=a042581f4e29026704d" alt="User" className="w-full h-full object-cover" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-brand-text truncate max-w-[80px]">
                {user?.email?.split('@')[0] || "User"}
              </span>
              <span className="text-[9px] text-brand-muted">Pro Plan</span>
            </div>
          </div>
          <button
            onClick={logout}
            className="p-1.5 hover:bg-sentiment-neg/10 text-brand-muted hover:text-sentiment-neg rounded-lg transition-colors cursor-pointer"
            title="Logout"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
};
