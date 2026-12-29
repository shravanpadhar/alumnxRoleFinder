import { deleteConversation, getConversation } from '@/lib/db/conversations';
import { uuid } from '@/lib/db/client';
import { errorResponse, errors } from '@/lib/errors';
import { checkOrigin, currentUser } from '@/lib/session';

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Context) {
  try {
    const { id } = await params;
    const userId = await currentUser();
    const conversation = userId && uuid.test(id) ? await getConversation(userId, id) : null;
    if (!conversation) throw errors.notFound();
    return Response.json(conversation);
  } catch (e) {
    return errorResponse(e, 'conversation');
  }
}

export async function DELETE(req: Request, { params }: Context) {
  try {
    checkOrigin(req);
    const { id } = await params;
    const userId = await currentUser();
    if (!userId || !uuid.test(id) || !(await deleteConversation(userId, id))) throw errors.notFound();
    return new Response(null, { status: 204 });
  } catch (e) {
    return errorResponse(e, 'conversation');
  }
}
