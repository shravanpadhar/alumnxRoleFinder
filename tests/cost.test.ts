import { expect, test } from 'vitest';
import { estimateCost, PRICES } from '@/lib/ai/cost';
import { MODELS } from '@/lib/ai/models';

test('counts cached input once and bills thinking as output', () => {
  expect(estimateCost('gemini-3.5-flash-lite', { input: 10_000, cached: 4_000, output: 200, thinking: 100 }))
    .toBeCloseTo((6_000 * 0.3 + 4_000 * 0.03 + 300 * 2.5) / 1e6, 12);
});
test('every model has a price', () => expect(Object.keys(PRICES).sort()).toEqual(Object.keys(MODELS).sort()));
test('an unknown model is an error', () => expect(() => estimateCost('x', { input: 1, cached: 0, output: 0, thinking: 0 })).toThrow());
