/** Opens a task in a real browser and acts on it with a real mouse and keyboard. */
import { type Browser, chromium, type Page } from 'playwright';
import { createServer } from 'vite';
import {
  type Action,
  type Condition,
  type Shell,
  type ShellAction,
  VIEWPORT,
} from '../sites/core.ts';

export interface Studio {
  open(task: string, condition: Condition): Promise<Page>;
  /** Opens any other page of the project. */
  visit(path: string, viewport: { width: number; height: number }): Promise<Page>;
  close(): Promise<void>;
}

/** Starts the sites and one browser. Set MARAYA_BROWSER=chrome to use an installed Chrome. */
export async function openStudio(): Promise<Studio> {
  const server = await createServer({
    logLevel: 'error',
    server: { port: 0, host: '127.0.0.1', hmr: false },
  });
  await server.listen();
  const base = server.resolvedUrls!.local[0]!;
  const browser: Browser = await chromium.launch({ channel: process.env.MARAYA_BROWSER });
  return {
    async open(task, { lang, dir }) {
      const context = await browser.newContext({ viewport: VIEWPORT, reducedMotion: 'reduce' });
      const page = await context.newPage();
      await page.goto(`${base}site.html?task=${task}&lang=${lang}&dir=${dir}`);
      await page.waitForSelector('html[data-ready=yes]');
      return page;
    },
    async visit(path, viewport) {
      const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
      const page = await context.newPage();
      await page.goto(base + path);
      return page;
    },
    async close() {
      await browser.close();
      await server.close();
    },
  };
}

export const readRun = (page: Page): Promise<{ shell: Shell<any>; log: ShellAction<Action>[] }> =>
  page.evaluate(() => ({ shell: window.maraya.shell, log: window.maraya.log }));

/** The control a click at a point would use, or null when it would do nothing. */
export const controlAt = (page: Page, x: number, y: number): Promise<string | null> =>
  page.evaluate(
    ([x, y]) => {
      const under = document.elementFromPoint(x!, y!);
      const hit =
        under?.closest<HTMLElement>('[data-c]') ??
        under?.closest('label')?.querySelector<HTMLElement>('[data-c]');
      return hit && !hit.matches(':disabled') ? hit.dataset.c! : null;
    },
    [x, y],
  );
