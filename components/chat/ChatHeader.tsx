'use client';
import * as Popover from '@radix-ui/react-popover';
import { ArrowLeft, Brain, EllipsisVertical, Moon, Sun, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ICON, Mark } from '@/components/ui';

interface Props { subtitle: string; canDelete: boolean; onBack: () => void; onMemory: () => void; onDelete: () => void }

export function ChatHeader({ subtitle, canDelete, onBack, onMemory, onDelete }: Props) {
  const [open, setOpen] = useState(false);
  const pick = (f: () => void) => () => { setOpen(false); f(); };
  const dark = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark';
  const toggleTheme = () => {
    const next = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch { /* storage is blocked */ }
  };
  return (
    <header className="bar bar-brand">
      <button type="button" className="icon-btn only-mobile -ml-3" aria-label="Back to chats" onClick={onBack}><ArrowLeft {...ICON} /></button>
      <Mark size={36} />
      <div className="min-w-0 flex-1">
        <h1>alumnxRoleFinder</h1>
        <small role="status" className="truncate">{subtitle}</small>
      </div>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger className="icon-btn" aria-label="Chat menu"><EllipsisVertical {...ICON} /></Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="pop" align="end" sideOffset={4} aria-label="Chat menu">
            <button type="button" onClick={pick(onMemory)}><Brain {...ICON} />What I remember</button>
            <button type="button" onClick={pick(toggleTheme)}>{dark ? <Sun {...ICON} /> : <Moon {...ICON} />}{dark ? 'Light theme' : 'Dark theme'}</button>
            {canDelete && <button type="button" className="btn-danger" onClick={pick(onDelete)}><Trash2 {...ICON} />Delete this chat</button>}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </header>
  );
}
