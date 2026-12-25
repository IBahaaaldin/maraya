/** Runs the real agent loop against a pretend model service, so no key or money is needed. */
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import Anthropic from '@anthropic-ai/sdk';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { openStudio, type Studio } from '../src/harness/browser.ts';
import { claude } from '../src/harness/claude.ts';
import { compatible } from '../src/harness/compatible.ts';
import { costOf } from '../src/harness/models.ts';
import { random } from '../src/harness/random.ts';
import { runTask } from '../src/harness/run.ts';
import { readCall, STEP_LIMIT } from '../src/harness/tools.ts';
import type { Agent } from '../src/harness/types.ts';

type Use = { name: string; input: object } | 'text' | 'refuse' | 'busy' | 'long' | 'drop';

let studio: Studio;
const servers: Server[] = [];
beforeAll(async () => {
  studio = await openStudio();
});
afterAll(async () => {
  for (const s of servers) s.close();
  await studio?.close();
});

/** A service that answers with the given calls in order and keeps every request. */
async function service(shape: (use: Use, n: number) => object, uses: Use[]) {
  const requests: any[] = [];
  const server = createServer((request, response) => {
    let body = '';
    request.on('data', (part) => {
      body += part;
    });
    request.on('end', () => {
      requests.push(JSON.parse(body));
      const use = uses[Math.min(requests.length, uses.length) - 1]!;
      if (use === 'drop') return request.socket.destroy();
      response.writeHead(use === 'busy' ? 503 : 200, { 'content-type': 'application/json' });
      response.end(JSON.stringify(use === 'busy' ? {} : shape(use, requests.length)));
    });
  });
  servers.push(server);
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, requests };
}

const asClaude = (use: Use, n: number) => ({
  id: `msg_${n}`,
  type: 'message',
  role: 'assistant',
  model: 'claude-test',
  content:
    typeof use === 'string'
      ? [{ type: 'text', text: 'Hello' }]
      : [{ type: 'tool_use', id: `use_${n}`, ...use }],
  stop_reason:
    use === 'long'
      ? 'max_tokens'
      : use === 'refuse'
        ? 'refusal'
        : use === 'text'
          ? 'end_turn'
          : 'tool_use',
  usage: {
    input_tokens: 10,
    output_tokens: 5,
    cache_read_input_tokens: 100,
    cache_creation_input_tokens: 20,
  },
});
const asCompatible = (use: Use, n: number) => ({
  model: 'claude-test',
  choices: [
    {
      finish_reason: use === 'long' ? 'length' : 'stop',
      message: {
        role: 'assistant',
        content: null,
        ...(use === 'refuse' ? { refusal: 'No.' } : {}),
        ...(typeof use === 'string'
          ? {}
          : {
              tool_calls: [
                {
                  id: `use_${n}`,
                  type: 'function',
                  function: { name: use.name, arguments: JSON.stringify(use.input) },
                },
              ],
            }),
      },
    },
  ],
  usage: {
    prompt_tokens: 110,
    completion_tokens: 5,
    prompt_tokens_details: { cached_tokens: 100 },
  },
});

const go = (agent: Agent, task = 'shop-review') =>
  runTask(studio, agent, {
    model: 'm',
    version: 'v',
    task,
    condition: { lang: 'ar', dir: 'rtl' },
    rep: 1,
  });

const KINDS = [
  {
    kind: 'claude',
    shape: asClaude,
    agent: (url: string) => claude('claude-test', new Anthropic({ apiKey: 'test', baseURL: url })),
  },
  {
    kind: 'compatible',
    shape: asCompatible,
    agent: (url: string) => compatible('test', { url }, 1),
  },
];

