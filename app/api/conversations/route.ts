import { listConversations } from '@/lib/db/conversations';
import { errorResponse } from '@/lib/errors';
import { currentUser } from '@/lib/session';

export async function GET(req: Request) {
  try {
    const userId = await currentUser();
    const search = (new URL(req.url).searchParams.get('q') ?? '').trim().slice(0, 100);
    return Response.json(userId ? await listConversations(userId, search) : []);
  } catch (e) {
    return errorResponse(e, 'conversations');
  }
}
