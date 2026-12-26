/** The models a visitor can test, and how to reach them from a browser. */
import { compatible } from '../harness/compatible.ts';
import type { Agent } from '../harness/types.ts';

export const MODELS = {
  'gemini-3.5-flash-lite': { name: 'Gemini 3.5 Flash-Lite', service: 'gemini' },
  'gemini-3.8-flash': { name: 'Gemini 3.8 Flash', service: 'gemini' },
  'gemini-helium': { name: 'Gemini Helium', service: 'gemini' },
  'claude-haiku-5-5': { name: 'Claude Haiku 5.5', service: 'claude' },
  'claude-sonnet-5-6': { name: 'Claude Sonnet 5.6', service: 'claude' },
  'claude-opus-5-6': { name: 'Claude Opus 5.6', service: 'claude' },
} as const;
export type ModelId = keyof typeof MODELS;

export const SERVICES = {
  gemini: {
    owner: 'Google',
    keys: 'https://aistudio.google.com/apikey',
    note: 'Google has a free plan with a small number of requests. One task takes about 5 to 15.',
  },
  claude: {
    owner: 'Anthropic',
    keys: 'https://platform.claude.com/settings/keys',
    note: 'Each request is billed to your Claude Console account.',
  },
};

export async function connect(model: ModelId, key: string): Promise<Agent> {
  if (MODELS[model].service === 'gemini') {
    const url = 'https://generativelanguage.googleapis.com/v1beta/openai';
    return compatible(model, { url, key, coordinates: 'thousand', effort: 'medium' }, 300);
  }
  const [{ default: Anthropic }, { claude }] = await Promise.all([
    import('@anthropic-ai/sdk'),
    import('../harness/claude.ts'),
  ]);
  return claude(model, new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true }));
}

/** What went wrong, in words a visitor can act on. */
export function explain(error: unknown, model: ModelId): string {
  const { owner } = SERVICES[MODELS[model].service];
  const text = error instanceof Error ? error.message : String(error);
  if (/\b(401|403)\b|API key not valid|API_KEY_INVALID|authentication/i.test(text))
    return `${owner} did not accept this key.`;
  if (/\b429\b/.test(text))
    return `This key has used up its requests for now. ${owner} limits them.`;
  if (/\b5\d\d\b|cannot be reached|Connection error/i.test(text))
    return `${owner} is too busy or cannot be reached. Try again in a moment.`;
  return `The run stopped: ${text.slice(0, 200)}`;
}
