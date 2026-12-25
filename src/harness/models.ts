/** Turns a model name from the command line into an agent, and tokens into dollars. */
import { claude } from './claude.ts';
import { compatible } from './compatible.ts';
import { random } from './random.ts';
import type { Agent, Usage } from './types.ts';

interface Price {
  input: number;
  output: number;
  cacheRead: number;
}

/** US dollars for a million tokens, from the Claude price list of December 2026. */
const PRICES: Record<string, Price> = {
  'claude-opus-5-6': { input: 4, output: 20, cacheRead: 0.2 },
  'claude-sonnet-5-6': { input: 2, output: 10, cacheRead: 0.1 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01 },
  random: { input: 0, output: 0, cacheRead: 0 },
};
/** Writing to the cache costs a quarter more than plain input. */
const CACHE_WRITE = 1.25;

export function costOf(model: string, u: Usage): number | null {
  const p = PRICES[model];
  if (!p) return null;
  const input =
    u.input * p.input + u.cacheWrite * p.input * CACHE_WRITE + u.cacheRead * p.cacheRead;
  return (input + u.output * p.output) / 1e6;
}

export function agentFor(model: string, seed: string): Agent {
  if (model === 'random') return random(seed);
  if (model.startsWith('claude-')) return claude(model);
  const url = process.env.MARAYA_BASE_URL;
  if (!url) {
    throw new Error(
      `Set MARAYA_BASE_URL, and MARAYA_API_KEY if the service needs one, to use ${model}.`,
    );
  }
  return compatible(model, { url, key: process.env.MARAYA_API_KEY });
}
