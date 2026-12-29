import { kitEnabled } from '@/lib/env';
import { errorResponse, errors } from '@/lib/errors';
import { KitBody, loadKit } from '@/lib/kit/job';
import { writeOutreach } from '@/lib/kit/outreach';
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
    await limitKit('outreach', userId!);
    return Response.json(await writeOutreach(kit, body.data.conversationId));
  } catch (e) {
    return errorResponse(e, 'kit-outreach');
  }
}
