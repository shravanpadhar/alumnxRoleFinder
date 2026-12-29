import { z } from 'zod';
import { describeJobs, logJobs } from '@/lib/agent/run-turn';
import { maybeEvaluate } from '@/lib/agent/sentiment';
import { streamTurn, toEvent } from '@/lib/agent/stream';
import { addReply, addUserMessage, createConversation, findReply, findUserMessage, ownsConversation, saveProfile } from '@/lib/db/conversations';
import { kitEnabled } from '@/lib/env';
import { AppError, errorResponse, errors } from '@/lib/errors';
import { isEvalRun } from '@/lib/eval-run';
import { recommendForProfile } from '@/lib/jobs/recommend';
import { limitMessages, limitResumes } from '@/lib/limits';
import { redactLines, redactResume } from '@/lib/redact';
import { extractProfile } from '@/lib/resume/extract';
import { detect, MAX_BYTES, readResume } from '@/lib/resume/read';
import { checkOrigin, ensureUser, hashIp } from '@/lib/session';

export const maxDuration = 120;

const Fields = z.object({ conversationId: z.uuid().nullish(), clientMessageId: z.uuid(), consent: z.literal('true') });

export async function POST(req: Request) {
  try {
    checkOrigin(req);
    if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES + 100_000) throw errors.fileSize();
    const form = await req.formData().catch(() => null);
    const file = form?.get('file');
    const fields = Fields.safeParse({
      conversationId: form?.get('conversationId') || null,
      clientMessageId: form?.get('clientMessageId'),
      consent: form?.get('consent'),
    });
    if (!(file instanceof File) || !fields.success) throw errors.badRequest('Choose a resume and agree to the note first.');
    if (file.size > MAX_BYTES) throw errors.fileSize();
    const bytes = Buffer.from(await file.arrayBuffer());
    const kind = detect(bytes);
    if (!kind) throw errors.fileType();

    const userId = await ensureUser();
    const { clientMessageId } = fields.data;
    const earlier = await findUserMessage(userId, clientMessageId);
    if (!earlier && fields.data.conversationId && !(await ownsConversation(userId, fields.data.conversationId))) throw errors.notFound();
    await limitMessages(userId, hashIp(req));
    await limitResumes(userId);
    // Read before saving anything, so a bad file leaves no empty chat behind.
    const { text } = await readResume(bytes);
    if (text.replace(/\s/g, '').length < 300) throw errors.fileScanned();

    const chat = earlier?.conversationId ?? fields.data.conversationId
      ?? (await createConversation(userId, 'Jobs for my resume', await isEvalRun(req)));
    // The real file name often contains a person's name, so a fixed label is stored.
    const userMessageId = earlier?.id ?? (await addUserMessage(chat, clientMessageId, `Resume.${kind}`, 'resume'));
    const ids = { conversationId: chat, turnId: userMessageId };

    return streamTurn('resume', async (emit) => {
      emit({ type: 'accepted', conversationId: chat, userMessageId });
      if (kitEnabled()) emit({ type: 'resume_lines', resume: redactLines(text) });
      const done = await findReply(userMessageId);
      if (done) return emit(await toEvent(done));

      emit({ type: 'stage', stage: 'reading_resume' });
      const redacted = redactResume(text);
      const profile = await extractProfile(redacted, ids);
      if (!profile.skills.length && !profile.targetTitles.length) {
        throw new AppError('NO_PROFILE', 422, "I couldn't find skills or job titles in this file. Check that it is your resume and send it again.");
      }
      await saveProfile(userId, profile);
      emit({ type: 'stage', stage: 'searching_jobs' });
      const reply = { status: null, category: 'jobs' as const, sources: [] };
      try {
        const r = await recommendForProfile(profile, redacted, ids, () => emit({ type: 'stage', stage: 'ranking_jobs' }));
        emit(await toEvent(await addReply(chat, userMessageId, {
          ...reply, kind: r.jobs.length ? 'jobs' : 'text', content: describeJobs(r, 'resume'), jobs: r.jobs.length ? r.jobs : undefined,
        })));
      } catch (e) {
        logJobs(e);
        emit(await toEvent(await addReply(chat, userMessageId, {
          ...reply, kind: 'text', status: 'fallback',
          content: "Alumnx Jobs isn't responding. Your resume profile is saved, so you can ask again in a few minutes.",
        })));
      }
    }, () => maybeEvaluate(chat));
  } catch (e) {
    return errorResponse(e, 'resume');
  }
}
