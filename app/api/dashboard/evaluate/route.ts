import { evaluatePending } from '@/lib/agent/sentiment';
import { errorResponse } from '@/lib/errors';
import { checkOrigin, requireDashboard } from '@/lib/session';

export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    checkOrigin(req);
    await requireDashboard();
    return Response.json(await evaluatePending(5));
  } catch (e) {
    return errorResponse(e, 'dashboard-evaluate');
  }
}
