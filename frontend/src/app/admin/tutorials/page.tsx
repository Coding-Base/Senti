'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Edit2,
  Eye,
  EyeOff,
  Loader2,
  PlayCircle,
  Plus,
  RefreshCw,
  Trash2,
  Video,
} from 'lucide-react';
import adminApi from '@/lib/adminApi';
import { useAdminThemeStore } from '@/stores/adminThemeStore';
import { TutorialVideo } from '@/lib/types';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

const CATEGORIES = [
  'Getting Started',
  'Creators',
  'Campaigns',
  'Reports',
  'Billing & Team',
] as const;

function extractPreviewId(url: string): string | null {
  const v = url.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(v)) return v;
  try {
    const u = new URL(v);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com'].includes(host)) {
      if (u.pathname === '/watch') {
        const id = u.searchParams.get('v') || '';
        return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
      }
      for (const prefix of ['/embed/', '/shorts/', '/live/', '/v/']) {
        if (u.pathname.startsWith(prefix)) {
          const id = u.pathname.slice(prefix.length).split('/')[0];
          return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

export default function AdminTutorialsPage() {
  const queryClient = useQueryClient();
  const { theme } = useAdminThemeStore();
  const isDark = theme === 'dark';

  const {
    data: videos = [],
    isLoading,
    isFetching,
    refetch,
  } = useQuery<TutorialVideo[]>({
    queryKey: ['admin', 'tutorials'],
    queryFn: () => adminApi.get<TutorialVideo[]>('/tutorials/'),
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TutorialVideo | null>(null);
  const [title, setTitle] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [category, setCategory] = useState<string>('Getting Started');
  const [description, setDescription] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [isPublished, setIsPublished] = useState(true);
  const [formError, setFormError] = useState('');

  const previewId = useMemo(() => extractPreviewId(youtubeUrl), [youtubeUrl]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setYoutubeUrl('');
    setCategory('Getting Started');
    setDescription('');
    setDisplayOrder(String(videos.length));
    setIsPublished(true);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (video: TutorialVideo) => {
    setEditing(video);
    setTitle(video.title);
    setYoutubeUrl(video.youtube_url);
    setCategory(video.category || 'Getting Started');
    setDescription(video.description || '');
    setDisplayOrder(String(video.display_order ?? 0));
    setIsPublished(video.is_published);
    setFormError('');
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title: title.trim(),
        youtube_url: youtubeUrl.trim(),
        category,
        description: description.trim(),
        display_order: Math.max(0, Number.parseInt(displayOrder, 10) || 0),
        is_published: isPublished,
      };
      if (editing) {
        return adminApi.patch<TutorialVideo>(`/tutorials/${editing.id}/`, payload);
      }
      return adminApi.post<TutorialVideo>('/tutorials/', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'tutorials'] });
      setModalOpen(false);
    },
    onError: (err: unknown) => {
      setFormError(err instanceof Error ? err.message : 'Failed to save tutorial video.');
    },
  });

  const togglePublishMutation = useMutation({
    mutationFn: (video: TutorialVideo) =>
      adminApi.patch<TutorialVideo>(`/tutorials/${video.id}/`, {
        is_published: !video.is_published,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'tutorials'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.delete(`/tutorials/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'tutorials'] });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!title.trim()) {
      setFormError('Please enter a video title.');
      return;
    }
    if (!previewId) {
      setFormError('Please enter a valid YouTube link (youtube.com/watch?v=... or youtu.be/...).');
      return;
    }
    saveMutation.mutate();
  };

  const cardBg = isDark
    ? 'bg-slate-900/70 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';
  const inputCls = isDark
    ? 'w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500'
    : 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tutorial Videos</h1>
          <p className={`mt-1 text-sm ${mutedText}`}>
            Add and manage YouTube tutorial embeds shown to users on the dashboard Tutorial page.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
              isDark
                ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
            Refresh
          </button>
          <Button onClick={openCreate}>
            <Plus size={15} /> Add Tutorial Video
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="animate-spin text-indigo-500" size={26} />
        </div>
      ) : videos.length === 0 ? (
        <div className={`rounded-2xl border p-12 text-center ${cardBg}`}>
          <Video size={36} className={`mx-auto mb-3 ${mutedText}`} />
          <h2 className="text-base font-semibold">No tutorial videos yet</h2>
          <p className={`mt-1 text-sm ${mutedText}`}>
            Add your first YouTube tutorial so new users can watch guides at their own pace.
          </p>
          <div className="mt-5">
            <Button onClick={openCreate}>
              <Plus size={15} /> Add Tutorial Video
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {videos.map((vid) => (
            <div
              key={vid.id}
              className={`flex flex-col overflow-hidden rounded-2xl border shadow-sm ${cardBg}`}
            >
              <div className="relative aspect-video w-full bg-slate-950">
                <img
                  src={vid.thumbnail_url}
                  alt={vid.title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute left-3 top-3 flex items-center gap-1.5">
                  <span className="rounded-full bg-black/75 px-2.5 py-0.5 text-[11px] font-medium text-white">
                    {vid.category}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      vid.is_published
                        ? 'bg-emerald-500/90 text-white'
                        : 'bg-amber-500/90 text-slate-950'
                    }`}
                  >
                    {vid.is_published ? 'Published' : 'Draft'}
                  </span>
                </div>
                <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/75 px-2 py-0.5 text-[11px] font-medium text-white">
                  Order #{vid.display_order}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="font-semibold leading-snug">{vid.title}</h3>
                  {vid.description && (
                    <p className={`mt-1.5 line-clamp-2 text-xs leading-relaxed ${mutedText}`}>
                      {vid.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-700/20 pt-3">
                  <button
                    type="button"
                    onClick={() => togglePublishMutation.mutate(vid)}
                    className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                      vid.is_published
                        ? 'text-emerald-500 hover:text-emerald-400'
                        : `${mutedText} hover:text-indigo-400`
                    }`}
                  >
                    {vid.is_published ? <Eye size={14} /> : <EyeOff size={14} />}
                    {vid.is_published ? 'Published' : 'Publish'}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(vid)}
                      className={`rounded-lg p-1.5 transition-colors ${
                        isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-600'
                      }`}
                      title="Edit tutorial"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Delete "${vid.title}"?`)) {
                          deleteMutation.mutate(vid.id);
                        }
                      }}
                      className="rounded-lg p-1.5 text-rose-500 transition-colors hover:bg-rose-500/10"
                      title="Delete tutorial"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Tutorial Video' : 'Add Tutorial Video'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. How to Profile a Creator & Read Senti Scores"
              className={inputCls}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
              YouTube URL or Video ID *
            </label>
            <input
              type="text"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className={inputCls}
            />
          </div>

          {previewId && (
            <div className="overflow-hidden rounded-xl border border-[var(--line)] bg-black">
              <div className="relative aspect-video w-full">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${previewId}?rel=0`}
                  title="YouTube Preview"
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputCls}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Display Order</label>
              <input
                type="number"
                min={0}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief summary of what this tutorial covers..."
              className={inputCls}
            />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-4 w-4 rounded accent-indigo-600"
            />
            <span>Published (visible to users on Tutorial page)</span>
          </label>

          <div className="flex justify-end gap-2.5 border-t border-[var(--line)] pt-3">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending}>
              <PlayCircle size={14} /> {editing ? 'Save Changes' : 'Create Tutorial'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
