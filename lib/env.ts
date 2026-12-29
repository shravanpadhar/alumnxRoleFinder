import 'server-only';
import { z } from 'zod';

const blank = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
const optional = z.preprocess(blank, z.string().optional());

const Schema = z.object({
  DATABASE_URL: z.preprocess(blank, z.string()),
  SESSION_SECRET: z.preprocess(blank, z.string().min(32)),
  IP_HASH_SECRET: z.preprocess(blank, z.string().min(32)),
  // Without these the matching feature uses its no-AI or "not available" path.
  GEMINI_API_KEY: optional,
  GROQ_API_KEY: optional,
  ALUMNX_MCP_URL: optional,
  DASHBOARD_PASSCODE: z.preprocess(blank, z.string().min(12).optional()),
  APP_URL: z.preprocess(blank, z.string().default('http://localhost:3000')),
  GEMINI_TIER: z.preprocess(blank, z.enum(['free', 'paid']).default('free')),
  RESUME_PROVIDER: z.preprocess(blank, z.enum(['groq', 'gemini']).default('groq')),
  KB_MODE: z.preprocess(blank, z.enum(['full', 'retrieval']).default('full')),
  FEATURE_APPLICATION_KIT: z.preprocess(blank, z.enum(['true', 'false']).default('false')),
});

export type Env = z.infer<typeof Schema>;
let cached: Env | undefined;

/** Validates on first use. Errors list variable names only, never values. */
export function env(): Env {
  if (cached) return cached;
  const parsed = Schema.safeParse(process.env);
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))];
    throw new Error(`ENV_INVALID: ${names.join(', ')}`);
  }
  if (parsed.data.GEMINI_TIER === 'free' && parsed.data.RESUME_PROVIDER === 'gemini') {
    throw new Error('ENV_INVALID: RESUME_PROVIDER cannot be gemini while GEMINI_TIER is free');
  }
  cached = parsed.data;
  return cached;
}

export const kitEnabled = () => process.env.FEATURE_APPLICATION_KIT === 'true';
