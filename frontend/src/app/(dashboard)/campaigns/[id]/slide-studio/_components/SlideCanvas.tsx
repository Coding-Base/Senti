'use client';

import React, { useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { Slide, SlideElement, SlideTheme } from '@/lib/slideTypes';
import { useAuthenticatedAssetUrl } from '@/hooks/queries/useWorkspaceStore';

export const CANVAS_W = 960;
export const CANVAS_H = 540;
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{3}(?:[0-9A-Fa-f]{3})?$/;

export function resolveThemeColor(raw: string | undefined, theme: SlideTheme, fallback: string): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (trimmed.startsWith('{{') && trimmed.endsWith('}}')) {
    const key = trimmed.slice(2, -2).trim() as keyof SlideTheme;
    const val = theme[key];
    return typeof val === 'string' && HEX_COLOR_RE.test(val) ? val : fallback;
  }
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

function SlideImageContent({ assetId, name, objectFit }: { assetId?: number; name?: string; objectFit?: 'contain' | 'cover' }) {
  const url = useAuthenticatedAssetUrl(assetId);
  if (!url) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded border border-dashed border-white/20 text-[11px] text-white/50">
        {name || 'Logo'}
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={name || 'Slide asset'}
      draggable={false}
      className="h-full w-full select-none"
      style={{ objectFit: objectFit || 'contain' }}
    />
  );
}

interface SlideCanvasProps {
  slide: Slide;
  theme: SlideTheme;
  charts: Record<string, string>;
  scale: number;
  canEdit: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onSnapshotHistory: () => void;
  onUpdateElement: (id: string, patch: Partial<SlideElement>) => void;
  onDropAsset: (assetId: number, name: string, x: number, y: number) => void;
}

type HandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

const HANDLES: { dir: HandleDir; style: React.CSSProperties; cursor: string }[] = [
  { dir: 'nw', style: { top: -5, left: -5 }, cursor: 'nwse-resize' },
  { dir: 'n', style: { top: -5, left: '50%', transform: 'translateX(-50%)' }, cursor: 'ns-resize' },
  { dir: 'ne', style: { top: -5, right: -5 }, cursor: 'nesw-resize' },
  { dir: 'e', style: { top: '50%', right: -5, transform: 'translateY(-50%)' }, cursor: 'ew-resize' },
  { dir: 'se', style: { bottom: -5, right: -5 }, cursor: 'nwse-resize' },
  { dir: 's', style: { bottom: -5, left: '50%', transform: 'translateX(-50%)' }, cursor: 'ns-resize' },
  { dir: 'sw', style: { bottom: -5, left: -5 }, cursor: 'nesw-resize' },
  { dir: 'w', style: { top: '50%', left: -5, transform: 'translateY(-50%)' }, cursor: 'ew-resize' },
];

