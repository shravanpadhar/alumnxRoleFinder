import { z } from 'zod';
import { setFeedback } from '@/lib/db/feedback';
import { errorResponse, errors } from '@/lib/errors';
import { checkOrigin, currentUser } from '@/lib/session';

const Body = z.object({ messageId: z.uuid(), label: z.enum(['happy', 'neutral', 'not_happy']).nullable() });

export async function POST(req: Request) {
  try {
    checkOrigin(req);
    const body = Body.safeParse(await req.json().catch(() => null));
    if (!body.success) throw errors.badRequest();
    const userId = await currentUser();
    if (!userId || !(await setFeedback(userId, body.data.messageId, body.data.label))) throw errors.notFound();
    return Response.json(body.data);
  } catch (e) {
    return errorResponse(e, 'feedback');
  }
}
