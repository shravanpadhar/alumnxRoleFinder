export class AppError extends Error {
  constructor(
    public code: string,
    public status: number,
    /** Safe to show to the user. */
    public userMessage: string,
    public retryAfter?: number,
  ) {
    super(code);
  }
}

export const errors = {
  badRequest: (m = "That request wasn't valid.") => new AppError('BAD_REQUEST', 400, m),
  badOrigin: () => new AppError('BAD_ORIGIN', 403, "This request didn't come from the app."),
  unauthorized: () => new AppError('UNAUTHORIZED', 401, 'Enter the passcode to see the dashboard.'),
  notFound: () => new AppError('NOT_FOUND', 404, "That chat isn't available."),
  rateLimited: (retryAfter: number, m?: string) =>
    new AppError('RATE_LIMITED', 429, m ?? `You've sent a lot of messages. Try again in ${wait(retryAfter)}.`, retryAfter),
  fileType: () => new AppError('FILE_TYPE', 415, "That file type isn't supported. Send a PDF, DOCX or DOC file."),
  fileSize: () => new AppError('FILE_SIZE', 413, 'This file is over 4 MB. Export a smaller PDF and send it again.'),
  filePages: () => new AppError('FILE_PAGES', 422, 'This PDF has more than 10 pages. Send a shorter version.'),
  fileScanned: () =>
    new AppError('FILE_SCANNED', 422, "I couldn't read text in this file. It may be a scan. Send a version exported from Word or Google Docs."),
  fileLocked: () => new AppError('FILE_LOCKED', 422, 'This PDF is locked. Remove the password and send it again.'),
};

export function wait(seconds: number): string {
  if (seconds < 90) return `${seconds} seconds`;
  if (seconds < 5400) return `${Math.round(seconds / 60)} minutes`;
  return `${Math.round(seconds / 3600)} hours`;
}

/** Logs a code, never the message body: raw errors can contain URLs, prompts or resume text. */
export function toAppError(e: unknown, where: string): AppError {
  if (e instanceof AppError) return e;
  const code = e instanceof Error && /^(ENV_INVALID|JOBS_)/.test(e.message) ? e.message : e instanceof Error ? e.name : 'UNKNOWN';
  console.error(JSON.stringify({ where, code }));
  return new AppError('INTERNAL', 500, 'Something went wrong on our side. Try again.');
}

export function errorResponse(e: unknown, where: string): Response {
  const err = toAppError(e, where);
  return Response.json(
    { error: { code: err.code, message: err.userMessage, ...(err.retryAfter ? { retryAfter: err.retryAfter } : {}) } },
    { status: err.status, headers: err.retryAfter ? { 'Retry-After': String(err.retryAfter) } : undefined },
  );
}