export const SlideCanvas: React.FC<SlideCanvasProps> = ({
  slide,
  theme,
  charts,
  scale,
  canEdit,
  selectedId,
  onSelect,
  onSnapshotHistory,
  onUpdateElement,
  onDropAsset,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const didMoveRef = useRef(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const startDrag = (e: React.PointerEvent, el: SlideElement) => {
    if (!canEdit || editingId === el.id) return;
    e.stopPropagation();
    onSelect(el.id);

    const targetEl = e.currentTarget as HTMLElement;
    try {
      targetEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const origX = el.x;
    const origY = el.y;
    let snapTaken = false;
    didMoveRef.current = false;

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      try {
        targetEl.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    };

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / scale;
      const dy = (ev.clientY - startY) / scale;
      if (!snapTaken && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
        snapTaken = true;
        didMoveRef.current = true;
        onSnapshotHistory();
      }
      if (!snapTaken) return;
      const nx = Math.round(Math.max(0, Math.min(CANVAS_W - el.w, origX + dx)) / 4) * 4;
      const ny = Math.round(Math.max(0, Math.min(CANVAS_H - el.h, origY + dy)) / 4) * 4;
      onUpdateElement(el.id, { x: nx, y: ny });
    };

    const onUp = () => {
      cleanup();
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const startResize = (e: React.PointerEvent, el: SlideElement, dir: HandleDir) => {
    if (!canEdit) return;
    e.stopPropagation();
    onSnapshotHistory();
    didMoveRef.current = true;

    const startX = e.clientX;
    const startY = e.clientY;
    const { x: ox, y: oy, w: ow, h: oh } = el;

    const computeBox = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / scale;
      const dy = (ev.clientY - startY) / scale;
      let nx = ox;
      let ny = oy;
      let nw = ow;
      let nh = oh;

      if (dir.includes('e')) nw = Math.max(32, ow + dx);
      if (dir.includes('s')) nh = Math.max(24, oh + dy);
      if (dir.includes('w')) {
        const delta = Math.min(dx, ow - 32);
        nx = Math.max(0, ox + delta);
        nw = ow - (nx - ox);
      }
      if (dir.includes('n')) {
        const delta = Math.min(dy, oh - 24);
        ny = Math.max(0, oy + delta);
        nh = oh - (ny - oy);
      }
      return {
        x: Math.round(nx / 4) * 4,
        y: Math.round(ny / 4) * 4,
        w: Math.round(Math.min(CANVAS_W - nx, nw) / 4) * 4,
        h: Math.round(Math.min(CANVAS_H - ny, nh) / 4) * 4,
      };
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    const onMove = (ev: PointerEvent) => onUpdateElement(el.id, computeBox(ev));
    const onUp = () => cleanup();

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (!canEdit) return;
    const raw = e.dataTransfer.getData('application/senti-asset');
    if (!raw || !stageRef.current) return;
    try {
      const parsed = JSON.parse(raw) as { id?: unknown; name?: unknown };
      if (typeof parsed.id !== 'number' || !Number.isInteger(parsed.id) || parsed.id <= 0) return;
      const safeName = typeof parsed.name === 'string' ? parsed.name.slice(0, 120) : 'Logo';
      const rect = stageRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(CANVAS_W - 160, Math.round((e.clientX - rect.left) / scale - 80)));
      const y = Math.max(0, Math.min(CANVAS_H - 80, Math.round((e.clientY - rect.top) / scale - 40)));
      onDropAsset(parsed.id, safeName, x, y);
    } catch {
      // Ignore malformed drop payload
    }
  };

  return (
    <div
      style={{ width: CANVAS_W * scale, height: CANVAS_H * scale }}
      className="relative shrink-0 shadow-2xl"
    >
      <div
        ref={stageRef}
        onClick={() => {
          if (didMoveRef.current) {
            didMoveRef.current = false;
            return;
          }
          setEditingId(null);
          onSelect(null);
        }}
        onDragOver={(e) => {
          if (canEdit && e.dataTransfer.types.includes('application/senti-asset')) {
            e.preventDefault();
            setIsDragOver(true);
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setIsDragOver(false);
          }
        }}
        onDrop={handleDrop}
        style={{
          width: CANVAS_W,
          height: CANVAS_H,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          backgroundColor: theme.background_color,
          fontFamily: theme.font_family,
        }}
        className={`relative overflow-hidden rounded-lg transition-shadow ${
          isDragOver ? 'ring-4 ring-[var(--accent)]' : 'ring-1 ring-[var(--line)]'
        }`}
      >
        {isDragOver && (
          <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-indigo-500/15 backdrop-blur-[1px]">
            <span className="rounded-xl bg-slate-900/90 px-4 py-2 text-xs font-semibold text-white shadow-lg ring-1 ring-indigo-400">
              Drop logo or asset onto slide
            </span>
          </div>
        )}

        {slide.elements.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <p
              style={{ color: theme.muted_color, borderColor: 'rgba(148, 163, 184, 0.35)' }}
              className="rounded-xl border border-dashed px-5 py-3 text-xs"
            >
              Blank slide — add Text, KPI, Shape, or drag a Logo from the right panel
            </p>
          </div>
        )}

        {slide.elements.map((el) => {
          const isSelected = el.id === selectedId;
          const isEditing = el.id === editingId;
          const st = el.style || {};

          const fill = st.fill ? resolveThemeColor(st.fill, theme, theme.surface_color) : undefined;
          const color = resolveThemeColor(st.color, theme, theme.text_color);

          return (
            <div
              key={el.id}
              role="button"
              tabIndex={0}
              aria-label={`${el.type} element${el.label ? `: ${el.label}` : ''}`}
              onPointerDown={(e) => startDrag(e, el)}
              onClick={(e) => {
                e.stopPropagation();
                if (didMoveRef.current) {
                  didMoveRef.current = false;
                  return;
                }
                onSelect(el.id);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (!canEdit) return;
                if (el.type === 'text' || el.type === 'kpi') {
                  onSnapshotHistory();
                  setEditingId(el.id);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && canEdit && (el.type === 'text' || el.type === 'kpi') && !isEditing) {
                  e.preventDefault();
                  onSnapshotHistory();
                  setEditingId(el.id);
                }
              }}
              style={{
                position: 'absolute',
                left: el.x,
                top: el.y,
                width: el.w,
                height: el.h,
                opacity: st.opacity ?? 1,
                borderRadius: st.borderRadius ?? 0,
                backgroundColor: el.type === 'shape' || el.type === 'kpi' || el.type === 'text' || el.type === 'chart' ? fill : undefined,
                cursor: !canEdit ? 'default' : isEditing ? 'text' : 'move',
              }}
              className={`group select-none outline-none ${
                isSelected ? 'ring-2 ring-indigo-400' : 'hover:ring-1 hover:ring-white/30'
              }`}
            >
              {el.locked && (
                <span
                  title="Data-binding locked (manual value)"
                  className="pointer-events-none absolute -top-2.5 right-1 z-20 rounded bg-slate-900/90 px-1 py-0.5 text-[9px] text-amber-300 ring-1 ring-amber-400/40"
                >
                  <Lock className="inline h-2.5 w-2.5" />
                </span>
              )}

              {el.type === 'text' && (
                isEditing ? (
                  <textarea
                    autoFocus
                    value={el.text || ''}
                    onChange={(e) => onUpdateElement(el.id, { text: e.target.value, locked: true })}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.stopPropagation();
                        setEditingId(null);
                      }
                    }}
                    onBlur={() => setEditingId(null)}
                    onPointerDown={(e) => e.stopPropagation()}
                    style={{
                      color,
                      fontSize: st.fontSize ?? 14,
                      fontWeight: st.fontWeight ?? 'normal',
                      textAlign: st.textAlign ?? 'left',
                      letterSpacing: st.letterSpacing,
                      padding: st.padding ?? 4,
                    }}
                    className="h-full w-full resize-none bg-transparent outline-none"
                  />
                ) : (
                  <div
                    style={{
                      color,
                      fontSize: st.fontSize ?? 14,
                      fontWeight: st.fontWeight ?? 'normal',
                      textAlign: st.textAlign ?? 'left',
                      letterSpacing: st.letterSpacing,
                      padding: st.padding ?? 4,
                    }}
                    className="h-full w-full overflow-hidden whitespace-pre-wrap leading-snug"
                  >
                    {el.text}
                  </div>
                )
              )}

              {el.type === 'kpi' && (
                <div className="relative flex h-full w-full flex-col justify-center overflow-hidden px-4 py-2">
                  <div
                    style={{ backgroundColor: resolveThemeColor(st.accentColor, theme, theme.primary_color) }}
                    className="absolute inset-x-0 top-0 h-1"
                  />
                  <span style={{ color: theme.muted_color }} className="text-[10px] font-bold uppercase tracking-wider">
                    {el.label || 'METRIC'}
                  </span>
                  {isEditing ? (
                    <input
                      autoFocus
                      value={el.value || ''}
                      onChange={(e) => onUpdateElement(el.id, { value: e.target.value, locked: true })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === 'Escape') {
                          e.stopPropagation();
                          setEditingId(null);
                        }
                      }}
                      onBlur={() => setEditingId(null)}
                      onPointerDown={(e) => e.stopPropagation()}
                      style={{ color: theme.text_color }}
                      className="mt-1 w-full bg-transparent text-2xl font-bold outline-none"
                    />
                  ) : (
                    <span style={{ color: theme.text_color }} className="mt-1 truncate text-2xl font-bold">
                      {el.value}
                    </span>
                  )}
                </div>
              )}

              {el.type === 'table' && (
                <div className="h-full w-full overflow-hidden rounded-lg border border-slate-400/25">
                  <table className="h-full w-full border-collapse text-left" style={{ fontSize: st.fontSize ?? 11, color }}>
                    <tbody>
                      {(el.rows || []).slice(0, 8).map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          style={{
                            backgroundColor:
                              rIdx === 0
                                ? resolveThemeColor(st.headerFill, theme, theme.primary_color)
                                : rIdx % 2 === 1
                                ? resolveThemeColor(st.fill, theme, theme.surface_color)
                                : 'transparent',
                            color: rIdx === 0 ? '#FFFFFF' : color,
                            fontWeight: rIdx === 0 ? 700 : 400,
                          }}
                        >
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="truncate border-b border-slate-400/20 px-2 py-1">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {el.type === 'chart' && (
                <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-lg p-2">
                  {el.chartKey && charts[el.chartKey] ? (
                    <img
                      src={
                        charts[el.chartKey].startsWith('data:')
                          ? charts[el.chartKey]
                          : `data:image/png;base64,${charts[el.chartKey]}`
                      }
                      alt={el.title || el.chartKey}
                      draggable={false}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <span style={{ color: theme.muted_color }} className="text-xs">
                      Chart: {el.title || el.chartKey}
                    </span>
                  )}
                </div>
              )}

              {el.type === 'image' && (
                <SlideImageContent assetId={el.assetId} name={el.name} objectFit={st.objectFit} />
              )}

              {canEdit && isSelected && !isEditing && (
                <>
                  {HANDLES.map((h) => (
                    <div
                      key={h.dir}
                      onPointerDown={(e) => startResize(e, el, h.dir)}
                      style={{ ...h.style, cursor: h.cursor }}
                      className="absolute z-30 h-2.5 w-2.5 rounded-full border border-indigo-500 bg-white shadow"
                    />
                  ))}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
