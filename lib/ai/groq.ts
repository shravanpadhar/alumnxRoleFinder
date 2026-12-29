import 'server-only';
import Groq from 'groq-sdk';
import { env } from '../env';
import type { ProviderCall, ProviderResult } from './gateway';

let client: Groq | undefined;

export async function callGroq(c: ProviderCall): Promise<ProviderResult> {
  client ??= new Groq({ apiKey: env().GROQ_API_KEY!, maxRetries: 0 });
  const res = await client.chat.completions.create(
    {
      model: c.model,
      temperature: 0.2,
      max_completion_tokens: c.maxOutput,
      messages: [{ role: 'system', content: c.system }, { role: 'user', content: c.user }],
      response_format: { type: 'json_schema', json_schema: { name: 'result', strict: true, schema: c.jsonSchema } },
      ...(c.thinking ? { reasoning_effort: 'low' as const } : {}),
    },
    { signal: c.signal },
  );
  return {
    text: res.choices[0]?.message.content ?? '',
    tokens: {
      input: res.usage?.prompt_tokens ?? 0,
      cached: res.usage?.prompt_tokens_details?.cached_tokens ?? 0,
      output: res.usage?.completion_tokens ?? 0,
      thinking: 0, // already inside completion_tokens
    },
  };
}
