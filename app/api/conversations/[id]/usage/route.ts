import { ownsConversation } from '@/lib/db/conversations';
import { uuid } from '@/lib/db/client';
import { conversationUsage } from '@/lib/db/usage';
import { errorResponse, errors } from '@/lib/errors';
import { currentUser } from '@/lib/session';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const userId = await currentUser();
    if (!userId || !uuid.test(id) || !(await ownsConversation(userId, id))) throw errors.notFound();
    return Response.json(await conversationUsage(id));
  } catch (e) {
    return errorResponse(e, 'usage');
  }
}
