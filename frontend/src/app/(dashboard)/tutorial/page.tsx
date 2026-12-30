'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Compass, Loader2, Play, PlayCircle, Search, Video } from 'lucide-react';
import { api } from '@/lib/api';
import { TutorialVideo } from '@/lib/types';
import { useWalkthroughStore } from '@/stores/walkthroughStore';
import { Button } from '@/components/ui/Button';
import { EmptyState, Panel, Pill, cx } from '@/components/ui/kit';

export default function TutorialPage() {
  const startWalkthrough = useWalkthroughStore((s) => s.startWalkthrough);

  const { data: videos = [], isLoading } = useQuery<TutorialVideo[]>({
    queryKey: ['tutorials', 'public'],
    queryFn: () => api.get<TutorialVideo[]>('/tutorials/'),
  });

  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [activeId, setActiveId] = useState<number | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    videos.forEach((v) => {
      if (v.category) set.add(v.category);
    });
    return ['ALL', ...Array.from(set)];
  }, [videos]);

  const filteredVideos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return videos.filter((v) => {
      if (selectedCategory !== 'ALL' && v.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        (v.description || '').toLowerCase().includes(q) ||
        (v.category || '').toLowerCase().includes(q)
      );
    });
  }, [videos, selectedCategory, search]);

  useEffect(() => {
    if (filteredVideos.length === 0) {
      setActiveId(null);
      return;
    }
    if (!activeId || !filteredVideos.some((v) => v.id === activeId)) {
      setActiveId(filteredVideos[0].id);
    }
  }, [filteredVideos, activeId]);

  const activeVideo = useMemo(
    () => filteredVideos.find((v) => v.id === activeId) || filteredVideos[0] || null,
    [filteredVideos, activeId]
  );

  return (
    <div className="mx-auto max-w-[1240px] space-y-6 pb-16">
      {/* Header */}
      <header
        data-tour="tutorial-hub-header"
        className="flex flex-wrap items-end justify-between gap-4"
      >
        <div>
          <h1 className="text-[28px] font-medium leading-[34px] tracking-[-0.02em]">
            Tutorial &amp; Video Guides
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Watch step-by-step video walkthroughs at your own pace to get the most out of Senti.
          </p>
        </div>
        <Button variant="secondary" onClick={() => startWalkthrough(0)}>
          <Compass size={15} /> Replay Quick Tour
        </Button>
      </header>

      {isLoading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="animate-spin text-[var(--accent)]" size={28} />
        </div>
      ) : videos.length === 0 ? (
        <Panel>
          <EmptyState
            title="No tutorial videos published yet"
            text="Check back soon for step-by-step video guides, or take the Quick Tour above."
          />
        </Panel>
      ) : (
        <>
          {/* Featured Video Player */}
          {activeVideo && (
            <Panel className="overflow-hidden p-0">
              <div className="grid lg:grid-cols-[1.65fr_1fr]">
                <div className="relative aspect-video w-full bg-black">
                  <iframe
                    key={activeVideo.id}
                    src={`${activeVideo.embed_url}?rel=0`}
                    title={activeVideo.title}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
                <div className="flex flex-col justify-between p-5 sm:p-6">
                  <div className="space-y-3">
                    <Pill tone="accent">{activeVideo.category}</Pill>
                    <h2 className="text-xl font-semibold tracking-tight text-[var(--text)]">
                      {activeVideo.title}
                    </h2>
                    {activeVideo.description ? (
                      <p className="text-sm leading-relaxed text-[var(--muted)]">
                        {activeVideo.description}
                      </p>
                    ) : (
                      <p className="text-sm text-[var(--muted)]">
                        Watch this guide to learn how this workflow works inside Senti.
                      </p>
                    )}
                  </div>
                  <div className="mt-6 border-t border-[var(--line)] pt-4 text-xs text-[var(--muted)]">
                    Select any video below to switch lessons.
                  </div>
                </div>
              </div>
            </Panel>
          )}

          {/* Filter & Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={cx(
                    'rounded-xl px-3 py-1.5 text-xs font-medium transition-colors',
                    selectedCategory === cat
                      ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                  )}
                >
                  {cat === 'ALL' ? 'All topics' : cat}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tutorials…"
                className="h-9 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] pl-9 pr-3 text-sm text-[var(--text)] outline-none placeholder:text-[var(--muted)] focus:border-[var(--accent)]"
              />
            </div>
          </div>

          {/* Video Grid */}
          {filteredVideos.length === 0 ? (
            <Panel>
              <EmptyState
                title="No matching tutorials"
                text="Try clearing your search or choosing another topic."
              />
            </Panel>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredVideos.map((vid) => {
                const isSelected = activeVideo?.id === vid.id;
                return (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => {
                      setActiveId(vid.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={cx(
                      'group flex flex-col overflow-hidden rounded-2xl border bg-[var(--surface)] text-left transition-all hover:shadow-md',
                      isSelected
                        ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/20'
                        : 'border-[var(--line)] hover:border-[var(--accent)]/50'
                    )}
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-black">
                      <img
                        src={vid.thumbnail_url}
                        alt={vid.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-90 transition-opacity group-hover:bg-black/35">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-slate-900 shadow-lg transition-transform group-hover:scale-110">
                          <Play size={18} className="ml-0.5 fill-current" />
                        </span>
                      </div>
                      <span className="absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                        {vid.category}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <h3 className="font-semibold leading-snug text-[var(--text)]">
                        {vid.title}
                      </h3>
                      {vid.description && (
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">
                          {vid.description}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
