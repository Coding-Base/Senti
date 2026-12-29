'use client';

import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useWalkthroughStore } from '@/stores/walkthroughStore';
import { useUpdateProfile } from '@/hooks/mutations/useAuthMutations';
import { WALKTHROUGH_STEPS } from '@/lib/walkthrough/steps';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { cx } from '@/components/ui/kit';

const CHAPTERS = (() => {
  const map = new Map<number, { num: number; label: string; firstStepIndex: number }>();
  WALKTHROUGH_STEPS.forEach((step, idx) => {
    if (!map.has(step.chapter)) {
      map.set(step.chapter, {
        num: step.chapter,
        label: step.chapterTitle,
        firstStepIndex: idx,
      });
    }
  });
  return Array.from(map.values());
})();

export function WalkthroughController() {
  const router = useRouter();
  const pathname = usePathname();
  const userId = useAuthStore((s) => s.user?.id);
  const hasCompletedWalkthrough = useAuthStore((s) => s.user?.has_completed_walkthrough);
  const { mutate: updateProfileMutate } = useUpdateProfile();

  const {
    isActive,
    showWelcomeModal,
    currentStepIndex,
    setShowWelcomeModal,
    startWalkthrough,
    exitWalkthrough,
    nextStep,
    prevStep,
    goToStep,
  } = useWalkthroughStore();

  const currentStep = WALKTHROUGH_STEPS[currentStepIndex] || WALKTHROUGH_STEPS[0];
  const isLastStep = currentStepIndex === WALKTHROUGH_STEPS.length - 1;

  const [highlightRect, setHighlightRect] = useState<DOMRect | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastNavStepRef = useRef<string | null>(null);

  // Persist completion on backend + local cache
  const markWalkthroughSeen = useCallback(() => {
    if (!userId) return;
    try {
      localStorage.setItem(`senti_walkthrough_seen_${userId}`, '1');
    } catch {
      // ignore storage errors
    }
    if (hasCompletedWalkthrough !== true) {
      updateProfileMutate({ has_completed_walkthrough: true });
    }
  }, [userId, hasCompletedWalkthrough, updateProfileMutate]);

  // Auto-prompt on first dashboard visit when backend flag is false
  useEffect(() => {
    if (!userId || isActive) return;
    if (hasCompletedWalkthrough === true) return;
    try {
      if (localStorage.getItem(`senti_walkthrough_seen_${userId}`) === '1') return;
    } catch {
      // ignore
    }
    const timer = setTimeout(() => {
      setShowWelcomeModal(true);
    }, 600);
    return () => clearTimeout(timer);
  }, [userId, hasCompletedWalkthrough, isActive, setShowWelcomeModal]);

  // Navigate to the active step's route only when activating or changing steps
  useEffect(() => {
    if (!isActive || !currentStep) {
      lastNavStepRef.current = null;
      return;
    }
    const stepKey = `${currentStepIndex}:${currentStep.route}`;
    if (lastNavStepRef.current === stepKey) return;
    lastNavStepRef.current = stepKey;
    if (pathname !== currentStep.route) {
      router.push(currentStep.route);
    }
  }, [isActive, currentStepIndex, currentStep, pathname, router]);

  // Locate and track the spotlight target element (rAF-throttled)
  const scheduleRectUpdate = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      if (!isActive || !currentStep?.targetSelector) {
        setHighlightRect(null);
        return;
      }
      const el = document.querySelector(currentStep.targetSelector);
      setHighlightRect(el ? el.getBoundingClientRect() : null);
    });
  }, [isActive, currentStep]);

  useEffect(() => {
    if (!isActive) {
      setHighlightRect(null);
      return;
    }

    let scrolled = false;
    const tryFindAndScroll = () => {
      if (!currentStep?.targetSelector) {
        setHighlightRect(null);
        return;
      }
      const el = document.querySelector(currentStep.targetSelector);
      if (el) {
        if (!scrolled) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          scrolled = true;
        }
        setHighlightRect(el.getBoundingClientRect());
      } else {
        setHighlightRect(null);
      }
    };

    const initialTimer = setTimeout(tryFindAndScroll, 180);
    const retryTimer = setTimeout(tryFindAndScroll, 550);
    const lateTimer = setTimeout(tryFindAndScroll, 1100);

    window.addEventListener('resize', scheduleRectUpdate);
    window.addEventListener('scroll', scheduleRectUpdate, true);

    return () => {
      clearTimeout(initialTimer);
      clearTimeout(retryTimer);
      clearTimeout(lateTimer);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      window.removeEventListener('resize', scheduleRectUpdate);
      window.removeEventListener('scroll', scheduleRectUpdate, true);
    };
  }, [isActive, currentStep, pathname, scheduleRectUpdate]);

  const handleStartFromWelcome = () => {
    markWalkthroughSeen();
    startWalkthrough(0);
  };

  const handleSkipWelcome = () => {
    markWalkthroughSeen();
    setShowWelcomeModal(false);
  };

  const handleFinishOrExit = () => {
    markWalkthroughSeen();
    exitWalkthrough();
    router.push('/dashboard');
  };

  const progressPct = useMemo(
    () => Math.round(((currentStepIndex + 1) / WALKTHROUGH_STEPS.length) * 100),
    [currentStepIndex]
  );

  return (
    <>
      {/* Welcome Modal for First-Time Users */}
      <Modal
        isOpen={showWelcomeModal}
        onClose={handleSkipWelcome}
        title="Welcome to Senti"
        maxWidth="max-w-lg"
      >
        <div className="space-y-6">
          <div className="flex items-start gap-4 border-b border-[var(--line)] pb-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface-hover)] text-[var(--accent-text)]">
              <Compass size={22} />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-semibold tracking-tight text-[var(--text)]">
                Take a guided 2-minute tour?
              </h3>
              <p className="text-sm leading-relaxed text-[var(--muted)]">
                Learn the complete workflow from creator profiling to executive reporting.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              What you will cover
            </p>
            <div className="grid gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface-hover)]/60 p-4 text-[13px] text-[var(--text)] sm:grid-cols-2">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 size={15} className="shrink-0 text-[var(--pos)]" />
                <span>Profile creators &amp; read Senti Scores</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 size={15} className="shrink-0 text-[var(--pos)]" />
                <span>Build proposals &amp; run AI Audits</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 size={15} className="shrink-0 text-[var(--pos)]" />
                <span>Monitor live metrics &amp; all buttons</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 size={15} className="shrink-0 text-[var(--pos)]" />
                <span>Download PDFs, .pptx decks &amp; CSV</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
            <p className="text-xs text-[var(--muted)]">
              Replay anytime from <strong className="text-[var(--text)]">Settings → General</strong>.
            </p>
            <div className="flex items-center gap-2.5">
              <Button variant="secondary" onClick={handleSkipWelcome}>
                Skip for now
              </Button>
              <Button onClick={handleStartFromWelcome}>
                <Play size={14} className="fill-current" /> Start Tutorial
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Active Demo / Tutorial Mode Banner & Coach */}
      {isActive && currentStep && (
        <>
          {/* Persistent Top Demo Mode Banner (below Modal z-[70]) */}
          <div className="fixed inset-x-0 top-0 z-[60] border-b border-indigo-500/30 bg-[var(--surface)]/95 px-4 py-2 shadow-md backdrop-blur-md">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/15 px-2.5 py-1 text-xs font-semibold text-indigo-400">
                  <Sparkles size={12} /> Demo / Tutorial Mode
                </span>
                <span className="text-xs font-medium text-[var(--text)]">
                  Chapter {currentStep.chapter}: {currentStep.chapterTitle}
                </span>
                <span className="hidden text-xs text-[var(--muted)] sm:inline">
                  · Step {currentStepIndex + 1} of {WALKTHROUGH_STEPS.length} ({progressPct}%)
                </span>
              </div>

              {/* Chapter Quick-Jump Pills */}
              <div className="hidden items-center gap-1 lg:flex">
                {CHAPTERS.map((ch) => {
                  const isCurrent = ch.num === currentStep.chapter;
                  return (
                    <button
                      key={ch.num}
                      type="button"
                      onClick={() => goToStep(ch.firstStepIndex)}
                      className={cx(
                        'rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors',
                        isCurrent
                          ? 'bg-[var(--accent)] text-white'
                          : 'text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                      )}
                    >
                      {ch.num}. {ch.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleFinishOrExit}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
              >
                <X size={13} /> Exit Tutorial
              </button>
            </div>
          </div>

          {/* Non-blocking Spotlight Ring around target element */}
          {highlightRect && highlightRect.bottom > 48 && (
            <div
              aria-hidden="true"
              className="pointer-events-none fixed z-[55] rounded-2xl ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg)] shadow-[0_0_0_4px_rgba(99,102,241,0.18)] transition-all duration-300"
              style={{
                top: highlightRect.top - 6,
                left: Math.max(4, highlightRect.left - 6),
                width: highlightRect.width + 12,
                height: highlightRect.height + 12,
              }}
            />
          )}

          {/* Floating Tutorial Coach Card (below Modal z-[70]) */}
          <aside
            aria-label="Interactive walkthrough step"
            className="fixed bottom-4 right-4 z-[60] w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-text)]">
                Chapter {currentStep.chapter} · Step {currentStepIndex + 1}/{WALKTHROUGH_STEPS.length}
              </span>
              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[var(--surface-hover)]">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <h3 className="mt-2 text-base font-semibold text-[var(--text)]">
              {currentStep.title}
            </h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--muted)]">
              {currentStep.description}
            </p>

            {currentStep.actionHint && (
              <div className="mt-3 rounded-xl border border-indigo-500/25 bg-indigo-500/10 px-3 py-2 text-xs leading-relaxed text-[var(--text)]">
                <strong className="font-semibold text-indigo-400">Try it: </strong>
                {currentStep.actionHint}
              </div>
            )}

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
              <Button
                size="small"
                variant="secondary"
                onClick={prevStep}
                disabled={currentStepIndex === 0}
              >
                <ArrowLeft size={14} /> Back
              </Button>

              {isLastStep ? (
                <Button size="small" onClick={handleFinishOrExit}>
                  <CheckCircle2 size={14} /> Finish Tutorial
                </Button>
              ) : (
                <Button size="small" onClick={nextStep}>
                  Next <ArrowRight size={14} />
                </Button>
              )}
            </div>
          </aside>
        </>
      )}
    </>
  );
}
