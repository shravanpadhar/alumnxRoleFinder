import type { Metadata } from 'next';
import { ChatShell } from '@/components/chat/ChatShell';
import { kitEnabled } from '@/lib/env';

export const metadata: Metadata = { title: 'Chat', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default function Page() {
  return <ChatShell kitEnabled={kitEnabled()} />;
}
