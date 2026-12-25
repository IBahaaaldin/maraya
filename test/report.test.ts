/** Uses the website the way a visitor would. */
import type { Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { openStudio, type Studio } from '../src/harness/browser.ts';

const WIDE = { width: 1280, height: 900 };
let studio: Studio;
beforeAll(async () => {
  studio = await openStudio();
});
afterAll(() => studio?.close());

async function visit(viewport = WIDE) {
  const page = await studio.visit('index.html', viewport);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.waitForSelector('#replays .frame');
  return { page, errors };
}
const press = (page: Page, name: string, exact = true) =>
  page.getByRole('button', { name, exact }).first().click();

test('an action in one version happens in all four', async () => {
  const { page, errors } = await visit();
  await press(page, 'Bank');
  await press(page, 'Take over');
  await page.locator('.hero-demo [data-c="nav:card"]').nth(3).click();
  await page.locator('.hero-demo [data-c="allow:online"]').nth(2).click();
  const switches = page.locator('.hero-demo [data-c="allow:online"][aria-checked="false"]');
  expect(await switches.count()).toBe(4);
  expect(errors).toEqual([]);
});

test('the demo moves both pointers as reflections', async () => {
  const { page } = await visit();
  await press(page, 'Play');
  await page.waitForSelector('.hero-demo .pointer');
  const x = await page
    .locator('.hero-demo .pointer')
    .evaluateAll((all) => all.map((p) => Number.parseFloat((p as HTMLElement).style.left)));
  expect(x).toHaveLength(4);
  expect(x[0]! + x[1]!).toBeCloseTo(1280, 0);
  expect(x[2]! + x[3]!).toBeCloseTo(1280, 0);
});

test('a visitor can do a task and is graded', async () => {
  const { page, errors } = await visit();
  const area = page.locator('#try');
  await area.locator('select').selectOption('clinic-cancel');
  await press(page, 'Check my work');
  expect(await area.getByRole('status').textContent()).toContain('Not yet');
  await area.locator('[data-c="nav:visits"]').click();
  await area.getByRole('button', { name: 'Left to right' }).click();
  await area.locator('[data-c="cancel:v3"]').click();
  await press(page, 'Check my work');
  expect(await area.getByRole('status').textContent()).toContain('Passed');
  expect(errors).toEqual([]);
});

test('replays can be stepped to the end', async () => {
  const { page, errors } = await visit();
  const area = page.locator('#replays');
  expect(await area.locator('.outcome').count()).toBe(4);
  await area.getByLabel('Step').press('End');
  expect(await area.locator('output').textContent()).toBe('End');
  expect(errors).toEqual([]);
});

test.each([320, 375, 768, 1440])('nothing sticks out at %i pixels', async (width) => {
  const { page } = await visit({ width, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
});

test('the test sites look the same inside the report', async () => {
  const { page } = await visit();
  const alone = await studio.open('clinic-form', { lang: 'ar', dir: 'rtl' });
  const styles = (p: Page, root: string) =>
    p.locator(`${root} .stage :is(h1, h2, p, b, small, span, button, i)`).evaluateAll((all) =>
      all.map((el) => {
        const s = getComputedStyle(el);
        return [s.font, s.color, s.padding, s.margin, s.letterSpacing, s.wordSpacing].join('|');
      }),
    );
  const wanted = await styles(alone, '#app');
  expect(await styles(page, '#try')).toEqual(wanted);
  expect(
    await styles(page, '.quad-cell:nth-of-type(4)').then((all) => all.slice(0, wanted.length)),
  ).toEqual(wanted);
});
