import 'server-only';
import { z } from 'zod';
import { recordUsage } from '../db/usage';
import { env } from '../env';
import { coolModel, countModelCall, usableModels } from '../limits';
import { estimateCost, type Tokens } from './cost';
import { callGemini } from './gemini';
import { callGroq } from './groq';
import { LIMITS, MODELS, modelsFor, type AiStage } from './models';

export interface ProviderCall {
  model: string;
  system: string;
  user: string;
  jsonSchema: Record<string, unknown>;
  maxOutput: number;
  thinking: boolean;
  signal: AbortSignal;
}
export interface ProviderResult { text: string; tokens: Tokens }

export interface AiRequest<S extends z.ZodType> {
  stage: AiStage;
  /** Label in usage_events when it differs from the stage, such as answer_retry. */
  usageStage?: string;
  system: string;
  user: string;
  schema: S;
  conversationId: string | null;
  turnId: string | null;
  /** Replaces the default model order. */
  models?: string[];
}

const NO_TOKENS: Tokens = { input: 0, cached: 0, output: 0, thinking: 0 };
/** Models that rejected the thinking option in this process. */
const noThinking = new Set<string>();

export function toJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  return rest;
}

function errorCode(e: unknown, timedOut: boolean): string {
  if (timedOut) return 'timeout';
  const status = (e as { status?: unknown }).status;
  return typeof status === 'number' ? String(status) : 'network';
}

/** The only way to call a model. Returns null when every model failed, so the caller can use its no-AI path. */
export async function callAI<S extends z.ZodType>(req: AiRequest<S>): Promise<z.infer<S> | null> {
  const e = env();
  const candidates = (req.models ?? modelsFor(req.stage, e.RESUME_PROVIDER))
    .map((id) => MODELS[id]!)
    .filter((m) => (m.provider === 'gemini' ? e.GEMINI_API_KEY : e.GROQ_API_KEY));
  if (!candidates.length) return null;
  const usable = await usableModels(candidates);
  const jsonSchema = toJsonSchema(req.schema);
  const { timeoutMs, maxOutput } = LIMITS[req.stage];

  for (const m of candidates) {
    if (!usable.has(m.id)) continue;
    for (let attempt = 0; attempt < 2; attempt++) {
      const thinking = !noThinking.has(m.id);
      const signal = AbortSignal.timeout(m.trial ? Math.min(m.trial.timeoutMs, timeoutMs) : timeoutMs);
      const started = performance.now();
      let tokens = NO_TOKENS;
      let error: string | null = null;
      let data: z.infer<S> | undefined;
      await countModelCall(m.id, m.provider);
      try {
        const call = { model: m.id, system: req.system, user: req.user, jsonSchema, maxOutput, thinking, signal };
        const res = await (m.provider === 'gemini' ? callGemini(call) : callGroq(call));
        tokens = res.tokens;
        const parsed = req.schema.safeParse(parseJson(res.text));
        if (parsed.success) data = parsed.data;
        else error = 'invalid_json';
      } catch (err) {
        error = errorCode(err, signal.aborted);
      }
      await recordUsage({
        conversationId: req.conversationId, turnId: req.turnId, stage: req.usageStage ?? req.stage,
        provider: m.provider, model: m.id, ...tokens, cost: estimateCost(m.id, tokens),
        latencyMs: performance.now() - started, ok: error === null, errorCode: error,
      });
      if (error === null) return data!;
      console.warn(JSON.stringify({ where: 'ai', stage: req.usageStage ?? req.stage, model: m.id, code: error }));
      if (error === '429' || (m.trial && (error === '503' || error === 'timeout'))) await coolModel(m.id);
      // A 400 can mean the model does not accept the thinking option: try once without it.
      if (error === '400' && thinking) { noThinking.add(m.id); continue; }
      break;
    }
  }
  return null;
}

function parseJson(text: string): unknown {
  try { return JSON.parse(text); } catch { return undefined; }
}
