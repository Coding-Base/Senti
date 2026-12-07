'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}

export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children, maxWidth = 'max-w-md' }) => {
  const titleId = useId();
  const [mounted, setMounted] = useState(false);
  const openedAtRef = useRef<number>(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Track open timestamp & lock body scroll while modal is open
  useEffect(() => {
    if (!isOpen) return;
    openedAtRef.current = Date.now();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  const handleBackdropClick = () => {
    // Ignore mobile synthetic/ghost clicks firing immediately on open
    if (Date.now() - openedAtRef.current < 180) return;
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-3 sm:p-4">
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={handleBackdropClick}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative z-10 max-h-[90dvh] w-full overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-xl)] ${maxWidth}`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 sm:px-5 py-3.5 sm:py-4">
          <h3 id={titleId} className="text-sm sm:text-base font-medium tracking-tight text-[var(--text)] truncate">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-[var(--muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)] shrink-0 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-4 sm:p-5">{children}</div>
      </div>
    </div>,
    document.body
  );
};
