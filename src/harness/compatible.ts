/**
 * Talks to any service with an OpenAI-style chat endpoint: OpenAI, Gemini, OpenRouter, or a model
 * on your own computer through Ollama or vLLM.
 */
import { setTimeout as wait } from 'node:timers/promises';
import { readCall, SYSTEM, TOOLS } from './tools.ts';
import type { Agent, Reply } from './types.ts';

export interface Endpoint {
  url: string;
  key?: string;
}

const RETRIES = 4;

export function compatible(model: string, { url, key }: Endpoint, pause = 1000): Agent {
  const picture = (data: string) => ({
    type: 'image_url',
    image_url: { url: `data:image/png;base64,${data}` },
  });
  const messages: object[] = [{ role: 'system', content: SYSTEM }];
  let pending: string | null = null;

  /** One request. Null means a fault that may pass. */
  async function send(body: object): Promise<Response | null> {
    try {
      return await fetch(`${url.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(key ? { authorization: `Bearer ${key}` } : {}),
        },
        body: JSON.stringify(body),
      });
    } catch {
      return null;
    }
  }

  async function post(body: object): Promise<any> {
    for (let attempt = 0; ; attempt++) {
      const response = await send(body);
      if (response?.ok) return response.json();
      const temporary = !response || response.status === 429 || response.status >= 500;
      if (!temporary || attempt === RETRIES) {
        const reason = response
          ? `${response.status} ${(await response.text()).slice(0, 300)}`
          : 'the service cannot be reached';
        throw new Error(`${model}: ${reason}`);
      }
      await wait(pause * 2 ** attempt);
    }
  }

  async function ask(): Promise<Reply> {
    const answer = await post({
      model,
      messages,
      parallel_tool_calls: false,
      tools: TOOLS.map(({ name, description, schema }) => ({
        type: 'function',
        function: { name, description, parameters: schema },
      })),
    });
    const message = answer.choices[0].message;
    const use = message.tool_calls?.[0];
    // Some services ignore `parallel_tool_calls`. Only the first call is run, so only it is kept.
    messages.push(use ? { ...message, tool_calls: [use] } : message);
    const cacheRead = answer.usage?.prompt_tokens_details?.cached_tokens ?? 0;
    const usage = {
      input: (answer.usage?.prompt_tokens ?? 0) - cacheRead,
      output: answer.usage?.completion_tokens ?? 0,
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
    const call = readCall(use.function.name, input);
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
