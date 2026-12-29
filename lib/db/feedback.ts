import 'server-only';
import type { Label } from '../types';
import { q } from './client';

/** Saves feedback on a reply the user owns. Returns false when there is no such reply. */
export async function setFeedback(userId: string, messageId: string, label: Label | null): Promise<boolean> {
  const [m] = await q<{ conversationId: string }>(
    `select m.conversation_id as "conversationId" from messages m join conversations c on c.id = m.conversation_id
     where m.id = $1::uuid and m.role = 'assistant' and c.user_id = $2::uuid`,
    [messageId, userId],
  );
  if (!m) return false;
  if (label === null) await q('delete from human_feedback where message_id = $1::uuid', [messageId]);
  else {
    await q(
      `insert into human_feedback (message_id, conversation_id, label) values ($1::uuid, $2::uuid, $3)
       on conflict (message_id) do update set label = excluded.label, updated_at = now()`,
      [messageId, m.conversationId, label],
    );
  }
  return true;
}
