/** The page where visitors test their own model, with a pretend model service behind it. */
import type { Frame, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { openStudio, type Studio } from '../src/harness/browser.ts';
import { findTask, TASKS } from '../src/sites/registry.tsx';
import type { Move } from '../src/sites/task.ts';

let studio: Studio;
beforeAll(async () => {
  studio = await openStudio();
});
afterAll(() => studio?.close());

const SERVICE = 'https://generativelanguage.googleapis.com/**';
const KEY = 'a-made-up-key';
type Use = { name: string; input: object };

const reply = (use: Use) => ({
  model: 'pretend',
  usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
  choices: [
    {
      finish_reason: 'tool_calls',
      message: {
        role: 'assistant',
        tool_calls: [
          {
            id: 'call',
            type: 'function',
            function: { name: use.name, arguments: JSON.stringify(use.input) },
          },
        ],
      },
    },
  ],
});

/** Points at controls the way a perfect model would, on its grid from 0 to 1000. */
function player(moves: Move[], rtl: boolean) {
  const waiting: Use[] = [];
  const left = [...moves];
  return async (site: Frame): Promise<Use> => {
    if (waiting.length) return waiting.shift()!;
    const move = left[0];
    if (!move) return { name: 'done', input: {} };
    const id = 'tap' in move ? move.tap : 'type' in move ? move.type : move.slide;
    const [box, view] = await site.locator(`[data-c="${id}"]`).evaluate((e) => {
      const b = e.getBoundingClientRect();
      const range = [e.ariaValueMin, e.ariaValueMax, e.ariaValueNow].map(Number);
      return [{ x: b.x, y: b.y, w: b.width, h: b.height, range }, innerHeight] as const;
    });
    const middle = box.y + box.h / 2;
    if (middle < 0) return { name: 'scroll', input: { direction: 'up' } };
    if (middle > view - 4) return { name: 'scroll', input: { direction: 'down' } };
    left.shift();
    const grid = (x: number, y: number) => ({
      x: Math.round((x / 1280) * 1000),
      y: Math.round((y / 800) * 1000),
    });
    if ('slide' in move) {
      const [min, max, now] = box.range as [number, number, number];
      const at = (value: number) => {
        const part = (value - min) / (max - min);
        return grid(box.x + box.w * (rtl ? 1 - part : part), middle);
      };
      const to = at(move.to);
      return { name: 'drag', input: { ...at(now), to_x: to.x, to_y: to.y } };
    }
    if ('type' in move) {
      waiting.push(
        { name: 'key', input: { key: 'SelectAll' } },
        { name: 'type', input: { text: move.text } },
      );
    }
    return { name: 'click', input: grid(box.x + box.w / 2, middle) };
  };
}

async function open(answer: (site: Frame, body: any) => Promise<object | number>) {
  const page = await studio.visit('live.html', { width: 1280, height: 900 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(SERVICE, async (route) => {
    expect(route.request().headers().authorization).toBe(`Bearer ${KEY}`);
    const site = page.frames().find((f) => f.url().includes('site.html'))!;
    const result = await answer(site, route.request().postDataJSON());
    if (typeof result === 'number') await route.fulfill({ status: result, body: 'no' });
    else await route.fulfill({ json: result });
  });
  return { page, errors };
}
const status = (page: Page) => page.locator('.live-log [role="status"]');
const start = async (page: Page) => {
  await page.locator('input[type=password]').fill(KEY);
  await page.getByRole('button', { name: 'Start the model' }).click();
};

test.each(['ltr', 'rtl'] as const)(
  'every task can be finished here, %s',
  async (dir) => {
    let play: ReturnType<typeof player>;
    const { page, errors } = await open(async (site) => reply(await play(site)));
    if (dir === 'ltr') {
      await page.getByRole('button', { name: 'English' }).click();
      await page.getByRole('button', { name: 'Left to right' }).click();
    }
    const failed: string[] = [];
    for (const { id } of TASKS) {
      play = player(findTask(id)!.solution, dir === 'rtl');
      await page.locator('.try-bar select').selectOption(id);
      await start(page);
      await status(page).locator('.pass, .fail').waitFor();
      const said = await page.locator('.live-log').innerText();
      if (!said.includes('Passed.')) failed.push(`${id}: ${said}`);
    }
    expect(failed).toEqual([]);
    expect(errors).toEqual([]);
  },
  600_000,
);

test('the picture it sends looks like the real page', async () => {
  let sent = '';
  const { page } = await open(async (_, body) => {
    sent = body.messages[1].content[1].image_url.url;
    return reply({ name: 'done', input: {} });
  });
  await start(page);
  await status(page).locator('.fail').waitFor();
  const real = await studio.open('clinic-cancel', { lang: 'ar', dir: 'rtl' });
  const shot = `data:image/png;base64,${(await real.screenshot()).toString('base64')}`;
  const different = await page.evaluate(
    async (pictures) => {
      const [a, b] = await Promise.all(
        pictures.map(async (src) => {
          const image = new Image();
          image.src = src;
          await image.decode();
          const pen = new OffscreenCanvas(1280, 800).getContext('2d')!;
          pen.drawImage(image, 0, 0);
          return pen.getImageData(0, 0, 1280, 800).data;
        }),
      );
      let count = 0;
      for (let i = 0; i < a!.length; i += 4) if (Math.abs(a![i]! - b![i]!) > 60) count++;
      return count / (1280 * 800);
    },
    [sent, shot],
  );
  expect(different).toBeLessThan(0.01);
});

test('a bad key is explained, and the key is not kept', async () => {
  const { page } = await open(async () => 401);
  await start(page);
  await status(page).locator('.fail').waitFor();
  expect(await status(page).textContent()).toContain('Google did not accept this key');
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
  expect(await page.evaluate(() => document.cookie)).toBe('');
  // Another company never gets it.
  await page.locator('.setup select').first().selectOption('claude-haiku-5-5');
  expect(await page.locator('input[type=password]').inputValue()).toBe('');
});
