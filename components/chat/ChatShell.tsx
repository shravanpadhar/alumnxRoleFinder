'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { ErrorText, Modal, SidePanel } from '@/components/ui';
import type { RankedJob, Stage } from '@/lib/types';
import { ChatHeader } from './ChatHeader';
import { Composer } from './Composer';
import { ConversationList } from './ConversationList';
import { useCookiesBlocked, useMedia, useOnline } from './hooks';
import { MemoryPanel } from './MemoryPanel';
import { MessageInfoPanel } from './MessageInfoPanel';
import { MessageList, RESUME_STARTER } from './MessageList';
import { ResumeSheet } from './ResumeSheet';
import { useChat } from './useChat';

const KitSheet = dynamic(() => import('@/components/kit/KitSheet').then((m) => m.KitSheet), { ssr: false });

const STAGES: Record<Stage | 'sending', string> = {
  sending: 'Sending', routing: 'Understanding your question', reading_kb: 'Reading the Knowledge Base', reading_resume: 'Reading and removing contact details',
  searching_jobs: 'Searching Alumnx Jobs', ranking_jobs: 'Ranking jobs', checking: 'Checking the facts',
};

type Panel = { kind: 'info'; messageId: string; section?: string } | { kind: 'memory' } | null;

export function ChatShell({ kitEnabled }: { kitEnabled: boolean }) {
  const chat = useChat();
  const wide = useMedia('(min-width: 1200px)');
  const online = useOnline();
  const cookiesBlocked = useCookiesBlocked();
  const [view, setView] = useState<'chat' | 'list'>('chat');
  const [panel, setPanel] = useState<Panel>(null);
  const [upload, setUpload] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [kit, setKit] = useState<{ job: RankedJob | null } | null>(null);
  const [slow, setSlow] = useState(false);
  const opener = useRef<HTMLElement | null>(null);

  const busy = chat.stage !== null;
  useEffect(() => {
    if (!busy) { setSlow(false); return; }
    const t = setTimeout(() => setSlow(true), 12_000);
    return () => clearTimeout(t);
  }, [busy]);
  useEffect(() => { setPanel((p) => (p?.kind === 'info' ? null : p)); }, [chat.id]);

  const openPanel = (p: Panel) => { opener.current ??= document.activeElement as HTMLElement | null; setPanel(p); };
  const closePanel = () => {
    setPanel(null);
    const el = opener.current;
    opener.current = null;
    if (el?.isConnected) el.focus(); else document.getElementById('message')?.focus();
  };
  const openChat = (id: string | null) => { chat.open(id); setView('chat'); };
  const stageText = chat.stage ? STAGES[chat.stage] : null;

  const index = panel?.kind === 'info' ? chat.messages.findIndex((m) => m.id === panel.messageId) : -1;
  const infoMessage = chat.messages[index];
  const turnId = chat.messages.slice(0, Math.max(0, index)).findLast((m) => m.role === 'user')?.id ?? null;

  return (
    <>
      <a href="#message" className="skip">Skip to message box</a>
      <main className={`shell ${panel ? 'with-info' : ''}`} data-view={view}>
        <ConversationList list={chat.list} error={chat.listError} search={chat.search} currentId={chat.id} onSearch={chat.setSearch}
          onRetry={() => void chat.refreshList(chat.search)} onOpen={openChat} onMemory={() => openPanel({ kind: 'memory' })} />
        <section className="pane pane-chat" aria-label="Chat">
          <ChatHeader subtitle={stageText ? `${stageText}…` : online ? 'online' : 'waiting for network'} canDelete={chat.id !== null && chat.loadState === 'ready'}
            onBack={() => setView('list')} onMemory={() => openPanel({ kind: 'memory' })} onDelete={() => { setDeleteFailed(false); setConfirmDelete(true); }} />
          <MessageList messages={chat.messages} loadState={chat.loadState} stageText={stageText} slow={slow}
            onStarter={(t) => { if (t === RESUME_STARTER) setUpload(true); else void chat.send({ text: t }); }}
            onRetry={(m) => void chat.send(m.file ? { file: m.file } : { text: m.content }, m)}
            onReload={chat.reload} onNew={() => openChat(null)}
            onInfo={(messageId, section) => openPanel({ kind: 'info', messageId, section })}
            onFeedback={chat.setFeedback} onImprove={kitEnabled ? (job) => { setPanel(null); setKit({ job }); } : undefined} />
          {cookiesBlocked && <p className="notice" role="status">Allow cookies for this site to keep your chat history.</p>}
          <Composer busy={busy || chat.loadState !== 'ready'} online={online} onSend={(text) => void chat.send({ text })} onAttach={() => setUpload(true)} />
        </section>
        {panel?.kind === 'memory' && (
          <SidePanel title="What I remember" wide={wide} onClose={closePanel}><MemoryPanel onDeletedAll={() => { closePanel(); chat.reset(); }} /></SidePanel>
        )}
        {panel?.kind === 'info' && infoMessage && chat.id && (
          <SidePanel title="Message info" wide={wide} onClose={closePanel}>
            <MessageInfoPanel key={infoMessage.id} conversationId={chat.id} message={infoMessage} turnId={turnId} section={panel.section} />
          </SidePanel>
        )}
      </main>
      {upload && <ResumeSheet onClose={() => setUpload(false)} onFile={(file) => { setUpload(false); void chat.send({ file }); }} />}
      {confirmDelete && (
        <Modal title="Delete this chat?" onClose={() => setConfirmDelete(false)}>
          <p className="mt-3">Its messages and feedback are deleted. This can&apos;t be undone.</p>
          {deleteFailed && <div className="mt-3"><ErrorText>The chat wasn&apos;t deleted. Try again.</ErrorText></div>}
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className="btn btn-danger" onClick={() => { chat.remove(chat.id!).then(() => setConfirmDelete(false), () => setDeleteFailed(true)); }}>Delete chat</button>
            <button type="button" className="btn" onClick={() => setConfirmDelete(false)}>Keep it</button>
          </div>
        </Modal>
      )}
      {kit && chat.id && (
        <KitSheet job={kit.job} resume={chat.resume} conversationId={chat.id} onClose={() => setKit(null)}
          onUpload={() => { setKit(null); setUpload(true); }} />
      )}
    </>
  );
}
