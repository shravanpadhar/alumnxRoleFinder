import 'server-only';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { env } from '../env';
import type { ProviderCall, ProviderResult } from './gateway';

let client: GoogleGenAI | undefined;

export async function callGemini(c: ProviderCall): Promise<ProviderResult> {
  client ??= new GoogleGenAI({ apiKey: env().GEMINI_API_KEY! });
  const res = await client.models.generateContent({
    model: c.model,
    contents: c.user,
    config: {
      systemInstruction: c.system,
      temperature: 0.2,
      maxOutputTokens: c.maxOutput,
      responseMimeType: 'application/json',
      responseJsonSchema: c.jsonSchema,
      abortSignal: c.signal,
      httpOptions: { retryOptions: { attempts: 1 } },
      ...(c.thinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } } : {}),
    },
  });
  const u = res.usageMetadata;
  return {
    text: res.text ?? '',
    tokens: {
      input: u?.promptTokenCount ?? 0,
      cached: u?.cachedContentTokenCount ?? 0,
      output: u?.candidatesTokenCount ?? 0,
      thinking: u?.thoughtsTokenCount ?? 0,
    },
  };
}
