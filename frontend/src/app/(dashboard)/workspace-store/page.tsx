'use client';

import React, { useRef, useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Palette,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Panel, PanelHeader, Pill, buttonClass } from '@/components/ui/kit';
import { useAuthStore } from '@/stores/authStore';
import { useToastStore } from '@/stores/toastStore';
import {
  useAuthenticatedAssetUrl,
  useCreateBrandKit,
  useDeleteBrandKit,
  useDeleteWorkspaceAsset,
  useUpdateBrandKit,
  useUploadWorkspaceAsset,
  useWorkspaceStore,
} from '@/hooks/queries/useWorkspaceStore';
import { SLIDE_FONT_OPTIONS, WorkspaceAsset, WorkspaceBrandKit } from '@/lib/slideTypes';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

function AssetThumbnail({ asset }: { asset: WorkspaceAsset }) {
  const url = useAuthenticatedAssetUrl(asset.id);
  if (!url) {
    return (
      <div className="flex h-28 w-full items-center justify-center rounded-lg bg-[var(--surface-hover)] text-xs text-[var(--muted)]">
        Loading...
      </div>
    );
  }
  return (
    <div className="flex h-28 w-full items-center justify-center overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--surface-hover)] p-2">
      <img src={url} alt={asset.name} className="max-h-full max-w-full object-contain" />
    </div>
  );
}

