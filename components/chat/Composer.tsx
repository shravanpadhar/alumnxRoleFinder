'use client';
import { Paperclip, SendHorizontal } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { ICON } from '@/components/ui';

const MAX = 1000;

export function Composer({ busy, online, onSend, onAttach }: { busy: boolean; online: boolean; onSend: (text: string) => void; onAttach: () => void }) {
  const [text, setText] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const ready = text.trim().length > 0 && !busy && online;

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = '44px';
    if (el.scrollHeight > 46) el.style.height = `${Math.min(el.scrollHeight + 2, 132)}px`;
  }, [text]);

  const submit = () => {
    if (!ready) return;
    onSend(text.trim());
    setText('');
    box.current?.focus();
  };
  return (
    <>
      {!online && <p className="notice" role="status">You&apos;re offline. Your message will stay here until you reconnect.</p>}
      {text.length > MAX - 100 && <p className="notice num" role="status">{MAX - text.length} characters left</p>}
      <form className="composer" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <button type="button" className="icon-btn" aria-label="Send your resume" title="Send your resume" disabled={busy || !online} onClick={onAttach}><Paperclip {...ICON} /></button>
        <textarea id="message" ref={box} rows={1} maxLength={MAX} value={text} placeholder="Type a message" aria-label="Type a message"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
          }} />
        <button type="submit" className="icon-btn send" aria-label="Send message" disabled={!ready}><SendHorizontal {...ICON} /></button>
      </form>
    </>
  );
}