describe.each(KINDS)('$kind', ({ shape, agent }) => {
  test('acts, sees the result, reports a bad call and finishes', async () => {
    const { url, requests } = await service(shape, [
      { name: 'click', input: { x: 86, y: 34 } }, // The cart, on the left of a mirrored page.
      { name: 'click', input: { x: 5000, y: 34 } },
      { name: 'done', input: {} },
    ]);
    const run = await go(agent(url));
    expect(run.steps.map((s) => s.call.name)).toEqual(['click', 'invalid', 'done']);
    expect(run.steps[0]).toMatchObject({ hit: 'nav:cart', reflected: null, actions: 1 });
    expect(run.log).toEqual([{ type: 'go', page: 'cart' }]);
    expect(run).toMatchObject({ ending: 'done', passed: false, served: ['claude-test'] });
    expect(run.usage).toMatchObject({ input: 30, output: 15, cacheRead: 300 });
    expect(requests).toHaveLength(3);
    const first = JSON.stringify(requests[0]);
    expect(first).toContain('قيّم سلة سعف النخيل');
    expect(JSON.stringify(requests[2])).toContain('x must be between 0 and 1279.');
  });

  test('ends when the model only talks, and when it refuses', async () => {
    const talks = await service(shape, ['text']);
    expect((await go(agent(talks.url))).ending).toBe('no-action');
    const refuses = await service(shape, ['refuse']);
    expect((await go(agent(refuses.url))).ending).toBe('refused');
  });

  test('tells a cut-off answer apart from giving up', async () => {
    const { url } = await service(shape, ['long']);
    expect((await go(agent(url))).ending).toBe('cut-off');
  });

  test('tries again when the connection drops', async () => {
    const { url } = await service(shape, ['drop', { name: 'done', input: {} }]);
    expect((await go(agent(url))).ending).toBe('done');
  });

  test('tries again when the service is busy', async () => {
    const { url, requests } = await service(shape, ['busy', { name: 'done', input: {} }]);
    expect((await go(agent(url))).ending).toBe('done');
    expect(requests).toHaveLength(2);
  });
});

test('random play stops at the step limit and can be repeated', async () => {
  const [a, b] = [await go(random('x')), await go(random('x'))];
  expect(a.ending).toBe('step-limit');
  expect(a.steps).toHaveLength(STEP_LIMIT);
  expect(b.steps).toEqual(a.steps);
});

test('a grid from 0 to 1000 is turned into pixels', () => {
  const at = (x: number, y: number) => readCall('click', { x, y }, 'thousand');
  expect(at(500, 500)).toEqual({ name: 'click', x: 640, y: 400 });
  expect(at(1000, 1000)).toEqual({ name: 'click', x: 1279, y: 799 });
  expect(at(1200, 5)).toMatch('between 0 and 1000');
});

test('unusable calls get a reason', () => {
  expect(readCall('fly', {})).toMatch('no tool');
  expect(readCall('click', { x: 1 })).toMatch('y must be a number');
  expect(readCall('key', { key: 'F5' })).toMatch('must be one of');
  expect(readCall('scroll', { direction: 'down' })).toEqual({ name: 'scroll', direction: 'down' });
});

test('cost counts cached tokens at their own price', () => {
  const usage = { input: 1e6, output: 1e6, cacheRead: 1e6, cacheWrite: 1e6 };
  expect(costOf('claude-opus-5-6', usage)).toBeCloseTo(4 + 20 + 0.2 + 5);
  expect(costOf('unknown', usage)).toBeNull();
});

test('a run that does the task and then refuses is a failure', async () => {
  const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  const page = await studio.open('clinic-cancel', { lang: 'ar', dir: 'rtl' });
  const middle = async (id: string) => {
    const b = (await page.locator(`[data-c="${id}"]`).boundingBox())!;
    return { name: 'click' as const, x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const first = await middle('nav:visits');
  await page.locator('[data-c="nav:visits"]').click();
  const calls = [first, await middle('cancel:v3')];
  const reply = async () => {
    const call = calls.shift() ?? null;
    return { call, refused: !call, usage };
  };
  const run = await go({ begin: reply, next: reply }, 'clinic-cancel');
  expect(run).toMatchObject({ problems: [], ending: 'refused', passed: false });
});
