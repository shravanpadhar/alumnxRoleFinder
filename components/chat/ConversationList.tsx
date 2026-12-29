'use client';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { ErrorText, ICON, Mark, Skeleton } from '@/components/ui';
import { clock, dayLabel } from '@/lib/client';
import type { ConversationItem } from '@/lib/types';

interface Props {
  list: ConversationItem[] | null;
  error: boolean;
  search: string;
  currentId: string | null;
  onSearch: (q: string) => void;
  onRetry: () => void;
  onOpen: (id: string | null) => void;
  onMemory: () => void;
}

export function ConversationList({ list, error, search, currentId, onSearch, onRetry, onOpen, onMemory }: Props) {
  return (
    <nav className="pane pane-list" aria-label="Your chats">
      <div className="bar bar-brand">
        <Mark />
        <h2 className="flex-1">alumnxRoleFinder</h2>
        <button type="button" className="icon-btn" aria-label="New chat" onClick={() => onOpen(null)}><Plus {...ICON} /></button>
      </div>
      <div className="p-3">
        <input className="search" type="search" placeholder="Search chats" aria-label="Search chats" value={search} onChange={(e) => onSearch(e.target.value)} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {error ? <div className="p-4"><ErrorText action="Try again" onAction={onRetry}>Chats didn&apos;t load.</ErrorText></div>
          : !list ? <div className="grid gap-8 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} rows={2} />)}</div>
            : !list.length ? <p className="small muted p-4">{search ? 'No chats match that search.' : 'Your chats will appear here.'}</p>
              : list.map((c) => (
                <button key={c.id} type="button" className="row" aria-current={c.id === currentId} onClick={() => onOpen(c.id)}>
                  <strong>{c.title}</strong>
                  <span>{c.preview.replace(/[*#_]/g, '')}</span>
                  <span>{dayLabel(c.updatedAt) === 'Today' ? clock(c.updatedAt) : dayLabel(c.updatedAt)}</span>
                </button>
              ))}
      </div>
      <div className="list-links">
        <button type="button" onClick={onMemory}>What I remember</button>
        <Link href="/how-it-works">How it works</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/dashboard">Dashboard</Link>
      </div>
    </nav>
  );
}
