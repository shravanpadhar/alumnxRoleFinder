import { ChatShell } from '@/components/chat/ChatShell';
import { kitEnabled } from '@/lib/env';

export const dynamic = 'force-dynamic';

export default function Page() {
  return <ChatShell kitEnabled={kitEnabled()} />;
}
