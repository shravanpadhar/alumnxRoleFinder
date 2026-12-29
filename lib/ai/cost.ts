// lib/ai/cost.ts
export const PRICES: Record<string, { input: number; cached: number; output: number }> = {
  'gemini-helium': { input: 1.5, cached: 0.075, output: 7.5 },
  'gemini-3.5-flash-lite': { input: 0.3, cached: 0.03, output: 2.5 },
  'gemini-3.1-flash-lite': { input: 0.25, cached: 0.025, output: 1.5 },
  'openai/gpt-oss-120b': { input: 0.33, cached: 0.33, output: 0.71 },
  'openai/gpt-oss-20b': { input: 0.17, cached: 0.17, output: 0.36 },
};

export interface Tokens { input: number; cached: number; output: number; thinking: number }

/** Estimated USD at list price. `input` includes cached tokens; `output` excludes thinking tokens. */
export function estimateCost(model: string, t: Tokens): number {
  const p = PRICES[model];
  if (!p) throw new Error(`No price configured for ${model}`);
  const fresh = Math.max(0, t.input - t.cached);
  return (fresh * p.input + t.cached * p.cached + (t.output + t.thinking) * p.output) / 1_000_000;
}
