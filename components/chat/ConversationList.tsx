'use client';
import { ChartNoAxesColumn, CircleHelp, Lock, MessageSquarePlus, MessageSquareText, Search, Sparkles, SunMoon } from 'lucide-react';
import Link from 'next/link';
import { Avatar, ErrorText, ICON, Skeleton } from '@/components/ui';
import { clock, dayLabel, toggleTheme } from '@/lib/client';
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

const RAIL = { size: 22, strokeWidth: 1.75, 'aria-hidden': true } as const;

export function ConversationList({ list, error, search, currentId, onSearch, onRetry, onOpen, onMemory }: Props) {
  return (
    <nav className="pane pane-list" aria-label="Your chats">
      <div className="rail">
        <button type="button" aria-current="page" title="Chats" onClick={() => onOpen(currentId)}><MessageSquareText {...RAIL} /><span>Chats</span></button>
        <button type="button" title="What I remember" onClick={onMemory}><Sparkles {...RAIL} /><span>Memory</span></button>
        <Link href="/dashboard" title="Dashboard"><ChartNoAxesColumn {...RAIL} /><span>Dashboard</span></Link>
        <Link href="/how-it-works" title="How it works" className="push"><CircleHelp {...RAIL} /><span>How it works</span></Link>
        <Link href="/privacy" title="Privacy"><Lock {...RAIL} /><span>Privacy</span></Link>
        <button type="button" className="only-wide" title="Light or dark theme" onClick={toggleTheme}><SunMoon {...RAIL} /><span>Light or dark theme</span></button>
      </div>
      <div className="list-main">
      <div className="list-head">
        <h2>alumnxRoleFinder</h2>
        <button type="button" className="icon-btn" aria-label="New chat" title="New chat" onClick={() => onOpen(null)}><MessageSquarePlus {...ICON} size={22} /></button>
      </div>
      <div className="search-box">
        <Search size={18} strokeWidth={2} aria-hidden="true" />
        <input className="search" type="search" placeholder="Search chats" aria-label="Search chats" value={search} onChange={(e) => onSearch(e.target.value)} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {error ? <div className="p-4"><ErrorText action="Try again" onAction={onRetry}>Chats didn&apos;t load.</ErrorText></div>
          : !list ? <div className="grid gap-8 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} rows={2} />)}</div>
            : !list.length ? <p className="small muted p-4">{search ? 'No chats match that search.' : 'Your chats will appear here.'}</p>
              : list.map((c) => (
                <button key={c.id} type="button" className="row" aria-current={c.id === currentId} onClick={() => onOpen(c.id)}>
                  <Avatar size={49} />
                  <span className="row-text">
                    <span className="row-top"><strong>{c.title}</strong><time dateTime={c.updatedAt}>{dayLabel(c.updatedAt) === 'Today' ? clock(c.updatedAt) : dayLabel(c.updatedAt)}</time></span>
                    <span className="row-preview">{c.preview.replace(/[*#_]/g, '')}</span>
                  </span>
                </button>
              ))}
      </div>
      </div>
    </nav>
  );
}
