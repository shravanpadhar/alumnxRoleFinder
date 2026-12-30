'use client';
import * as Dialog from '@radix-ui/react-dialog';
import { CircleAlert, X } from 'lucide-react';
import type { ReactNode } from 'react';

export const ICON = { size: 20, strokeWidth: 1.75, 'aria-hidden': true } as const;

/** Original mark: a question line that ends at a role. */
export function Mark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M6 3h20a4 4 0 0 1 4 4v13a4 4 0 0 1-4 4H14l-8 6v-6a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4z" fill="#f36b22" />
      <path d="M8 17c4 0 4-7 8-7h4" fill="none" stroke="#0b1b45" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="23" cy="10" r="2.8" fill="#0b1b45" />
    </svg>
  );
}

/** The assistant's round profile picture, with the same line as the mark. */
export function Avatar({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <circle cx="16" cy="16" r="16" fill="#f36b22" />
      <path d="M8 20c5 0 4-8 9-8h4" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="23" cy="12" r="2.8" fill="#fff" />
    </svg>
  );
}

export function ErrorText({ children, action, onAction }: { children: ReactNode; action?: string; onAction?: () => void }) {
  return (
    <p className="error-text" role="alert">
      <CircleAlert size={16} strokeWidth={2} aria-hidden="true" className="mt-0.5 shrink-0" />
      <span>{children} {action && <button type="button" className="link" onClick={onAction}>{action}</button>}</span>
    </p>
  );
}

export function Skeleton({ rows = 3, height = 14 }: { rows?: number; height?: number }) {
  return (
    <div role="status" className="grid gap-3">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton" style={{ height, width: `${92 - (i % 3) * 14}%` }} />)}
    </div>
  );
}

/** Side panel: a column beside the chat on wide screens, otherwise a sheet with managed focus. */
export function SidePanel({ title, wide, onClose, children }: { title: string; wide: boolean; onClose: () => void; children: ReactNode }) {
  if (wide) {
    return (
      <aside className="pane pane-info" aria-label={title} tabIndex={-1} ref={(el) => { if (el && !el.dataset.seen) { el.dataset.seen = '1'; el.focus({ preventScroll: true }); } }}
        onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }} style={{ outline: 'none' }}>
        <div className="panel-bar">
          <h2 className="panel-title">{title}</h2>
          <button type="button" className="icon-btn" aria-label={`Close ${title}`} onClick={onClose}><X {...ICON} /></button>
        </div>
        <div className="panel-body">{children}</div>
      </aside>
    );
  }
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="sheet-side" aria-describedby={undefined}>
          <div className="panel-bar">
            <Dialog.Title className="panel-title">{title}</Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label={`Close ${title}`}><X {...ICON} /></Dialog.Close>
          </div>
          <div className="panel-body">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="dialog" aria-describedby={undefined}>
          <Dialog.Title className="panel-title">{title}</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
