import { conversationDetail } from '@/lib/db/analytics';
import { uuid } from '@/lib/db/client';
import { errorResponse, errors } from '@/lib/errors';
import { requireDashboard } from '@/lib/session';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireDashboard();
    const { id } = await params;
    const detail = uuid.test(id) ? await conversationDetail(id) : null;
    if (!detail) throw errors.notFound();
    return Response.json(detail);
  } catch (e) {
    return errorResponse(e, 'dashboard-conversation');
  }
}
