'use client';

import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Layers,
} from 'lucide-react';
import { useAdminThemeStore } from '@/stores/adminThemeStore';

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  isLoading?: boolean;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  page?: number;
  totalPages?: number;
  totalCount?: number;
  onPageChange?: (page: number) => void;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  filterComponent?: React.ReactNode;
  actionComponent?: React.ReactNode;
  emptyMessage?: string;
}

export function DataTable<T extends Record<string, any>>({
  columns,
  data,
  isLoading,
  searchPlaceholder = 'Search records...',
  searchValue,
  onSearchChange,
  page = 1,
  totalPages = 1,
  totalCount,
  onPageChange,
  sortBy,
  sortOrder,
  onSort,
  filterComponent,
  actionComponent,
  emptyMessage = 'No matching records discovered.',
}: DataTableProps<T>) {
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  return (
    <div
      className={`rounded-2xl border transition-colors duration-200 overflow-hidden flex flex-col ${
        isDark
          ? 'bg-[#0D0F16] border-white/[0.08] shadow-sm'
          : 'bg-white border-slate-200 shadow-sm'
      }`}
    >
      {/* Top Filter & Search Bar */}
      {(onSearchChange || filterComponent || actionComponent) && (
        <div
          className={`p-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isDark ? 'border-white/[0.06] bg-white/[0.01]' : 'border-slate-100 bg-slate-50/50'
          }`}
        >
          <div className="flex flex-wrap items-center gap-3 flex-1">
            {onSearchChange && (
              <div className="relative w-full sm:w-64">
                <input
                  type="text"
                  value={searchValue || ''}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  className={`w-full text-xs rounded-xl pl-8 pr-3 py-2 border transition-all focus:outline-none focus:border-amber-500 font-sans ${
                    isDark
                      ? 'bg-white/[0.03] border-white/[0.08] text-white placeholder-slate-500'
                      : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400'
                  }`}
                />
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
              </div>
            )}
            {filterComponent}
          </div>

          {actionComponent && <div className="flex items-center gap-2">{actionComponent}</div>}
        </div>
      )}

      {/* Table Content */}
      <div className="overflow-x-auto flex-1">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr
              className={`border-b text-[11px] font-black uppercase tracking-wider ${
                isDark
                  ? 'border-white/[0.08] bg-white/[0.02] text-slate-400'
                  : 'border-slate-200 bg-slate-100/80 text-slate-800'
              }`}
            >
              {columns.map((col) => {
                const isCurrentSort = sortBy === col.key;
                return (
                  <th
                    key={col.key}
                    onClick={() => col.sortable && onSort && onSort(col.key)}
                    className={`py-3 px-4 ${
                      col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                    } ${col.sortable ? 'cursor-pointer select-none hover:text-amber-400 transition-colors' : ''} ${
                      col.className || ''
                    }`}
                  >
                    <div
                      className={`inline-flex items-center gap-1.5 ${
                        col.align === 'right' ? 'justify-end' : col.align === 'center' ? 'justify-center' : 'justify-start'
                      }`}
                    >
                      <span>{col.header}</span>
                      {col.sortable && (
                        <span className="text-slate-500">
                          {isCurrentSort ? (
                            sortOrder === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />
                          ) : (
                            <ArrowUpDown size={11} className="opacity-40" />
                          )}
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className={`divide-y font-medium ${isDark ? 'divide-white/[0.04]' : 'divide-slate-100'}`}>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  {columns.map((c, j) => (
                    <td key={j} className="py-3 px-4">
                      <div className={`h-4 rounded ${isDark ? 'bg-white/[0.05]' : 'bg-slate-200'}`} />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-12 text-center text-slate-500 space-y-2">
                  <Layers size={28} className="mx-auto opacity-30" />
                  <p className="text-xs font-bold">{emptyMessage}</p>
                </td>
              </tr>
            ) : (
              data.map((row, idx) => (
                <tr
                  key={row.id || idx}
                  className={`transition-colors ${
                    isDark
                      ? 'hover:bg-white/[0.02] text-slate-200'
                      : 'hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`py-3 px-4 ${
                        col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                      } ${col.className || ''}`}
                    >
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {(totalPages > 1 || totalCount !== undefined) && onPageChange && (
        <div
          className={`p-3.5 px-4 border-t flex items-center justify-between text-xs text-slate-500 font-bold ${
            isDark ? 'border-white/[0.06] bg-white/[0.01]' : 'border-slate-100 bg-slate-50/50'
          }`}
        >
          <div>
            {totalCount !== undefined && (
              <span>
                Total <span className="font-mono text-slate-400">{totalCount}</span> records
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span>
              Page <span className="font-mono text-slate-400">{page}</span> of{' '}
              <span className="font-mono text-slate-400">{totalPages}</span>
            </span>
            <div className="flex items-center gap-1">
              <button
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
                className={`p-1.5 rounded-lg border transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                  isDark
                    ? 'border-white/[0.08] hover:bg-white/[0.05] text-slate-300'
                    : 'border-slate-200 hover:bg-slate-100 text-slate-700'
                }`}
              >
                <ChevronLeft size={14} />
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
                className={`p-1.5 rounded-lg border transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                  isDark
                    ? 'border-white/[0.08] hover:bg-white/[0.05] text-slate-300'
                    : 'border-slate-200 hover:bg-slate-100 text-slate-700'
                }`}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
