'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Lock,
  Palette,
  Sliders,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  DARK_THEME_PRESET,
  LIGHT_THEME_PRESET,
  SLIDE_FONT_OPTIONS,
  SlideElement,
  SlideTheme,
  WorkspaceAsset,
  WorkspaceStoreSummary,
} from '@/lib/slideTypes';
import { useAuthenticatedAssetUrl } from '@/hooks/queries/useWorkspaceStore';
import { Pill, buttonClass } from '@/components/ui/kit';
import { CANVAS_H, CANVAS_W, resolveThemeColor } from './SlideCanvas';

function DraggableStoreAsset({
  asset,
  canEdit,
  onAdd,
}: {
  asset: WorkspaceAsset;
  canEdit: boolean;
  onAdd: (asset: WorkspaceAsset) => void;
}) {
  const url = useAuthenticatedAssetUrl(asset.id);
  return (
    <div
      role="button"
      tabIndex={canEdit ? 0 : -1}
      aria-label={`Insert ${asset.name} onto slide`}
      draggable={canEdit}
      onDragStart={(e) => {
        if (!canEdit) return;
        e.dataTransfer.setData('application/senti-asset', JSON.stringify({ id: asset.id, name: asset.name }));
        e.dataTransfer.effectAllowed = 'copy';
      }}
      onClick={() => canEdit && onAdd(asset)}
      onKeyDown={(e) => {
        if (canEdit && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onAdd(asset);
        }
      }}
      title={canEdit ? 'Drag onto slide or click to insert' : 'Read-only'}
      className={`group flex flex-col items-center rounded-xl border border-[var(--line)] bg-[var(--surface-hover)] p-2 transition-colors ${
        canEdit ? 'cursor-grab hover:border-[var(--accent)] active:cursor-grabbing' : 'opacity-70 cursor-not-allowed'
      }`}
    >
      <div className="flex h-14 w-full items-center justify-center overflow-hidden rounded-lg bg-black/20 p-1">
        {url ? (
          <img src={url} alt={asset.name} draggable={false} className="max-h-full max-w-full object-contain" />
        ) : (
          <ImageIcon className="h-5 w-5 text-[var(--muted)]" />
        )}
      </div>
      <span className="mt-1.5 w-full truncate text-center text-[10px] font-medium text-[var(--text)]">
        {asset.name}
      </span>
    </div>
  );
}

interface SlideInspectorProps {
  selectedElement: SlideElement | null;
  theme: SlideTheme;
  store?: WorkspaceStoreSummary;
  canEdit: boolean;
  onSnapshotHistory: () => void;
  onUpdateElement: (id: string, patch: Partial<SlideElement>) => void;
  onDeleteElement: (id: string) => void;
  onReorderElement: (id: string, dir: 'up' | 'down') => void;
  onUpdateTheme: (patch: Partial<SlideTheme>) => void;
  onInsertAsset: (asset: WorkspaceAsset) => void;
}

