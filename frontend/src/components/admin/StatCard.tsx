'use client';

import React from 'react';
import { LucideIcon, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { useAdminThemeStore } from '@/stores/adminThemeStore';

interface StatCardProps {
  title: string;
  subtitle?: string;
  value: string | number;
  icon: LucideIcon;
  trend?: string;
  trendDirection?: 'up' | 'down' | 'neutral';
  progress?: {
    current: number;
    total: number;
    label?: string;
  };
  accentColor?: 'rose' | 'amber' | 'emerald' | 'blue' | 'purple' | 'indigo';
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  subtitle,
  value,
  icon: Icon,
  trend,
  trendDirection = 'neutral',
  progress,
  accentColor = 'amber',
  onClick,
}) => {
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const getColorClasses = () => {
    switch (accentColor) {
      case 'rose':
      case 'amber':
        return {
          iconBg: isDark ? 'bg-amber-500/10 text-amber-400 border-amber-500/25' : 'bg-amber-50 text-amber-600 border-amber-200',
          hoverBorder: 'hover:border-amber-500/40',
          progressFill: 'bg-gradient-to-r from-amber-500 to-amber-600',
        };
      case 'amber':
        return {
          iconBg: isDark ? 'bg-amber-500/10 text-amber-400 border-amber-500/25' : 'bg-amber-50 text-amber-600 border-amber-200',
          hoverBorder: 'hover:border-amber-500/40',
          progressFill: 'bg-amber-500',
        };
      case 'emerald':
        return {
          iconBg: isDark ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25' : 'bg-emerald-50 text-emerald-600 border-emerald-200',
          hoverBorder: 'hover:border-emerald-500/40',
          progressFill: 'bg-emerald-500',
        };
      case 'blue':
        return {
          iconBg: isDark ? 'bg-blue-500/10 text-blue-400 border-blue-500/25' : 'bg-blue-50 text-blue-600 border-blue-200',
          hoverBorder: 'hover:border-blue-500/40',
          progressFill: 'bg-blue-500',
        };
      default:
        return {
          iconBg: isDark ? 'bg-zinc-800 text-zinc-100 border-zinc-700' : 'bg-zinc-100 text-zinc-900 border-zinc-200',
          hoverBorder: isDark ? 'hover:border-zinc-600' : 'hover:border-zinc-400',
          progressFill: isDark ? 'bg-zinc-200' : 'bg-zinc-800',
        };
    }
  };

  const colors = getColorClasses();
  const pct = progress ? Math.min(100, Math.round((progress.current / (progress.total || 1)) * 100)) : 0;

  return (
    <div
      onClick={onClick}
      className={`p-5 rounded-2xl border transition-all duration-200 flex flex-col justify-between ${
        onClick ? 'cursor-pointer hover:scale-[1.01]' : ''
      } ${
        isDark
          ? `bg-[#0D0F16] border-white/[0.08] ${colors.hoverBorder} shadow-sm`
          : `bg-white border-slate-200 ${colors.hoverBorder} shadow-sm`
      }`}
    >
      {/* Top Header */}
      <div className="flex items-start justify-between">
        <div>
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-400 block">
            {title}
          </span>
          {subtitle && (
            <span className="text-[11px] text-slate-600 dark:text-slate-400 font-semibold block mt-0.5">
              {subtitle}
            </span>
          )}
        </div>
        <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${colors.iconBg}`}>
          <Icon size={17} />
        </div>
      </div>

      {/* Value Display */}
      <div className="my-3">
        <span
          className={`text-2xl sm:text-3xl font-black font-mono tracking-tight block ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}
        >
          {value}
        </span>
      </div>

      {/* Progress or Trend Sub-strip */}
      {progress && (
        <div className="space-y-1.5 pt-1">
          <div className={`w-full ${isDark ? 'bg-slate-800/40 border-white/[0.04]' : 'bg-slate-100 border-slate-200'} h-1.5 rounded-full overflow-hidden border`}>
            <div className={`h-full rounded-full ${colors.progressFill}`} style={{ width: `${pct}%` }} />
          </div>
          <div className="flex justify-between text-[10px] text-slate-500 font-mono font-bold">
            <span>{progress.label || 'Budget Used'}</span>
            <span>{pct}%</span>
          </div>
        </div>
      )}

      {trend && (
        <div className="flex items-center gap-1 text-[11px] font-bold pt-1">
          {trendDirection === 'up' ? (
            <span className="text-emerald-500 flex items-center gap-0.5">
              <ArrowUpRight size={13} /> {trend}
            </span>
          ) : trendDirection === 'down' ? (
            <span className="text-rose-500 flex items-center gap-0.5">
              <ArrowDownRight size={13} /> {trend}
            </span>
          ) : (
            <span className="text-slate-400">{trend}</span>
          )}
          <span className="text-[10px] text-slate-500 font-normal">vs prev period</span>
        </div>
      )}
    </div>
  );
};
