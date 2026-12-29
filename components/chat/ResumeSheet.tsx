'use client';
import { useRef, useState } from 'react';
import { ErrorText, Modal } from '@/components/ui';

export function ResumeSheet({ onFile, onClose }: { onFile: (f: File) => void; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const check = (f: File | undefined) => {
    if (!f) return;
    if (!/\.(?:pdf|docx?)$/i.test(f.name)) setError("That file type isn't supported. Send a PDF, DOCX or DOC file.");
    else if (f.size > 4 * 1024 * 1024) setError('This file is over 4 MB. Export a smaller PDF and send it again.');
    else onFile(f);
    if (input.current) input.current.value = '';
  };
  return (
    <Modal title="Send your resume" onClose={onClose}>
      <p className="mt-3">Your file is read once and not stored. We try to remove your name and contact details before AI analysis, and keep a skills profile so you can return to it. Use only your own resume.</p>
      <p className="small muted mt-2">PDF, DOCX or DOC, up to 4 MB.</p>
      {error && <div className="mt-3"><ErrorText>{error}</ErrorText></div>}
      <input ref={input} type="file" className="sr-only" tabIndex={-1} aria-label="Resume file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(e) => check(e.target.files?.[0])} />
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={() => input.current?.click()}>Choose resume</button>
        <button type="button" className="btn" onClick={onClose}>Not now</button>
      </div>
    </Modal>
  );
}
