import 'server-only';
import { after } from 'next/server';
import { turnUsage } from '../db/usage';
import { toAppError } from '../errors';
import type { AssistantMessage, StoredMessage, TurnEvent } from '../types';

export async function toEvent(m: StoredMessage): Promise<TurnEvent> {
  const message: AssistantMessage = {
    id: m.id, kind: m.kind === 'jobs' ? 'jobs' : 'text', content: m.content, status: m.status, sources: m.sources,
    jobs: m.jobs, usage: await turnUsage(m.replyTo!), createdAt: m.createdAt,
  };
  return { type: 'message', message };
}

/**
 * Streams turn events as NDJSON. The turn keeps running if the browser goes away,
 * so a refreshed page finds the finished reply. `background` runs after the response.
 */
export function streamTurn(where: string, work: (emit: (e: TurnEvent) => void) => Promise<void>, background: () => Promise<void>): Response {
  const encoder = new TextEncoder();
  let send: (e: TurnEvent) => void = () => undefined;
  let finish: () => void = () => undefined;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let open = true;
      send = (e) => {
        if (!open) return;
        try { controller.enqueue(encoder.encode(`${JSON.stringify(e)}\n`)); } catch { open = false; }
      };
      finish = () => { if (open) { open = false; try { controller.close(); } catch { /* already closed */ } } };
    },
    cancel() { send = () => undefined; },
  });
  const job = work((e) => send(e))
    .catch((e) => {
      const err = toAppError(e, where);
      send({ type: 'error', code: err.code, message: err.userMessage, retryAfter: err.retryAfter });
    })
    .finally(() => finish());
  after(async () => {
    await job;
    try { await background(); } catch (e) { toAppError(e, `${where}:after`); }
  });
  return new Response(stream, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' },
  });
}
