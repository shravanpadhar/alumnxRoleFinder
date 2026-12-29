import { z } from 'zod';
import { deleteProfile, deleteUser, getMemory, saveFacts } from '@/lib/db/conversations';
import { errorResponse, errors } from '@/lib/errors';
import { checkOrigin, clearUser, currentUser } from '@/lib/session';

/** `fact` removes one saved fact; without it, `facts` removes them all. */
const Body = z.object({ scope: z.enum(['profile', 'facts', 'all']), fact: z.string().max(200).optional() });

export async function GET() {
  try {
    const userId = await currentUser();
    return Response.json(userId ? await getMemory(userId) : { profile: null, facts: [] });
  } catch (e) {
    return errorResponse(e, 'me');
  }
}

export async function DELETE(req: Request) {
  try {
    checkOrigin(req);
    const body = Body.safeParse(await req.json().catch(() => null));
    if (!body.success) throw errors.badRequest();
    const userId = await currentUser();
    if (userId) {
      const { scope, fact } = body.data;
      if (scope === 'profile') await deleteProfile(userId);
      else if (scope === 'facts') await saveFacts(userId, fact ? (await getMemory(userId)).facts.filter((f) => f !== fact) : []);
      else {
        await deleteUser(userId);
        await clearUser();
      }
    }
    return new Response(null, { status: 204 });
  } catch (e) {
    return errorResponse(e, 'me');
  }
}
