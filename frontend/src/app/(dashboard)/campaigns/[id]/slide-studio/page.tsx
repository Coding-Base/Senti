'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  Copy,
  Download,
  Hash,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Square,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import { ReportProgressModal } from '@/components/reports/ReportProgressModal';
import { Modal } from '@/components/ui/Modal';
import { Pill, buttonClass } from '@/components/ui/kit';
import { BASE_URL } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { useToastStore } from '@/stores/toastStore';
import { fetchReportStatus } from '@/hooks/queries/useReports';
import {
  useExportSlideDeck,
  useResetSlideDeck,
  useSaveSlideDeck,
  useSlideDeck,
} from '@/hooks/queries/useSlideStudio';
import { useWorkspaceStore } from '@/hooks/queries/useWorkspaceStore';
import { LIGHT_THEME_PRESET, Slide, SlideElement, SlideTheme, WorkspaceAsset } from '@/lib/slideTypes';
import { CANVAS_H, CANVAS_W, SlideCanvas } from './_components/SlideCanvas';
import { SlideInspector } from './_components/SlideInspector';

const uid = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 10)}`;

export default function SlideStudioPage() {
  const { id } = useParams();
  const router = useRouter();
  const { addToast } = useToastStore();
  const { activeWorkspace } = useAuthStore();
  const campaignId = Array.isArray(id) ? id[0] : id;
  const canEdit = activeWorkspace?.user_role !== 'VIEWER';

  const { data: deckData, isLoading } = useSlideDeck(campaignId);
  const { data: storeData } = useWorkspaceStore(deckData?.campaign?.workspace_id ?? activeWorkspace?.id);
  const saveMutation = useSaveSlideDeck(campaignId);
  const resetMutation = useResetSlideDeck(campaignId);
  const exportMutation = useExportSlideDeck(campaignId);

  const [slides, setSlides] = useState<Slide[]>([]);
  const [theme, setTheme] = useState<SlideTheme | null>(null);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  const initializedRef = useRef(false);
  const revisionRef = useRef(0);

  // Undo / Redo stacks
  const [history, setHistory] = useState<Slide[][]>([]);
  const [redoStack, setRedoStack] = useState<Slide[][]>([]);
  const slidesRef = useRef<Slide[]>([]);
  slidesRef.current = slides;

  // Responsive canvas scaling
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.75);

  // Export progress modal state
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStage, setExportStage] = useState('Preparing PowerPoint slides...');
  const [exportElapsed, setExportElapsed] = useState(0);
  const [exportStatus, setExportStatus] = useState<'compiling' | 'ready' | 'failed'>('compiling');
  const [exportError, setExportError] = useState<string | undefined>(undefined);
  const pollRef = useRef<NodeJS.Timeout[]>([]);
  const exportSessionRef = useRef(0);

  useEffect(() => {
    return () => {
      pollRef.current.forEach(clearInterval);
    };
  }, []);

  useEffect(() => {
    if (!deckData || initializedRef.current) return;
    initializedRef.current = true;
    setSlides(deckData.slides || []);
    const isAppLight =
      typeof document !== 'undefined' && document.documentElement.classList.contains('light');
    if (deckData.id === null && !deckData.theme?.brand_kit_id && isAppLight) {
      setTheme({ ...LIGHT_THEME_PRESET, font_family: deckData.theme?.font_family || 'Inter' });
    } else {
      setTheme(deckData.theme);
    }
  }, [deckData]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      const padW = 48;
      const padH = 48;
      const sx = (el.clientWidth - padW) / CANVAS_W;
      const sy = (el.clientHeight - padH) / CANVAS_H;
      setScale(Math.max(0.35, Math.min(1.15, Math.min(sx, sy))));
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, [isLoading]);

  // Debounced auto-save (admins/owners only)
  useEffect(() => {
    if (!canEdit || !dirty || !theme || slides.length === 0) return;
    const targetRev = revisionRef.current;
    const timer = setTimeout(() => {
      saveMutation.mutate(
        { theme, slides },
        {
          onSuccess: () => {
            if (revisionRef.current === targetRev) {
              setDirty(false);
            }
          },
          onError: (err: any) => {
            addToast(err?.message || 'Auto-save failed.', 'error');
          },
        }
      );
    }, 1500);
    return () => clearTimeout(timer);
  }, [canEdit, dirty, slides, theme]);

  const activeSlide = slides[activeSlideIdx] || null;
  const selectedElement = activeSlide?.elements.find((e) => e.id === selectedId) || null;

  const snapshotHistory = useCallback(() => {
    setHistory((h) => [...h.slice(-24), slidesRef.current]);
    setRedoStack([]);
  }, []);

  const markDirty = useCallback(() => {
    revisionRef.current += 1;
    setDirty(true);
  }, []);

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setRedoStack((r) => [...r, slidesRef.current]);
    setSlides(previous);
    markDirty();
  }, [history, markDirty]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setHistory((h) => [...h, slidesRef.current]);
    setSlides(next);
    markDirty();
  }, [redoStack, markDirty]);

  const handleUpdateElement = useCallback(
    (elId: string, patch: Partial<SlideElement>) => {
      setSlides((prev) =>
        prev.map((s, idx) =>
          idx === activeSlideIdx
            ? {
                ...s,
                elements: s.elements.map((el) => (el.id === elId ? { ...el, ...patch } : el)),
              }
            : s
        )
      );
      markDirty();
    },
    [activeSlideIdx, markDirty]
  );

  const handleDeleteElement = useCallback(
    (elId: string) => {
      snapshotHistory();
      setSlides((prev) =>
        prev.map((s, idx) =>
          idx === activeSlideIdx ? { ...s, elements: s.elements.filter((el) => el.id !== elId) } : s
        )
      );
      markDirty();
      setSelectedId((cur) => (cur === elId ? null : cur));
    },
    [activeSlideIdx, markDirty, snapshotHistory]
  );

  const handleManualSave = useCallback(async () => {
    if (!canEdit || !theme) return;
    const targetRev = revisionRef.current;
    try {
      await saveMutation.mutateAsync({ theme, slides: slidesRef.current });
      if (revisionRef.current === targetRev) {
        setDirty(false);
      }
      addToast('Slide deck saved.', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Failed to save slide deck.', 'error');
    }
  }, [addToast, canEdit, saveMutation, theme]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleManualSave();
        return;
      }

      if (isTyping) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (e.key === 'Escape') {
        setSelectedId(null);
        return;
      }

      if (!canEdit || !selectedId || !selectedElement) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteElement(selectedId);
        return;
      }

      const step = e.shiftKey ? 16 : 4;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        snapshotHistory();
        handleUpdateElement(selectedId, { x: Math.max(0, selectedElement.x - step) });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        snapshotHistory();
        handleUpdateElement(selectedId, { x: Math.min(CANVAS_W - selectedElement.w, selectedElement.x + step) });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        snapshotHistory();
        handleUpdateElement(selectedId, { y: Math.max(0, selectedElement.y - step) });
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        snapshotHistory();
        handleUpdateElement(selectedId, { y: Math.min(CANVAS_H - selectedElement.h, selectedElement.y + step) });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canEdit, handleDeleteElement, handleManualSave, handleRedo, handleUndo, handleUpdateElement, selectedElement, selectedId, snapshotHistory]);

  const handleReorderElement = (elId: string, dir: 'up' | 'down') => {
    if (!canEdit || !activeSlide) return;
    snapshotHistory();
    setSlides((prev) =>
      prev.map((s, idx) => {
        if (idx !== activeSlideIdx) return s;
        const arr = [...s.elements];
        const i = arr.findIndex((e) => e.id === elId);
        if (i < 0) return s;
        const target = dir === 'up' ? i + 1 : i - 1;
        if (target < 0 || target >= arr.length) return s;
        [arr[i], arr[target]] = [arr[target], arr[i]];
        return { ...s, elements: arr };
      })
    );
    markDirty();
  };

  const addElement = (el: SlideElement) => {
    if (!canEdit || !activeSlide) return;
    snapshotHistory();
    setSlides((prev) =>
      prev.map((s, idx) => (idx === activeSlideIdx ? { ...s, elements: [...s.elements, el] } : s))
    );
    markDirty();
    setSelectedId(el.id);
  };

  const handleInsertAsset = (asset: WorkspaceAsset, x = 80, y = 80) => {
    addElement({
      id: uid('img'),
      type: 'image',
      x,
      y,
      w: 160,
      h: 80,
      assetId: asset.id,
      name: asset.name,
      style: { objectFit: 'contain', borderRadius: 8 },
    });
  };

  const handleDropAsset = (assetId: number, name: string, x: number, y: number) => {
    addElement({
      id: uid('img'),
      type: 'image',
      x,
      y,
      w: 160,
      h: 80,
      assetId,
      name,
      style: { objectFit: 'contain', borderRadius: 8 },
    });
  };

  const handleRenameSlide = (idx: number, title: string) => {
    if (!canEdit) return;
    setSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, title } : s)));
    markDirty();
  };

  const handleAddBlankSlide = () => {
    if (!canEdit) return;
    snapshotHistory();
    const newSlide: Slide = {
      id: uid('slide'),
      title: `Slide ${slides.length + 1}`,
      elements: [
        {
          id: uid('text'),
          type: 'text',
          x: 48,
          y: 36,
          w: 600,
          h: 44,
          text: 'New Slide Title',
          style: { fontSize: 26, fontWeight: 'bold', color: '{{text_color}}' },
        },
      ],
    };
    setSlides((prev) => [...prev, newSlide]);
    markDirty();
    setActiveSlideIdx(slides.length);
    setSelectedId(null);
  };

  const handleDuplicateSlide = (idx: number) => {
    if (!canEdit) return;
    const src = slides[idx];
    if (!src) return;
    snapshotHistory();
    const copy: Slide = {
      ...src,
      id: uid('slide'),
      title: `${src.title} (Copy)`,
      elements: src.elements.map((el) => ({ ...el, id: uid(el.type) })),
    };
    setSlides((prev) => [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)]);
    markDirty();
    setActiveSlideIdx(idx + 1);
  };

  const handleDeleteSlide = (idx: number) => {
    if (!canEdit) return;
    if (slides.length <= 1) {
      addToast('A deck must have at least one slide.', 'error');
      return;
    }
    snapshotHistory();
    setSlides((prev) => prev.filter((_, i) => i !== idx));
    markDirty();
    setActiveSlideIdx((cur) => Math.max(0, cur >= idx ? cur - 1 : cur));
    setSelectedId(null);
  };

  const handleMoveSlide = (idx: number, dir: -1 | 1) => {
    if (!canEdit) return;
    const target = idx + dir;
    if (target < 0 || target >= slides.length) return;
    snapshotHistory();
    setSlides((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
    markDirty();
    setActiveSlideIdx(target);
  };

  const handleConfirmReset = async () => {
    if (!canEdit || !activeSlide) return;
    setIsResetModalOpen(false);
    try {
      const updated = await resetMutation.mutateAsync(activeSlide.key ? activeSlide.id : undefined);
      snapshotHistory();
      setSlides(updated.slides);
      setTheme(updated.theme);
      setDirty(false);
      setSelectedId(null);
      addToast(activeSlide.key ? 'Slide reset to smart template.' : 'Entire deck reset to smart template.', 'info');
    } catch (err: any) {
      addToast(err?.message || 'Failed to reset slide.', 'error');
    }
  };

  const handleCancelExport = () => {
    exportSessionRef.current += 1;
    pollRef.current.forEach(clearInterval);
    pollRef.current = [];
    setExportModalOpen(false);
  };

  const handleExportPPTX = async () => {
    if (!canEdit || !theme) return;
    const sessionId = ++exportSessionRef.current;
    try {
      if (dirty) {
        const targetRev = revisionRef.current;
        await saveMutation.mutateAsync({ theme, slides: slidesRef.current });
        if (revisionRef.current === targetRev) setDirty(false);
      }

      pollRef.current.forEach(clearInterval);
      pollRef.current = [];
      setExportModalOpen(true);
      setExportStatus('compiling');
      setExportProgress(15);
      setExportElapsed(0);
      setExportStage('Queuing PowerPoint compilation...');
      setExportError(undefined);

      const elapsedTimer = setInterval(() => {
        if (exportSessionRef.current !== sessionId) return;
        setExportElapsed((t) => t + 1);
      }, 1000);
      pollRef.current.push(elapsedTimer);

      const report = await exportMutation.mutateAsync();
      if (exportSessionRef.current !== sessionId) return;

      setExportProgress(40);
      setExportStage('Rendering charts, logos & native slides...');

      let attempts = 0;
      let consecutiveErrors = 0;
      let isPolling = false;
      let isCompleted = false;
      const maxAttempts = 120;

      const statusTimer = setInterval(async () => {
        if (isPolling || isCompleted || exportSessionRef.current !== sessionId) {
          if (isCompleted || exportSessionRef.current !== sessionId) {
            clearInterval(statusTimer);
          }
          return;
        }
        isPolling = true;
        attempts++;
        try {
          const st = await fetchReportStatus(report.id);
          if (isCompleted || exportSessionRef.current !== sessionId) {
            clearInterval(statusTimer);
            return;
          }
          consecutiveErrors = 0;
          if (st.status === 'COMPLETED' || st.status === 'READY') {
            isCompleted = true;
            pollRef.current.forEach(clearInterval);
            pollRef.current = [];
            setExportProgress(100);
            setExportStage('PowerPoint ready!');
            setExportStatus('ready');

            const token = useAuthStore.getState().token || localStorage.getItem('access_token');
            const headers: Record<string, string> = {};
            if (token) headers['Authorization'] = `Bearer ${token}`;
            const wsId = activeWorkspace?.id || localStorage.getItem('active_workspace_id');
            if (wsId) headers['X-Workspace-ID'] = String(wsId);

            const dlRes = await fetch(`${BASE_URL}/reports/${report.id}/download/`, { headers });
            if (!dlRes.ok) {
              addToast('PowerPoint compiled, but automatic download failed. Download it from Reports.', 'error');
              return;
            }
            const blob = await dlRes.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `campaign_${campaignId}_slides.pptx`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
          } else if (st.status === 'FAILED' || attempts >= maxAttempts) {
            isCompleted = true;
            pollRef.current.forEach(clearInterval);
            pollRef.current = [];
            setExportStatus('failed');
            setExportError(
              attempts >= maxAttempts
                ? 'PowerPoint compilation timed out. Please try again.'
                : 'PowerPoint compilation failed. Please try again.'
            );
          } else {
            setExportProgress((p) => Math.min(90, p + 6));
          }
        } catch {
          consecutiveErrors++;
          if (consecutiveErrors >= 5) {
            isCompleted = true;
            pollRef.current.forEach(clearInterval);
            pollRef.current = [];
            setExportStatus('failed');
            setExportError('Lost connection while checking export status.');
          }
        } finally {
          isPolling = false;
        }
      }, 1500);
      pollRef.current.push(statusTimer);
    } catch (err: any) {
      if (exportSessionRef.current !== sessionId) return;
      setExportStatus('failed');
      setExportError(err?.message || 'Failed to start PowerPoint export.');
    }
  };

  if (isLoading || !theme) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center text-sm text-[var(--muted)]">
        Loading Slide Deck Studio...
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] min-h-0 flex-col overflow-hidden bg-[var(--bg)]">
      {/* Top Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--surface)] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => router.push(`/campaigns/${campaignId}`)}
            className={buttonClass({ variant: 'ghost', size: 'sm' })}
          >
            <ChevronLeft className="h-4 w-4" />
            Campaign
          </button>
          <div className="h-5 w-px bg-[var(--line)]" />
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="max-w-[240px] truncate text-sm font-bold text-[var(--text)]">
              {deckData?.campaign?.name || 'Campaign'} — Slide Studio
            </h1>
            {!canEdit ? (
              <Pill tone="warn">Read-only</Pill>
            ) : (
              <Pill tone={dirty ? 'warn' : 'accent'}>
                {saveMutation.isPending ? 'Saving...' : dirty ? 'Unsaved' : 'Saved'}
              </Pill>
            )}
          </div>
        </div>

        {/* Insert & History Tools */}
        {canEdit && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              aria-label="Undo"
              title="Undo (Ctrl+Z)"
              className={buttonClass({ variant: 'ghost', size: 'sm' })}
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              aria-label="Redo"
              title="Redo (Ctrl+Shift+Z)"
              className={buttonClass({ variant: 'ghost', size: 'sm' })}
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
            <div className="mx-1 h-4 w-px bg-[var(--line)]" />
            <button
              type="button"
              onClick={() =>
                addElement({
                  id: uid('text'),
                  type: 'text',
                  x: 120,
                  y: 120,
                  w: 320,
                  h: 64,
                  text: 'Double-click to edit text',
                  style: { fontSize: 16, color: '{{text_color}}' },
                })
              }
              className={buttonClass({ variant: 'secondary', size: 'sm' })}
            >
              <Type className="h-3.5 w-3.5" />
              Text
            </button>
            <button
              type="button"
              onClick={() =>
                addElement({
                  id: uid('kpi'),
                  type: 'kpi',
                  x: 120,
                  y: 140,
                  w: 210,
                  h: 96,
                  label: 'CUSTOM KPI',
                  value: '0',
                  style: { fill: '{{surface_color}}', borderRadius: 12, accentColor: '{{primary_color}}' },
                })
              }
              className={buttonClass({ variant: 'secondary', size: 'sm' })}
            >
              <Hash className="h-3.5 w-3.5" />
              KPI
            </button>
            <button
              type="button"
              onClick={() =>
                addElement({
                  id: uid('shape'),
                  type: 'shape',
                  x: 140,
                  y: 160,
                  w: 200,
                  h: 100,
                  style: { fill: '{{surface_color}}', borderRadius: 12 },
                })
              }
              className={buttonClass({ variant: 'secondary', size: 'sm' })}
            >
              <Square className="h-3.5 w-3.5" />
              Shape
            </button>
          </div>
        )}

        {/* Save / Reset / Export */}
        {canEdit && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsResetModalOpen(true)}
              disabled={resetMutation.isPending}
              className={buttonClass({ variant: 'ghost', size: 'sm' })}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={handleManualSave}
              disabled={saveMutation.isPending}
              className={buttonClass({ variant: 'secondary', size: 'sm' })}
            >
              <Save className="h-3.5 w-3.5" />
              Save
            </button>
            <button
              type="button"
              onClick={handleExportPPTX}
              disabled={exportMutation.isPending}
              className={buttonClass({ variant: 'primary', size: 'sm' })}
            >
              <Download className="h-3.5 w-3.5" />
              Export .pptx
            </button>
          </div>
        )}
      </header>

      {/* Main 3-Pane Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Slide Rail */}
        <aside className="hidden w-52 shrink-0 flex-col border-r border-[var(--line)] bg-[var(--surface)] md:flex">
          <div className="flex items-center justify-between border-b border-[var(--line)] px-3 py-2.5">
            <span className="text-xs font-semibold text-[var(--text)]">Slides ({slides.length})</span>
            {canEdit && (
              <button
                type="button"
                onClick={handleAddBlankSlide}
                aria-label="Add blank slide"
                title="Add Slide"
                className={buttonClass({ variant: 'ghost', size: 'sm' })}
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
            {slides.map((s, idx) => (
              <div
                key={s.id}
                role="button"
                tabIndex={0}
                aria-current={idx === activeSlideIdx ? 'true' : undefined}
                onClick={() => {
                  setActiveSlideIdx(idx);
                  setSelectedId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveSlideIdx(idx);
                    setSelectedId(null);
                  }
                }}
                className={`group cursor-pointer rounded-xl border p-2 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  idx === activeSlideIdx
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--line)] bg-[var(--surface-hover)] hover:border-white/20'
                }`}
              >
                <div className="flex items-center gap-1 text-[11px]">
                  <span className="shrink-0 font-semibold text-[var(--muted)]">{idx + 1}.</span>
                  {canEdit && idx === activeSlideIdx ? (
                    <input
                      type="text"
                      aria-label={`Rename slide ${idx + 1}`}
                      value={s.title}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => handleRenameSlide(idx, e.target.value)}
                      className="min-w-0 flex-1 truncate rounded bg-transparent px-1 font-semibold text-[var(--text)] outline-none focus:bg-black/20"
                    />
                  ) : (
                    <span className="truncate font-semibold text-[var(--text)]">{s.title}</span>
                  )}
                </div>
                {canEdit && (
                  <div className="mt-2 flex items-center justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                    <button
                      type="button"
                      aria-label={`Move slide ${idx + 1} up`}
                      onClick={(e) => { e.stopPropagation(); handleMoveSlide(idx, -1); }}
                      className="rounded p-0.5 text-[var(--muted)] hover:text-[var(--text)]"
                      title="Move up"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move slide ${idx + 1} down`}
                      onClick={(e) => { e.stopPropagation(); handleMoveSlide(idx, 1); }}
                      className="rounded p-0.5 text-[var(--muted)] hover:text-[var(--text)]"
                      title="Move down"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Duplicate slide ${idx + 1}`}
                      onClick={(e) => { e.stopPropagation(); handleDuplicateSlide(idx); }}
                      className="rounded p-0.5 text-[var(--muted)] hover:text-[var(--text)]"
                      title="Duplicate"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete slide ${idx + 1}`}
                      onClick={(e) => { e.stopPropagation(); handleDeleteSlide(idx); }}
                      className="rounded p-0.5 text-red-400 hover:bg-red-500/10"
                      title="Delete"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </aside>

        {/* Center 16:9 Canvas Viewport */}
        <main
          ref={viewportRef}
          className="flex min-w-0 min-h-0 flex-1 items-center justify-center overflow-auto bg-[var(--surface-hover)] p-6"
        >
          {activeSlide && (
            <SlideCanvas
              slide={activeSlide}
              theme={theme}
              charts={deckData?.charts || {}}
              scale={scale}
              canEdit={canEdit}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onSnapshotHistory={snapshotHistory}
              onUpdateElement={handleUpdateElement}
              onDropAsset={handleDropAsset}
            />
          )}
        </main>

        {/* Right Inspector & Workspace Store Logo Drawer */}
        <div className="hidden lg:flex">
          <SlideInspector
            selectedElement={selectedElement}
            theme={theme}
            store={storeData}
            canEdit={canEdit}
            onSnapshotHistory={snapshotHistory}
            onUpdateElement={handleUpdateElement}
            onDeleteElement={handleDeleteElement}
            onReorderElement={handleReorderElement}
            onUpdateTheme={(patch) => {
              setTheme((prev) => (prev ? { ...prev, ...patch } : prev));
              markDirty();
            }}
            onInsertAsset={(asset) => handleInsertAsset(asset)}
          />
        </div>
      </div>

      <Modal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        title={activeSlide?.key ? 'Reset Current Slide?' : 'Reset Entire Slide Deck?'}
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text)]">
            {activeSlide?.key
              ? `This will restore "${activeSlide.title}" back to the default smart template layout.`
              : 'Custom slides do not have a template key, so resetting will restore the entire deck and theme to the default smart template.'}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsResetModalOpen(false)}
              className={buttonClass({ variant: 'secondary', size: 'sm' })}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmReset}
              disabled={resetMutation.isPending}
              className={buttonClass({ variant: 'danger', size: 'sm' })}
            >
              Reset
            </button>
          </div>
        </div>
      </Modal>

      <ReportProgressModal
        isOpen={exportModalOpen}
        progress={exportProgress}
        stage={exportStage}
        elapsedSeconds={exportElapsed}
        status={exportStatus}
        errorMessage={exportError}
        onCancel={handleCancelExport}
        onClose={() => setExportModalOpen(false)}
      />
    </div>
  );
}