export const SlideInspector: React.FC<SlideInspectorProps> = ({
  selectedElement,
  theme,
  store,
  canEdit,
  onSnapshotHistory,
  onUpdateElement,
  onDeleteElement,
  onReorderElement,
  onUpdateTheme,
  onInsertAsset,
}) => {
  const [tab, setTab] = useState<'element' | 'theme' | 'store'>('store');

  useEffect(() => {
    if (selectedElement?.id) {
      setTab('element');
    }
  }, [selectedElement?.id]);

  const updateWithHistory = (patch: Partial<SlideElement>) => {
    if (!selectedElement || !canEdit) return;
    onSnapshotHistory();
    onUpdateElement(selectedElement.id, patch);
  };

  const clampField = (field: 'x' | 'y' | 'w' | 'h', raw: number) => {
    if (!Number.isFinite(raw)) return 0;
    if (field === 'x') return Math.max(0, Math.min(CANVAS_W - 24, raw));
    if (field === 'y') return Math.max(0, Math.min(CANVAS_H - 24, raw));
    if (field === 'w') return Math.max(24, Math.min(CANVAS_W, raw));
    return Math.max(24, Math.min(CANVAS_H, raw));
  };

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-l border-[var(--line)] bg-[var(--surface)]">
      <div role="tablist" aria-label="Slide inspector tabs" className="grid grid-cols-3 border-b border-[var(--line)] p-1.5 text-[11px] font-semibold">
        {[
          { id: 'element', label: 'Element', icon: Sliders },
          { id: 'theme', label: 'Theme', icon: Palette },
          { id: 'store', label: 'Logos', icon: Layers },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id as any)}
            className={`flex items-center justify-center gap-1 rounded-lg py-1.5 transition-colors ${
              tab === id
                ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {tab === 'element' && (
          selectedElement ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Pill tone="accent">{selectedElement.type.toUpperCase()}</Pill>
                {canEdit && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onReorderElement(selectedElement.id, 'up')}
                      aria-label="Bring element forward"
                      title="Bring forward"
                      className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onReorderElement(selectedElement.id, 'down')}
                      aria-label="Send element backward"
                      title="Send backward"
                      className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteElement(selectedElement.id)}
                      aria-label="Delete element"
                      title="Delete element"
                      className="rounded-lg p-1.5 text-red-400 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Position & Size */}
              <div>
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">Layout (px)</p>
                <div className="grid grid-cols-2 gap-2">
                  {(['x', 'y', 'w', 'h'] as const).map((field) => (
                    <label key={field} className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--surface-hover)] px-2.5 py-1 text-xs">
                      <span className="uppercase text-[var(--muted)]">{field}</span>
                      <input
                        type="number"
                        disabled={!canEdit}
                        value={Math.round(selectedElement[field])}
                        onChange={(e) => updateWithHistory({ [field]: clampField(field, Number(e.target.value)) })}
                        className="w-14 bg-transparent text-right text-[var(--text)] outline-none disabled:opacity-60"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Data binding lock */}
              {selectedElement.dataBinding && (
                <div className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--surface-hover)] p-2.5">
                  <div>
                    <p className="text-xs font-medium text-[var(--text)]">Live Data Binding</p>
                    <p className="text-[10px] text-[var(--muted)]">
                      {selectedElement.locked ? 'Locked (manual edit)' : 'Synced with campaign'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!canEdit}
                    aria-label={selectedElement.locked ? 'Unlock live data binding' : 'Lock live data binding'}
                    onClick={() => updateWithHistory({ locked: !selectedElement.locked })}
                    className={buttonClass({ variant: 'ghost', size: 'sm' })}
                  >
                    {selectedElement.locked ? <Lock className="h-3.5 w-3.5 text-amber-400" /> : <Unlock className="h-3.5 w-3.5 text-emerald-400" />}
                  </button>
                </div>
              )}

              {/* KPI Label & Value */}
              {selectedElement.type === 'kpi' && (
                <div className="space-y-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">KPI Content</p>
                  <label className="block space-y-1 text-xs">
                    <span className="text-[11px] text-[var(--muted)]">Label</span>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={selectedElement.label || ''}
                      onChange={(e) => updateWithHistory({ label: e.target.value })}
                      className="h-8 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-hover)] px-2.5 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                    />
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="text-[11px] text-[var(--muted)]">Value</span>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={selectedElement.value || ''}
                      onChange={(e) => updateWithHistory({ value: e.target.value, locked: true })}
                      className="h-8 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-hover)] px-2.5 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                    />
                  </label>
                </div>
              )}

              {/* Text Content & Typography */}
              {selectedElement.type === 'text' && (
                <div className="space-y-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">Text & Typography</p>
                  <textarea
                    rows={3}
                    disabled={!canEdit}
                    aria-label="Text content"
                    value={selectedElement.text || ''}
                    onChange={(e) => updateWithHistory({ text: e.target.value, locked: true })}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-hover)] p-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={8}
                      max={72}
                      disabled={!canEdit}
                      aria-label="Font size"
                      value={selectedElement.style?.fontSize ?? 14}
                      onChange={(e) =>
                        updateWithHistory({
                          style: { ...selectedElement.style, fontSize: Math.max(8, Math.min(72, Number(e.target.value) || 14)) },
                        })
                      }
                      className="h-8 w-16 rounded-lg border border-[var(--line)] bg-[var(--surface-hover)] px-2 text-xs text-[var(--text)] outline-none"
                    />
                    <button
                      type="button"
                      disabled={!canEdit}
                      aria-label="Toggle bold"
                      aria-pressed={selectedElement.style?.fontWeight === 'bold'}
                      onClick={() =>
                        updateWithHistory({
                          style: {
                            ...selectedElement.style,
                            fontWeight: selectedElement.style?.fontWeight === 'bold' ? 'normal' : 'bold',
                          },
                        })
                      }
                      className={`rounded-lg border border-[var(--line)] p-1.5 ${
                        selectedElement.style?.fontWeight === 'bold' ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]' : 'text-[var(--muted)]'
                      }`}
                    >
                      <Bold className="h-3.5 w-3.5" />
                    </button>
                    {(['left', 'center', 'right'] as const).map((al) => {
                      const AlignIcon = al === 'left' ? AlignLeft : al === 'center' ? AlignCenter : AlignRight;
                      const active = (selectedElement.style?.textAlign ?? 'left') === al;
                      return (
                        <button
                          key={al}
                          type="button"
                          disabled={!canEdit}
                          aria-label={`Align ${al}`}
                          aria-pressed={active}
                          onClick={() =>
                            updateWithHistory({
                              style: { ...selectedElement.style, textAlign: al },
                            })
                          }
                          className={`rounded-lg border border-[var(--line)] p-1.5 ${
                            active ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]' : 'text-[var(--muted)]'
                          }`}
                        >
                          <AlignIcon className="h-3.5 w-3.5" />
                        </button>
                      );
                    })}
                  </div>
                  <label className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--surface-hover)] px-2.5 py-1.5 text-xs">
                    <span>Text Color</span>
                    <input
                      type="color"
                      disabled={!canEdit}
                      value={resolveThemeColor(selectedElement.style?.color, theme, theme.text_color)}
                      onChange={(e) =>
                        updateWithHistory({
                          style: { ...selectedElement.style, color: e.target.value },
                        })
                      }
                      className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                    />
                  </label>
                </div>
              )}

              {/* Image Appearance */}
              {selectedElement.type === 'image' ? (
                <div className="space-y-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">Image Fit & Opacity</p>
                  <label className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--surface-hover)] px-2.5 py-1.5 text-xs">
                    <span>Fit Mode</span>
                    <select
                      disabled={!canEdit}
                      value={selectedElement.style?.objectFit || 'contain'}
                      onChange={(e) =>
                        updateWithHistory({
                          style: { ...selectedElement.style, objectFit: e.target.value as 'contain' | 'cover' },
                        })
                      }
                      className="bg-transparent text-xs text-[var(--text)] outline-none"
                    >
                      <option value="contain">Contain</option>
                      <option value="cover">Cover</option>
                    </select>
                  </label>
                  <label className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface-hover)] px-2.5 py-1.5 text-xs">
                    <span>Opacity</span>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      disabled={!canEdit}
                      value={selectedElement.style?.opacity ?? 1}
                      onChange={(e) =>
                        updateWithHistory({
                          style: { ...selectedElement.style, opacity: Number(e.target.value) },
                        })
                      }
                      className="w-24"
                    />
                  </label>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">Appearance</p>
                  <label className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--surface-hover)] px-2.5 py-1.5 text-xs">
                    <span>Fill Color</span>
                    <input
                      type="color"
                      disabled={!canEdit}
                      value={resolveThemeColor(selectedElement.style?.fill, theme, theme.surface_color)}
                      onChange={(e) =>
                        updateWithHistory({
                          style: { ...selectedElement.style, fill: e.target.value },
                        })
                      }
                      className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                    />
                  </label>
                  <label className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--surface-hover)] px-2.5 py-1.5 text-xs">
                    <span>Corner Radius</span>
                    <input
                      type="number"
                      min={0}
                      max={48}
                      disabled={!canEdit}
                      value={selectedElement.style?.borderRadius ?? 0}
                      onChange={(e) =>
                        updateWithHistory({
                          style: { ...selectedElement.style, borderRadius: Math.max(0, Math.min(48, Number(e.target.value) || 0)) },
                        })
                      }
                      className="w-14 bg-transparent text-right text-[var(--text)] outline-none"
                    />
                  </label>
                </div>
              )}
            </div>
          ) : (
            <p className="py-8 text-center text-xs text-[var(--muted)]">
              Click any element on the slide to edit its position, typography, or style.
            </p>
          )
        )}

        {tab === 'theme' && (
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                Quick Theme Presets
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => onUpdateTheme(LIGHT_THEME_PRESET)}
                  className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-hover)] px-2.5 py-2 text-xs font-medium text-[var(--text)] hover:border-[var(--accent)] disabled:opacity-60"
                >
                  <span className="h-3.5 w-3.5 rounded-full border border-slate-300 bg-white" />
                  Light
                </button>
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => onUpdateTheme(DARK_THEME_PRESET)}
                  className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-hover)] px-2.5 py-2 text-xs font-medium text-[var(--text)] hover:border-[var(--accent)] disabled:opacity-60"
                >
                  <span className="h-3.5 w-3.5 rounded-full border border-slate-600 bg-[#0F172A]" />
                  Dark
                </button>
              </div>
            </div>

            {store && store.brand_kits.length > 0 && (
              <div>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Apply Workspace Brand Kit
                </p>
                <div className="space-y-1.5">
                  {store.brand_kits.map((kit) => (
                    <button
                      key={kit.id}
                      type="button"
                      disabled={!canEdit}
                      onClick={() =>
                        onUpdateTheme({
                          brand_kit_id: kit.id,
                          name: kit.name,
                          primary_color: kit.primary_color,
                          secondary_color: kit.secondary_color,
                          accent_color: kit.accent_color,
                          background_color: kit.background_color,
                          surface_color: kit.surface_color,
                          text_color: kit.text_color,
                          font_family: kit.font_family,
                        })
                      }
                      className="flex w-full items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--surface-hover)] px-3 py-2 text-left text-xs hover:border-[var(--accent)] disabled:opacity-60"
                    >
                      <span className="font-medium text-[var(--text)]">{kit.name}</span>
                      <div className="flex gap-1">
                        {[kit.primary_color, kit.accent_color, kit.background_color].map((c, idx) => (
                          <span key={idx} className="h-3.5 w-3.5 rounded-full border border-white/20" style={{ backgroundColor: c }} />
                        ))}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">Deck Colors</p>
              {(
                [
                  ['Primary', 'primary_color'],
                  ['Secondary', 'secondary_color'],
                  ['Accent', 'accent_color'],
                  ['Background', 'background_color'],
                  ['Surface', 'surface_color'],
                  ['Text', 'text_color'],
                ] as const
              ).map(([label, key]) => (
                <label key={key} className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--surface-hover)] px-2.5 py-1.5 text-xs">
                  <span>{label}</span>
                  <input
                    type="color"
                    disabled={!canEdit}
                    value={theme[key]}
                    onChange={(e) => onUpdateTheme({ [key]: e.target.value })}
                    className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                  />
                </label>
              ))}
            </div>

            <div>
              <label htmlFor="deck-font-family" className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                Font Family
              </label>
              <select
                id="deck-font-family"
                disabled={!canEdit}
                value={theme.font_family}
                onChange={(e) => onUpdateTheme({ font_family: e.target.value })}
                className="h-9 w-full rounded-xl border border-[var(--line)] bg-[var(--surface-hover)] px-3 text-xs text-[var(--text)] outline-none"
              >
                {SLIDE_FONT_OPTIONS.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>
          </div>
        )}

        {tab === 'store' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                Logos ({store?.logo_count ?? 0}/{store?.max_logos ?? 3})
              </p>
              <Link href="/workspace-store" className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-text)] hover:underline">
                Manage <ExternalLink className="h-3 w-3" />
              </Link>
            </div>

            {(store?.logos?.length ?? 0) === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--line)] p-4 text-center text-xs text-[var(--muted)]">
                No logos in Workspace Store yet.{' '}
                <Link href="/workspace-store" className="text-[var(--accent-text)] underline">Upload one</Link>.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {store?.logos.map((logo) => (
                  <DraggableStoreAsset key={logo.id} asset={logo} canEdit={canEdit} onAdd={onInsertAsset} />
                ))}
              </div>
            )}

            <p className="text-[10px] text-[var(--muted)]">
              Tip: Drag any logo onto the slide canvas or click it to insert.
            </p>

            {(store?.media?.length ?? 0) > 0 && (
              <div className="space-y-2 pt-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">Media Assets</p>
                <div className="grid grid-cols-2 gap-2">
                  {store?.media.map((item) => (
                    <DraggableStoreAsset key={item.id} asset={item} canEdit={canEdit} onAdd={onInsertAsset} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
