import type { TurnEvent } from './types';

export class ClientError extends Error {
  constructor(message: string, public code: string, public status = 0) { super(message); }
}
const NETWORK = "Couldn't reach the server. Check your connection and try again.";

async function failure(res: Response): Promise<ClientError> {
  const body = await res.json().catch(() => null) as { error?: { code: string; message: string } } | null;
  const fallback = res.status === 413 ? 'This file is over 4 MB. Export a smaller PDF and send it again.' : 'Something went wrong on our side. Try again.';
  return new ClientError(body?.error?.message ?? fallback, body?.error?.code ?? 'HTTP', res.status);
}

export async function api<T>(url: string, init?: { method: string; body?: unknown }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init && { method: init.method, headers: { 'Content-Type': 'application/json' }, body: init.body === undefined ? undefined : JSON.stringify(init.body) });
  } catch {
    throw new ClientError(NETWORK, 'NETWORK');
  }
  if (!res.ok) throw await failure(res);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** Posts a turn and reads its NDJSON events. Throws when the stream ends without a reply. */
export async function postTurn(url: string, body: FormData | object, onEvent: (e: TurnEvent) => void): Promise<void> {
  let finished = false;
  try {
    const form = body instanceof FormData;
    const res = await fetch(url, { method: 'POST', body: form ? body : JSON.stringify(body), headers: form ? undefined : { 'Content-Type': 'application/json' } });
    if (!res.ok || !res.body) throw await failure(res);
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';
    for (;;) {
      const { done, value } = await reader.read();
      buffer += value ?? '';
      const lines = buffer.split('\n');
      buffer = lines.pop()!;
      for (const line of lines) {
        if (!line) continue;
        const e = JSON.parse(line) as TurnEvent;
        if (e.type === 'error') throw new ClientError(e.message, e.code);
        if (e.type === 'message') finished = true;
        onEvent(e);
      }
      if (done) break;
    }
  } catch (e) {
    throw e instanceof ClientError ? e : new ClientError(NETWORK, 'NETWORK');
  }
  if (!finished) throw new ClientError('The reply was cut off.', 'CUT_OFF');
}

export const usd = (n: number) => (n === 0 ? '$0' : n < 0.0001 ? '<$0.0001' : n < 1 ? `$${n.toFixed(4)}` : `$${n.toFixed(2)}`);
export const count = (n: number) => n.toLocaleString('en-IN');
export const compact = (n: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
export function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch { /* storage is blocked */ }
}

export const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

export function dayLabel(iso: string): string {
  const d = new Date(iso);
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(new Date()) - start(d)) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const STAGE_NAMES: Record<string, string> = {
  route: 'Understand question', answer: 'Write answer', answer_retry: 'Rewrite after check', resume_extract: 'Read resume',
  job_review: 'Review jobs', sentiment: 'Judge sentiment', memory: 'Update memory', resume_layout: 'Lay out resume',
  ats_review: 'Review resume for a job', outreach: 'Draft messages',
};
export const CATEGORY_NAMES: Record<string, string> = {
  programs: 'Programs and courses', cohorts: 'Admission and cohorts', jobs: 'Jobs', career: 'Career guidance', about: 'About Alumnx', other: 'Other',
};
export const FEELINGS = { happy: 'Happy', neutral: 'Neutral', not_happy: 'Not happy' } as const;
export const isHindi = (s: string) => /[\u0900-\u097f]{3}/.test(s);
