import { kitEnabled } from '@/lib/env';
import { errorResponse, errors } from '@/lib/errors';
import { KitBody, loadKit } from '@/lib/kit/job';
import { reviewResume } from '@/lib/kit/review';
import { limitKit } from '@/lib/limits';
import { checkOrigin, currentUser } from '@/lib/session';

export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    if (!kitEnabled()) throw errors.notFound();
    checkOrigin(req);
    const body = KitBody.safeParse(await req.json().catch(() => null));
    if (!body.success) throw errors.badRequest();
    const userId = await currentUser();
    const kit = await loadKit(userId, body.data);
    await limitKit('review', userId!);
    return Response.json(await reviewResume(kit, body.data.conversationId));
  } catch (e) {
    return errorResponse(e, 'kit-review');
  }
}
