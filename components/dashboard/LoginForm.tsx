'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ErrorText, Mark } from '@/components/ui';
import { api } from '@/lib/client';

export function LoginForm() {
  const [passcode, setPasscode] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await api('/api/dashboard/login', { method: 'POST', body: { passcode } });
      window.location.reload();
    } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <main className="page grid place-items-center px-4">
      <form className="w-full max-w-sm" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Mark size={40} />
        <h1 className="mt-4">Dashboard</h1>
        <p className="muted mt-1">For the Alumnx team and reviewers.</p>
        <label className="mt-6 block"><span className="small font-semibold">Passcode</span>
          <input className="field mt-1" type={show ? 'text' : 'password'} autoComplete="current-password" required value={passcode} onChange={(e) => setPasscode(e.target.value)} /></label>
        <label className="small mt-2 flex min-h-8 items-center gap-2"><input type="checkbox" className="size-4" checked={show} onChange={(e) => setShow(e.target.checked)} />Show</label>
        {error && <div className="mt-2"><ErrorText>{error}</ErrorText></div>}
        <button type="submit" className="btn btn-primary mt-4 w-full" disabled={busy || !passcode}>Open dashboard</button>
        <p className="small mt-5 flex justify-between"><Link className="link" href="/dashboard/sample">View sample dashboard</Link><Link className="link" href="/">Back to chat</Link></p>
      </form>
    </main>
  );
}
