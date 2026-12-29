import { z } from 'zod';
import { conversationPage, summary } from '@/lib/db/analytics';
import { uuid } from '@/lib/db/client';
import { errorResponse, errors } from '@/lib/errors';
import { requireDashboard } from '@/lib/session';

const Range = z.object({ from: z.iso.date(), to: z.iso.date() });

/** With `cursor`, returns only the next page of the conversation table. */
export async function GET(req: Request) {
  try {
    await requireDashboard();
    const params = new URL(req.url).searchParams;
    const range = Range.safeParse({ from: params.get('from'), to: params.get('to') });
    if (!range.success) throw errors.badRequest('Choose a valid date range.');
    const { from, to } = range.data;
    const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
    if (days < 0 || days > 366) throw errors.badRequest('Choose a range of up to one year.');
    const cursor = params.get('cursor');
    if (!cursor) return Response.json(await summary(from, to));
    const [at, id] = cursor.split('|');
    if (!at || !id || !uuid.test(id) || !Number.isFinite(Date.parse(at))) throw errors.badRequest();
    return Response.json(await conversationPage(from, to, { at, id }));
  } catch (e) {
    return errorResponse(e, 'dashboard-summary');
  }
}
