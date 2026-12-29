import 'server-only';
import { hasDashboard } from './session';

/** The evaluation script signs in to the dashboard first, so visitors cannot hide their chats from it. */
export const isEvalRun = async (req: Request) => req.headers.get('x-eval-run') === '1' && (await hasDashboard());
