import Link from 'next/link';
import type { ReactNode } from 'react';
import { Mark } from '@/components/ui';

export function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="page">
      <header className="bar bar-brand"><Link href="/" className="flex min-h-11 items-center gap-3 font-bold no-underline"><Mark />alumnxRoleFinder</Link></header>
      <main className="page-inner">
        {children}
        <footer className="page-foot">
          <p>Built by Shravan Padhar for the Alumnx AI FDE Talent Hunt. Independent project, not an official Alumnx or WhatsApp product.</p>
          <p className="mt-2 flex flex-wrap gap-4"><Link className="link" href="/">Chat</Link><Link className="link" href="/how-it-works">How it works</Link><Link className="link" href="/privacy">Privacy</Link></p>
        </footer>
      </main>
    </div>
  );
}
