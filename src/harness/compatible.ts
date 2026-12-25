/**
 * Talks to any service with an OpenAI-style chat endpoint: OpenAI, Gemini, OpenRouter, or a model
 * on your own computer through Ollama or vLLM.
 */
import { setTimeout as wait } from 'node:timers/promises';
import { type Coordinates, readCall, systemFor, toolsFor } from './tools.ts';
import type { Agent, Reply } from './types.ts';

export interface Endpoint {
  url: string;
  key?: string;
  coordinates?: Coordinates;
  /** How much the model should think, for services that take it. */
  effort?: string;
}

const RETRIES = 8;
const LONGEST_WAIT = 60_000;
/** A busy service can leave a request open for good. */
const TIME_LIMIT = 180_000;

export function compatible(
  model: string,
  { url, key, coordinates = 'pixels', effort }: Endpoint,
  pause = 1000,
): Agent {
  const picture = (data: string) => ({
    type: 'image_url',
    image_url: { url: `data:image/png;base64,${data}` },
  });
  const messages: object[] = [{ role: 'system', content: systemFor(coordinates) }];
  let pending: string | null = null;

  /** One request. Null means that no full answer came. */
  async function send(body: object): Promise<{ status: number; text: string } | null> {
    try {
      const response = await fetch(`${url.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(key ? { authorization: `Bearer ${key}` } : {}),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIME_LIMIT),
      });
      return { status: response.status, text: await response.text() };
    } catch {
      return null;
    }
  }

  async function post(body: object): Promise<any> {
    for (let attempt = 0; ; attempt++) {
      const response = await send(body);
      if (response?.status === 200) return JSON.parse(response.text);
      const temporary = !response || response.status === 429 || response.status >= 500;
      const reason = response
        ? `${response.status} ${response.text.slice(0, 600)}`
        : 'the service cannot be reached';
      if (!temporary || attempt === RETRIES) throw new Error(`${model}: ${reason}`);
      console.error(`${model}: trying again after ${reason.replaceAll(/\s+/g, ' ').slice(0, 160)}`);
      await wait(Math.min(LONGEST_WAIT, pause * 2 ** attempt));
    }
  }

  async function ask(): Promise<Reply> {
    const answer = await post({
      model,
      messages,
      parallel_tool_calls: false,
      ...(effort ? { reasoning_effort: effort } : {}),
      tools: toolsFor(coordinates).map(({ name, description, schema }) => ({
        type: 'function',
        function: { name, description, parameters: schema },
      })),
    });
    const message = answer.choices[0].message;
    const use = message.tool_calls?.[0];
    // Sent back exactly as it came: Gemini puts a signature in it and rejects a call without one.
    // Some services ignore `parallel_tool_calls`. Only the first call is run, so only it is kept.
    messages.push(use ? { ...message, tool_calls: [use] } : message);
    const cacheRead = answer.usage?.prompt_tokens_details?.cached_tokens ?? 0;
    const prompt = answer.usage?.prompt_tokens ?? 0;
    const written = answer.usage?.completion_tokens ?? 0;
    const usage = {
      input: prompt - cacheRead,
      // Some services leave thinking out of `completion_tokens` but bill it. The total has it.
      output: Math.max(written, (answer.usage?.total_tokens ?? 0) - prompt),
      cacheRead,
      cacheWrite: 0,
    };
    const served = answer.model;
    if (message.refusal) return { call: null, refused: true, usage, served };
    if (answer.choices[0].finish_reason === 'length') {
      return { call: null, cutOff: true, usage, served };
    }
    if (!use) return { call: null, usage, served };
    pending = use.id;
    let input: unknown;
    try {
      input = JSON.parse(use.function.arguments || '{}');
    } catch {
      return { call: null, invalid: 'The arguments were not valid JSON.', usage, served };
    }
    const call = readCall(use.function.name, input, coordinates);
    return typeof call === 'string'
      ? { call: null, invalid: call, usage, served }
      : { call, usage, served };
  }

  return {
    begin(instruction, screenshot) {
      messages.push({
        role: 'user',
        content: [{ type: 'text', text: instruction }, picture(screenshot)],
      });
      return ask();
    },
    next({ screenshot, error }) {
      messages.push({ role: 'tool', tool_call_id: pending, content: error ?? 'Done.' });
      // Tool messages cannot carry pictures here, so the screenshot follows as a user message.
      if (!error) messages.push({ role: 'user', content: [picture(screenshot)] });
      return ask();
    },
  };
}
