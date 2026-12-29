export type AiStage =
  | 'route' | 'answer' | 'resume_extract' | 'job_review' | 'sentiment' | 'memory'
  | 'resume_layout' | 'ats_review' | 'outreach';
export type Provider = 'gemini' | 'groq';

export const HELIUM = 'gemini-helium';
const GEMINI_35 = 'gemini-3.5-flash-lite';
const GEMINI_31 = 'gemini-3.1-flash-lite';
export const GPT_120 = 'openai/gpt-oss-120b';
export const GPT_20 = 'openai/gpt-oss-20b';

/**
 * `trial` marks a stronger model that is often overloaded on the free tier: it gets a short time limit,
 * and one 503 or timeout rests it for a minute, so visitors do not wait for it on every message.
 */
export interface Model { id: string; provider: Provider; dailyCap: number; trial?: { timeoutMs: number } }

export const MODELS: Record<string, Model> = {
  // Google does not publish its free daily limit. A 429 rests it for a minute, like any other model.
  [HELIUM]: { id: HELIUM, provider: 'gemini', dailyCap: 450, trial: { timeoutMs: 6_500 } },
  [GEMINI_35]: { id: GEMINI_35, provider: 'gemini', dailyCap: 450 },
  [GEMINI_31]: { id: GEMINI_31, provider: 'gemini', dailyCap: 450 },
  [GPT_120]: { id: GPT_120, provider: 'groq', dailyCap: 90 },
  [GPT_20]: { id: GPT_20, provider: 'groq', dailyCap: 90 },
};

/** Stages that see resume text. They use Groq unless paid Gemini is explicitly chosen. */
export const RESUME_STAGES: ReadonlySet<AiStage> = new Set(['resume_extract', 'job_review', 'resume_layout', 'ats_review', 'outreach']);

const ORDER: Record<AiStage, string[]> = {
  route: [GEMINI_31, GPT_20, GEMINI_35],
  answer: [HELIUM, GEMINI_35, GEMINI_31],
  sentiment: [GEMINI_31, GEMINI_35],
  memory: [GEMINI_31],
  resume_extract: [GPT_120, GPT_20],
  job_review: [GPT_20, GPT_120],
  resume_layout: [GPT_20, GPT_120],
  ats_review: [GPT_120, GPT_20],
  outreach: [GPT_20, GPT_120],
};

export function modelsFor(stage: AiStage, resumeProvider: Provider): string[] {
  if (RESUME_STAGES.has(stage) && resumeProvider === 'gemini') return [GEMINI_35, GEMINI_31, ...ORDER[stage]];
  return ORDER[stage];
}

export const LIMITS: Record<AiStage, { timeoutMs: number; maxOutput: number }> = {
  // Short, because every message waits for it and a fast backup follows.
  route: { timeoutMs: 3_500, maxOutput: 600 },
  answer: { timeoutMs: 18_000, maxOutput: 1_200 },
  sentiment: { timeoutMs: 20_000, maxOutput: 300 },
  memory: { timeoutMs: 20_000, maxOutput: 500 },
  resume_extract: { timeoutMs: 20_000, maxOutput: 1_500 },
  job_review: { timeoutMs: 20_000, maxOutput: 1_200 },
  resume_layout: { timeoutMs: 20_000, maxOutput: 1_500 },
  ats_review: { timeoutMs: 20_000, maxOutput: 2_000 },
  outreach: { timeoutMs: 20_000, maxOutput: 1_200 },
};
