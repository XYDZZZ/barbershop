'use client';

import React, { useEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
}

interface ToastViewportProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
  onPauseChange: (paused: boolean) => void;
}

export function ToastViewport({
  toasts,
  onDismiss,
  onPauseChange,
}: ToastViewportProps) {
  const regionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = regionRef.current;
    if (!el) return;
    if (
      !Object.hasOwn(HTMLElement.prototype, 'popover') ||
      typeof el.showPopover !== 'function'
    ) {
      return;
    }

    try {
      if (toasts.length > 0 && !el.matches(':popover-open')) {
        el.showPopover();
      } else if (toasts.length === 0 && el.matches(':popover-open')) {
        el.hidePopover();
      }
    } catch {
      // Ignore if already open/closed
    }
  }, [toasts.length]);

  const latestToast = toasts[toasts.length - 1];

  return (
    <>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {latestToast ? latestToast.message : ''}
      </div>

      <div
        ref={regionRef}
        role="region"
        aria-label="Notifikasi"
        {...({ popover: 'manual' } as Record<string, string>)}
        onMouseEnter={() => onPauseChange(true)}
        onMouseLeave={() => onPauseChange(false)}
        onFocus={() => onPauseChange(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            onPauseChange(false);
          }
        }}
        className={`bayang-toast-region no-print z-50 flex flex-col gap-2 pointer-events-none ${
          toasts.length === 0 ? 'hidden' : ''
        }`}
      >
        {toasts.map((toast) => {
          const Icon =
            toast.variant === 'error'
              ? AlertCircle
              : toast.variant === 'info'
                ? Info
                : CheckCircle2;

          const badgeBg =
            toast.variant === 'error'
              ? 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
              : toast.variant === 'info'
                ? 'bg-[var(--info-soft)] text-[var(--info-text)]'
                : 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold-text)]';

          return (
            <div
              key={toast.id}
              className="bayang-toast-item pointer-events-auto w-full surface-card rounded-2xl px-3.5 py-2.5 shadow-2xl border border-[var(--border-strong)] flex items-center gap-3"
            >
              <span
                className={`inline-flex items-center justify-center w-7 h-7 rounded-xl shrink-0 ${badgeBg}`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>
              <p className="text-xs font-medium text-[var(--text-primary)] flex-1 leading-snug">
                {toast.message}
              </p>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Tutup notifikasi"
                className="inline-flex items-center justify-center rounded-lg p-1 min-w-[28px] min-h-[28px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] shrink-0 transition-colors"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}
