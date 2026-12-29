'use client';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ClientError, postTurn } from '@/lib/client';
import type { ConversationItem, Label, PrivateResume, Stage, StoredMessage, TurnEvent } from '@/lib/types';

export interface ChatMessage extends Omit<StoredMessage, 'clientId' | 'replyTo'> {
  key: string;
  clientId: string | null;
  /** One tick is sent, two grey are saved, two blue are answered. */
  delivery?: 'sending' | 'saved' | 'answered' | 'failed';
  error?: string;
  /** This session only: the real file name and file are never stored on the server. */
  file?: File;
  fresh?: boolean;
}

const idFrom = (path: string) => path.match(/^\/c\/([0-9a-f-]{36})$/i)?.[1] ?? null;

function fromStored(list: StoredMessage[]): ChatMessage[] {
  const answered = new Set(list.map((m) => m.replyTo));
  return list.map((m) => ({ ...m, key: m.id, ...(m.role === 'user' ? { delivery: answered.has(m.id) ? 'answered' as const : 'saved' as const } : {}) }));
}

export function useChat() {
  const pathname = usePathname();
  const pathId = idFrom(pathname);
  const [list, setList] = useState<ConversationItem[] | null>(null);
  const [listError, setListError] = useState(false);
  const [search, setSearch] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadState, setLoadState] = useState<'ready' | 'loading' | 'missing' | 'error'>(pathId ? 'loading' : 'ready');
  const [stage, setStage] = useState<Stage | 'sending' | null>(null);
  const [resume, setResume] = useState<PrivateResume | null>(null);
  /** Conversation on screen. Null is a new chat. */
  const current = useRef<string | null>(null);
  /** Changes whenever another chat opens, so late events from an earlier chat are ignored. */
  const view = useRef(0);
  const touched = useRef(false);

  const refreshList = useCallback(async (q: string) => {
    try {
      setList(await api<ConversationItem[]>(`/api/conversations?q=${encodeURIComponent(q)}`));
      setListError(false);
    } catch { setListError(true); }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void refreshList(search), search ? 250 : 0);
    return () => clearTimeout(t);
  }, [search, refreshList]);

  const load = useCallback(async (id: string) => {
    const mine = ++view.current;
    current.current = id;
    setLoadState('loading');
    setMessages([]);
    setStage(null);
    try {
      for (let tries = 0; ; tries++) {
        const c = await api<{ messages: StoredMessage[] }>(`/api/conversations/${id}`);
        if (view.current !== mine) return;
        const next = fromStored(c.messages);
        const last = next.at(-1);
        // The page may have been refreshed while a reply was being written: wait for it.
        const waiting = last?.role === 'user' && Date.now() - Date.parse(last.createdAt) < 90_000 && tries < 30;
        if (last?.role === 'user' && !waiting) { last.delivery = 'failed'; last.error = 'Not answered.'; }
        setMessages(next);
        setLoadState('ready');
        setStage(waiting ? 'sending' : null);
        if (!waiting) return;
        await new Promise((r) => setTimeout(r, 3000));
        if (view.current !== mine) return;
      }
    } catch (e) {
      if (view.current === mine) setLoadState(e instanceof ClientError && e.status === 404 ? 'missing' : 'error');
    }
  }, []);

  useEffect(() => {
    if (pathId === current.current) return;
    if (pathId) void load(pathId);
    else {
      view.current++;
      current.current = null;
      setMessages([]);
      setStage(null);
      setLoadState('ready');
    }
  }, [pathId, load]);

  // Returning visitors land in their latest chat, unless they have already started something.
  useEffect(() => {
    if (list?.[0] && !touched.current && !search && window.location.pathname === '/') {
      touched.current = true;
      window.history.replaceState(null, '', `/c/${list[0].id}`);
    } else if (list) touched.current = true;
  }, [list, search]);

  const open = useCallback((id: string | null) => {
    touched.current = true;
    if (id !== current.current) window.history.pushState(null, '', id ? `/c/${id}` : '/');
  }, []);

  const patch = (key: string, p: Partial<ChatMessage>) => setMessages((all) => all.map((m) => (m.key === key ? { ...m, ...p } : m)));

  const send = useCallback(async (input: { text: string } | { file: File }, retry?: ChatMessage) => {
    touched.current = true;
    const mine = view.current;
    const live = () => view.current === mine;
    const file = 'file' in input ? input.file : undefined;
    const clientId = retry?.clientId ?? crypto.randomUUID();
    const key = retry?.key ?? clientId;
    if (retry) patch(key, { delivery: 'sending', error: undefined });
    else {
      setMessages((all) => [...all, {
        key, id: '', clientId, role: 'user', kind: file ? 'resume' : 'text', content: file ? file.name : (input as { text: string }).text, status: null,
        sources: [], feedback: null, createdAt: new Date().toISOString(), delivery: 'sending', file, fresh: true,
      }]);
    }
    setStage('sending');
    const onEvent = (e: TurnEvent) => {
      if (e.type === 'resume_lines') setResume(e.resume);
      if (!live()) return;
      if (e.type === 'accepted') {
        patch(key, { delivery: 'saved', id: e.userMessageId });
        if (current.current !== e.conversationId) {
          current.current = e.conversationId;
          window.history.replaceState(null, '', `/c/${e.conversationId}`);
        }
      } else if (e.type === 'stage') setStage(e.stage);
      else if (e.type === 'message') {
        patch(key, { delivery: 'answered' });
        const m = e.message;
        setMessages((all) => (all.some((x) => x.key === m.id) ? all : [...all, { ...m, key: m.id, clientId: null, role: 'assistant', feedback: null, fresh: true }]));
      }
    };
    try {
      if (file) {
        const form = new FormData();
        form.set('file', file);
        form.set('clientMessageId', clientId);
        form.set('consent', 'true');
        if (current.current) form.set('conversationId', current.current);
        await postTurn('/api/resume', form, onEvent);
      } else {
        await postTurn('/api/chat', { conversationId: current.current, clientMessageId: clientId, text: (input as { text: string }).text }, onEvent);
      }
    } catch (e) {
      if (live()) patch(key, { delivery: 'failed', error: (e as Error).message });
    } finally {
      if (live()) setStage(null);
      void refreshList('');
    }
  }, [refreshList]);

  const setFeedback = useCallback(async (messageId: string, label: Label | null) => {
    await api('/api/feedback', { method: 'POST', body: { messageId, label } });
    setMessages((all) => all.map((m) => (m.id === messageId ? { ...m, feedback: label } : m)));
  }, []);

  const remove = useCallback(async (id: string) => {
    await api(`/api/conversations/${id}`, { method: 'DELETE' });
    if (current.current === id) window.history.replaceState(null, '', '/');
    await refreshList('');
  }, [refreshList]);

  const reset = useCallback(() => {
    setResume(null);
    window.history.replaceState(null, '', '/');
    void refreshList('');
  }, [refreshList]);

  return {
    id: pathId, list, listError, search, setSearch, refreshList, messages, loadState, stage, resume, open, send, setFeedback, remove, reset,
    reload: () => { if (pathId) void load(pathId); },
  };
}
