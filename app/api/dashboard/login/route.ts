import { z } from 'zod';
import { env } from '@/lib/env';
import { AppError, errorResponse, errors } from '@/lib/errors';
import { limitPasscode } from '@/lib/limits';
import { checkOrigin, hashIp, openDashboard, passcodeMatches } from '@/lib/session';

export async function POST(req: Request) {
  try {
    checkOrigin(req);
    const body = z.object({ passcode: z.string().min(1).max(200) }).safeParse(await req.json().catch(() => null));
    if (!body.success) throw errors.badRequest('Enter the passcode.');
    if (!env().DASHBOARD_PASSCODE) throw new AppError('NOT_CONFIGURED', 503, 'The dashboard passcode is not set up yet.');
    if (!passcodeMatches(body.data.passcode)) {
      await limitPasscode(hashIp(req));
      throw new AppError('WRONG_PASSCODE', 401, "That passcode isn't right.");
    }
    await openDashboard();
    return new Response(null, { status: 204 });
  } catch (e) {
    return errorResponse(e, 'dashboard-login');
  }
}