export default function WorkspaceStorePage() {
  const { activeWorkspace } = useAuthStore();
  const { addToast } = useToastStore();
  const wsId = activeWorkspace?.id;
  const canEdit = activeWorkspace?.user_role !== 'VIEWER';

  const { data: store, isLoading, isError, refetch } = useWorkspaceStore(wsId);
  const uploadMutation = useUploadWorkspaceAsset(wsId);
  const deleteAssetMutation = useDeleteWorkspaceAsset(wsId);
  const createKitMutation = useCreateBrandKit(wsId);
  const updateKitMutation = useUpdateBrandKit(wsId);
  const deleteKitMutation = useDeleteBrandKit(wsId);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);

  const [kitName, setKitName] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#6366F1');
  const [secondaryColor, setSecondaryColor] = useState('#0EA5E9');
  const [accentColor, setAccentColor] = useState('#10B981');
  const [backgroundColor, setBackgroundColor] = useState('#0F172A');
  const [surfaceColor, setSurfaceColor] = useState('#1E293B');
  const [textColor, setTextColor] = useState('#F8FAFC');
  const [fontFamily, setFontFamily] = useState<string>('Inter');

  const [pendingDelete, setPendingDelete] = useState<
    | { kind: 'asset'; item: WorkspaceAsset }
    | { kind: 'kit'; item: WorkspaceBrandKit }
    | null
  >(null);

  const logoCount = store?.logo_count ?? 0;
  const maxLogos = store?.max_logos ?? 3;
  const logoLimitReached = logoCount >= maxLogos;

  const mediaCount = store?.media_count ?? 0;
  const maxMedia = store?.max_media ?? 20;
  const mediaLimitReached = mediaCount >= maxMedia;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>, assetType: 'LOGO' | 'MEDIA') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !canEdit) return;

    if (file.size > MAX_FILE_SIZE_BYTES) {
      addToast('File exceeds the 5 MB maximum size limit.', 'error');
      return;
    }

    if (assetType === 'LOGO' && logoLimitReached) {
      addToast(`Logo limit reached (${maxLogos}/${maxLogos}). Delete an existing logo first.`, 'error');
      return;
    }

    try {
      await uploadMutation.mutateAsync({ file, asset_type: assetType, name: file.name });
      addToast(`${assetType === 'LOGO' ? 'Logo' : 'Media'} uploaded to Workspace Store.`, 'success');
    } catch (err: any) {
      addToast(err?.message || 'Upload failed.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      if (pendingDelete.kind === 'asset') {
        await deleteAssetMutation.mutateAsync(pendingDelete.item.id);
        addToast(`Deleted "${pendingDelete.item.name}".`, 'info');
      } else {
        await deleteKitMutation.mutateAsync(pendingDelete.item.id);
        addToast(`Deleted Brand Kit "${pendingDelete.item.name}".`, 'info');
      }
      setPendingDelete(null);
    } catch (err: any) {
      addToast(err?.message || 'Failed to delete item.', 'error');
    }
  };

  const handleSetDefaultKit = async (kit: WorkspaceBrandKit) => {
    try {
      await updateKitMutation.mutateAsync({ id: kit.id, is_default: true });
      addToast(`"${kit.name}" set as default Brand Kit.`, 'success');
    } catch (err: any) {
      addToast(err?.message || 'Failed to update Brand Kit.', 'error');
    }
  };

  const handleCreateKit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!kitName.trim()) {
      addToast('Enter a Brand Kit name.', 'error');
      return;
    }
    try {
      await createKitMutation.mutateAsync({
        name: kitName.trim(),
        primary_color: primaryColor,
        secondary_color: secondaryColor,
        accent_color: accentColor,
        background_color: backgroundColor,
        surface_color: surfaceColor,
        text_color: textColor,
        font_family: fontFamily,
        is_default: (store?.brand_kits?.length ?? 0) === 0,
      });
      setKitName('');
      addToast('Brand Kit created.', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Failed to create Brand Kit.', 'error');
    }
  };

  if (isError) {
    return (
      <div className="mx-auto max-w-6xl p-6">
        <Panel>
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <ShieldAlert className="mb-3 h-8 w-8 text-red-400" />
            <p className="text-sm font-semibold text-[var(--text)]">Failed to load Workspace Store</p>
            <p className="mt-1 text-xs text-[var(--muted)]">Please check your connection and try again.</p>
            <button
              type="button"
              onClick={() => refetch()}
              className={`mt-4 ${buttonClass({ variant: 'secondary', size: 'sm' })}`}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        </Panel>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text)]">Workspace Store</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Manage logos, brand kits, and media assets stored in Supabase for your PowerPoint slide decks.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!canEdit && <Pill tone="warn">Read-only (Viewer)</Pill>}
          {activeWorkspace && <Pill tone="accent">{activeWorkspace.name}</Pill>}
        </div>
      </div>

      {/* Logos Section (Strict Cap of 3) */}
      <Panel>
        <PanelHeader
          title="Workspace Logos"
          subtitle={`Store up to ${maxLogos} logos for drag-and-drop placement in Slide Studio.`}
          action={
            <div className="flex flex-wrap items-center gap-3">
              <Pill tone={logoLimitReached ? 'warn' : 'accent'}>
                {logoCount} / {maxLogos} logos
              </Pill>
              {canEdit && (
                <>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => handleUpload(e, 'LOGO')}
                  />
                  <button
                    type="button"
                    disabled={logoLimitReached || uploadMutation.isPending || isLoading}
                    title={
                      logoLimitReached
                        ? `Maximum of ${maxLogos} logos reached. Delete an existing logo first.`
                        : 'Upload a workspace logo (PNG, JPEG, WEBP, GIF, max 5 MB)'
                    }
                    onClick={() => logoInputRef.current?.click()}
                    className={buttonClass({ variant: 'primary', size: 'sm' })}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload Logo
                  </button>
                </>
              )}
            </div>
          }
        />
        <div>
          {logoLimitReached && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-300">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>
                You have reached the maximum of {maxLogos} logos. Delete an existing logo to upload a new one.
              </span>
            </div>
          )}

          {isLoading ? (
            <p className="text-sm text-[var(--muted)]">Loading logos...</p>
          ) : (store?.logos?.length ?? 0) === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--line)] py-10 text-center">
              <ImageIcon className="mb-2 h-8 w-8 text-[var(--muted)]" />
              <p className="text-sm font-medium text-[var(--text)]">No logos uploaded yet</p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Upload up to {maxLogos} PNG, JPEG, WEBP, or GIF logos (max 5 MB each).
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {store?.logos.map((logo) => (
                <div
                  key={logo.id}
                  className="flex flex-col justify-between rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3"
                >
                  <AssetThumbnail asset={logo} />
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--text)]">{logo.name}</p>
                      <p className="text-[11px] text-[var(--muted)]">
                        {logo.width}×{logo.height} • {(logo.file_size / 1024).toFixed(0)} KB
                      </p>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => setPendingDelete({ kind: 'asset', item: logo })}
                        disabled={deleteAssetMutation.isPending}
                        aria-label={`Delete logo ${logo.name}`}
                        title="Delete logo"
                        className="rounded-lg p-1.5 text-[var(--muted)] transition-colors hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Panel>

      {/* Brand Kits Section */}
      <Panel>
        <PanelHeader
          title="Brand Kits"
          subtitle="Save reusable color palettes and typography presets for your slide decks."
          action={<Palette className="h-4 w-4 text-[var(--muted)]" />}
        />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {canEdit && (
            <form onSubmit={handleCreateKit} className="space-y-3 rounded-xl border border-[var(--line)] bg-[var(--surface-hover)] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Create Brand Kit</p>
              <div>
                <label htmlFor="brand-kit-name" className="mb-1 block text-[11px] font-medium text-[var(--muted)]">
                  Kit Name
                </label>
                <input
                  id="brand-kit-name"
                  type="text"
                  placeholder="e.g. Acme Client Dark"
                  value={kitName}
                  onChange={(e) => setKitName(e.target.value)}
                  className="h-9 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[
                  ['Primary', primaryColor, setPrimaryColor],
                  ['Secondary', secondaryColor, setSecondaryColor],
                  ['Accent', accentColor, setAccentColor],
                  ['Background', backgroundColor, setBackgroundColor],
                  ['Surface', surfaceColor, setSurfaceColor],
                  ['Text', textColor, setTextColor],
                ].map(([label, val, setter]) => (
                  <label key={label as string} className="flex items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-[11px] text-[var(--text)]">
                    <input
                      type="color"
                      value={val as string}
                      onChange={(e) => (setter as React.Dispatch<React.SetStateAction<string>>)(e.target.value)}
                      className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <span className="truncate">{label as string}</span>
                  </label>
                ))}
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[140px]">
                  <label htmlFor="brand-kit-font" className="mb-1 block text-[11px] font-medium text-[var(--muted)]">
                    Font Family
                  </label>
                  <select
                    id="brand-kit-font"
                    value={fontFamily}
                    onChange={(e) => setFontFamily(e.target.value)}
                    className="h-9 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                  >
                    {SLIDE_FONT_OPTIONS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={createKitMutation.isPending}
                  className={buttonClass({ variant: 'primary', size: 'sm' })}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Save Kit
                </button>
              </div>
            </form>
          )}

          <div className={`space-y-3 ${canEdit ? '' : 'lg:col-span-2'}`}>
            {(store?.brand_kits?.length ?? 0) === 0 ? (
              <div className="flex h-full min-h-[140px] items-center justify-center rounded-xl border border-dashed border-[var(--line)] p-6 text-xs text-[var(--muted)]">
                No Brand Kits saved yet. Create one to apply consistent styling across decks.
              </div>
            ) : (
              store?.brand_kits.map((kit) => (
                <div
                  key={kit.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-[var(--text)]">{kit.name}</p>
                      {kit.is_default && <Pill tone="accent">Default</Pill>}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--muted)]">Font: {kit.font_family}</p>
                    <div className="mt-2 flex items-center gap-1.5">
                      {[kit.primary_color, kit.secondary_color, kit.accent_color, kit.background_color, kit.surface_color, kit.text_color].map((c, i) => (
                        <span
                          key={i}
                          title={c}
                          className="h-4 w-4 rounded-full border border-white/20"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                  {canEdit && (
                    <div className="flex items-center gap-1.5">
                      {!kit.is_default && (
                        <button
                          type="button"
                          disabled={updateKitMutation.isPending}
                          onClick={() => handleSetDefaultKit(kit)}
                          className={buttonClass({ variant: 'ghost', size: 'sm' })}
                          title="Set as default"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Default
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={deleteKitMutation.isPending}
                        onClick={() => setPendingDelete({ kind: 'kit', item: kit })}
                        aria-label={`Delete Brand Kit ${kit.name}`}
                        className="rounded-lg p-1.5 text-[var(--muted)] transition-colors hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                        title="Delete Brand Kit"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </Panel>

      {/* Media Library Section */}
      <Panel>
        <PanelHeader
          title="Media Assets"
          subtitle="Backgrounds, product shots, and custom visuals for your slides."
          action={
            <div className="flex flex-wrap items-center gap-3">
              <Pill tone={mediaLimitReached ? 'warn' : 'muted'}>
                {mediaCount} / {maxMedia} assets
              </Pill>
              {canEdit && (
                <>
                  <input
                    ref={mediaInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => handleUpload(e, 'MEDIA')}
                  />
                  <button
                    type="button"
                    disabled={mediaLimitReached || uploadMutation.isPending || isLoading}
                    onClick={() => mediaInputRef.current?.click()}
                    className={buttonClass({ variant: 'secondary', size: 'sm' })}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Upload Media
                  </button>
                </>
              )}
            </div>
          }
        />
        <div>
          {(store?.media?.length ?? 0) === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--line)] py-8 text-center">
              <p className="text-xs text-[var(--muted)]">No media assets uploaded yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {store?.media.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3"
                >
                  <AssetThumbnail asset={item} />
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-medium text-[var(--text)]">{item.name}</p>
                    {canEdit && (
                      <button
                        type="button"
                        disabled={deleteAssetMutation.isPending}
                        onClick={() => setPendingDelete({ kind: 'asset', item })}
                        aria-label={`Delete media ${item.name}`}
                        className="rounded-lg p-1 text-[var(--muted)] hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                        title="Delete media"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Panel>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        title="Confirm Deletion"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text)]">
            Are you sure you want to delete{' '}
            <span className="font-semibold">
              {pendingDelete?.item.name}
            </span>
            ? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPendingDelete(null)}
              className={buttonClass({ variant: 'secondary', size: 'sm' })}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={deleteAssetMutation.isPending || deleteKitMutation.isPending}
              className={buttonClass({ variant: 'danger', size: 'sm' })}
            >
              Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
