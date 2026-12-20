'use client';

import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface NativeDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  variant?: 'center' | 'drawer';
  maxWidthClass?: string;
  lightDismiss?: boolean;
}

export function NativeDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  variant = 'center',
  maxWidthClass = '',
  lightDismiss = true,
}: NativeDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      if (open) {
        onClose();
      }
    };

    dialog.addEventListener('close', handleClose);
    return () => {
      dialog.removeEventListener('close', handleClose);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!lightDismiss) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    if ('closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      pressedOutsideRef.current = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutsideRef.current && isOutside(e)) {
        dialog.close();
      }
      pressedOutsideRef.current = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, [lightDismiss]);

  const baseClass = variant === 'drawer' ? 'bayang-drawer' : 'bayang-dialog';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={`${baseClass} ${maxWidthClass}`.trim()}
      {...(lightDismiss
        ? ({ closedby: 'any' } as Record<string, string>)
        : ({ closedby: 'closerequest' } as Record<string, string>))}
    >
      <div
        className={`flex flex-col ${
          variant === 'drawer' ? 'h-full max-h-[88dvh] md:max-h-dvh' : 'max-h-[90dvh]'
        }`}
      >
        <header className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[var(--border-subtle)] sticky top-0 bg-[var(--bg-card)] z-10">
          <div className="min-w-0">
            <h1
              id={titleId}
              className="text-base font-semibold tracking-tight text-[var(--text-primary)] truncate"
            >
              {title}
            </h1>
            {subtitle ? (
              <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Tutup"
            className="inline-flex items-center justify-center rounded-lg p-1.5 min-w-[36px] min-h-[36px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </dialog>
  );
}
