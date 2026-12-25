import Anthropic from '@anthropic-ai/sdk';
import { readCall, systemFor, toolsFor } from './tools.ts';
import type { Agent, Reply } from './types.ts';

const picture = (data: string): Anthropic.ImageBlockParam => ({
  type: 'image',
  source: { type: 'base64', media_type: 'image/png', data },
});

/**
 * Talks to Claude. There is no fallback model on purpose: a refusal is recorded as a refusal,
 * so that a score never belongs to a different model.
 */
export function claude(model: string, client = new Anthropic({ maxRetries: 5 })): Agent {
  const messages: Anthropic.MessageParam[] = [];
  let pending: string | null = null;

  async function ask(): Promise<Reply> {
    const response = await client.messages.create({
      model,
      max_tokens: 16_000,
      system: systemFor('pixels'),
      output_config: { effort: 'medium' },
      cache_control: { type: 'ephemeral' },
      tool_choice: { type: 'auto', disable_parallel_tool_use: true },
      tools: toolsFor('pixels').map(({ name, description, schema }) => ({
        name,
        description,
        input_schema: schema,
      })),
      messages,
    });
    messages.push({ role: 'assistant', content: response.content });
    const u = response.usage;
    const usage = {
      input: u.input_tokens,
      output: u.output_tokens,
      cacheRead: u.cache_read_input_tokens ?? 0,
      cacheWrite: u.cache_creation_input_tokens ?? 0,
    };
    const served = response.model;
    if (response.stop_reason === 'refusal') return { call: null, refused: true, usage, served };
    if (response.stop_reason === 'max_tokens') return { call: null, cutOff: true, usage, served };
    const use = response.content.find((b) => b.type === 'tool_use');
    if (response.stop_reason !== 'tool_use' || !use) return { call: null, usage, served };
    pending = use.id;
    const call = readCall(use.name, use.input);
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
      const content = [
        ...(error ? [{ type: 'text' as const, text: error }] : []),
        // The API takes only text in a result that is marked as an error.
        ...(error ? [] : [picture(screenshot)]),
      ];
      messages.push({
        role: 'user',
        content: [{ type: 'tool_result', tool_use_id: pending!, content, is_error: !!error }],
      });
      return ask();
    },
  };
}
