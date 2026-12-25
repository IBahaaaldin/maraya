/** Checks on the benchmark itself, described in docs/DESIGN.md. */
import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { openStudio, readRun, type Studio } from '../src/harness/browser.ts';
import { play } from '../src/harness/scripted.ts';
import { CONDITIONS, conditionId, type Lang, VIEWPORT } from '../src/sites/core.ts';
import { begin, grade, replay, TASKS } from '../src/sites/registry.tsx';

let studio: Studio;
beforeAll(async () => {
  studio = await openStudio();
});
afterAll(() => studio?.close());

const boxes = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-c]')].map((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return { id: el.dataset.c!, x, y, width, height };
    }),
  );

describe.each(TASKS)('$id', (task) => {
  test('doing nothing fails', () => {
    expect(grade(task, begin(task))).not.toEqual([]);
  });

  test.each(CONDITIONS)(
    'can be solved in $lang $dir, and its replay matches',
    async (condition) => {
      const page = await studio.open(task.id, condition);
      await play(page, task.solution);
      const { shell, log } = await readRun(page);
      expect(grade(task, shell)).toEqual([]);
      expect(replay(task, log)).toEqual(shell);
      await page.context().close();
    },
  );

  test.each<Lang>(['en', 'ar'])('is an exact mirror at every step in %s', async (lang) => {
    const ltr = await studio.open(task.id, { lang, dir: 'ltr' });
    const rtl = await studio.open(task.id, { lang, dir: 'rtl' });
    for (let done = 0; ; done++) {
      const [a, b] = [await boxes(ltr), await boxes(rtl)];
      expect(b.map((c) => c.id)).toEqual(a.map((c) => c.id));
      a.forEach((left, i) => {
        const right = b[i]!;
        const where = `${left.id} after ${done} moves`;
        expect(right.x, where).toBeCloseTo(VIEWPORT.width - left.x - left.width, 0);
        expect(right.y, where).toBeCloseTo(left.y, 0);
        expect(right.width, where).toBeCloseTo(left.width, 0);
        expect(right.height, where).toBeCloseTo(left.height, 0);
      });
      if (done === task.solution.length) break;
      await play(ltr, [task.solution[done]!]);
      await play(rtl, [task.solution[done]!]);
    }
    await ltr.context().close();
    await rtl.context().close();
  });
});

test('the four versions have different names', () => {
  expect(new Set(CONDITIONS.map(conditionId)).size).toBe(4);
});
