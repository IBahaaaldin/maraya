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

/** Google doubles the price of this model on 1 January 2027. */
const flash = Date.now() < Date.UTC(2027, 0, 1) ? 1 : 2;

/** US dollars for a million tokens, from the Claude and Gemini price lists of December 2026. */
const PRICES: Record<string, Price> = {
  'claude-opus-5-6': { input: 4, output: 20, cacheRead: 0.2 },
  'claude-sonnet-5-6': { input: 2, output: 10, cacheRead: 0.1 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01 },
  'gemini-4-carbon': { input: 4, output: 20, cacheRead: 0.2 },
  'gemini-4-neon': { input: 3, output: 15, cacheRead: 0.15 },
  'gemini-helium': { input: 1.5, output: 7.5, cacheRead: 0.075 },
  'gemini-4-hydrogen': { input: 1.5, output: 7.5, cacheRead: 0.075 },
  'gemini-3.8-flash': { input: 0.75 * flash, output: 3.75 * flash, cacheRead: 0.075 * flash },
  'gemini-3.5-flash-lite': { input: 0.3, output: 2.5, cacheRead: 0.03 },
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
  const { GEMINI_API_KEY, MARAYA_COORDINATES } = process.env;
  if (model.startsWith('gemini-')) {
    if (!GEMINI_API_KEY) throw new Error('Put GEMINI_API_KEY=your-key in the file .env.');
    return compatible(model, {
      url: 'https://generativelanguage.googleapis.com/v1beta/openai',
      key: GEMINI_API_KEY,
      coordinates: MARAYA_COORDINATES === 'pixels' ? 'pixels' : 'thousand',
      effort: 'medium',
    });
  }
  const url = process.env.MARAYA_BASE_URL;
  if (!url) {
    throw new Error(
      `Set MARAYA_BASE_URL, and MARAYA_API_KEY if the service needs one, to use ${model}.`,
    );
  }
  return compatible(model, {
    url,
    key: process.env.MARAYA_API_KEY,
    coordinates: MARAYA_COORDINATES === 'thousand' ? 'thousand' : 'pixels',
  });
}
