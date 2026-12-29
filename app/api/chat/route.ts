import { after } from 'next/server';
import { z } from 'zod';
import { updateSummary } from '@/lib/agent/memory';
import { runTurn } from '@/lib/agent/run-turn';
import { maybeEvaluate } from '@/lib/agent/sentiment';
import { streamTurn, toEvent } from '@/lib/agent/stream';
import { addUserMessage, createConversation, findReply, findUserMessage, ownsConversation } from '@/lib/db/conversations';
import { errorResponse, errors } from '@/lib/errors';
import { limitMessages, sweep } from '@/lib/limits';
import { redactText } from '@/lib/redact';
import { checkOrigin, ensureUser, hashIp } from '@/lib/session';
import { isEvalRun } from '@/lib/eval-run';

export const maxDuration = 120;

const Body = z.object({
  conversationId: z.uuid().nullish(),
  clientMessageId: z.uuid(),
  text: z.string().trim().min(1).max(1000),
});

export async function POST(req: Request) {
  try {
    checkOrigin(req);
    const body = Body.safeParse(await req.json().catch(() => null));
    if (!body.success) throw errors.badRequest('Write a message of up to 1,000 characters.');
    const userId = await ensureUser();
    await limitMessages(userId, hashIp(req));
    after(sweep);

    const { clientMessageId } = body.data;
    const text = redactText(body.data.text);
    const earlier = await findUserMessage(userId, clientMessageId);
    let conversationId = earlier?.conversationId ?? body.data.conversationId ?? null;
    if (conversationId && !earlier && !(await ownsConversation(userId, conversationId))) throw errors.notFound();
    conversationId ??= await createConversation(userId, title(text), await isEvalRun(req));
    const chat = conversationId;
    const userMessageId = earlier?.id ?? (await addUserMessage(chat, clientMessageId, text, 'text'));

    return streamTurn('chat', async (emit) => {
      emit({ type: 'accepted', conversationId: chat, userMessageId });
      const reply = (await findReply(userMessageId))
        ?? (await runTurn({ userId, conversationId: chat, userMessageId, text: earlier?.content ?? text, stage: (stage) => emit({ type: 'stage', stage }) }));
      emit(await toEvent(reply));
    }, async () => {
      await updateSummary(chat);
      await maybeEvaluate(chat);
    });
  } catch (e) {
    return errorResponse(e, 'chat');
  }
}

function title(text: string): string {
  const line = text.replace(/\s+/g, ' ');
  return line.length <= 48 ? line : `${line.slice(0, 47).trimEnd()}…`;
}
