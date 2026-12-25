/** Lets one agent try one task, and records everything needed to grade and replay it. */
import type { Page } from 'playwright';
import { type Condition, VIEWPORT } from '../sites/core.ts';
import { findTask, grade } from '../sites/registry.tsx';
import { controlAt, readRun, type Studio } from './browser.ts';
import { STEP_LIMIT } from './tools.ts';
import type { Agent, Call, Ending, Run, Step, Usage } from './types.ts';

const WHEEL = 600;

async function perform(page: Page, call: Call) {
  switch (call.name) {
    case 'click':
      return page.mouse.click(call.x, call.y);
    case 'drag':
      await page.mouse.move(call.x, call.y);
      await page.mouse.down();
      await page.mouse.move(call.to_x, call.to_y, { steps: 8 });
      return page.mouse.up();
    case 'type':
      return page.keyboard.type(call.text);
    case 'key':
      return page.keyboard.press(call.key === 'SelectAll' ? 'ControlOrMeta+A' : call.key);
    case 'scroll':
      return page.evaluate((by) => scrollBy(0, by), call.direction === 'down' ? WHEEL : -WHEEL);
  }
}

export async function runTask(
  studio: Studio,
  agent: Agent,
  options: { model: string; version: string; task: string; condition: Condition; rep: number },
): Promise<Omit<Run, 'cost'>> {
  const { model, version, condition, rep } = options;
  const task = findTask(options.task)!;
  const page = await studio.open(task.id, condition);
  const usage: Usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  const steps: Step[] = [];
  const served = new Set<string>();
  const look = async () => (await page.screenshot({ type: 'png' })).toString('base64');
  try {
    let ending: Ending = 'step-limit';
    let reply = await agent.begin(task.instruction[condition.lang], await look());
    while (true) {
      for (const k of Object.keys(usage) as (keyof Usage)[]) usage[k] += reply.usage[k];
      if (reply.served) served.add(reply.served);
      const { call } = reply;
      if (!call && !reply.invalid) {
        ending = reply.refused ? 'refused' : reply.cutOff ? 'cut-off' : 'no-action';
        break;
      }
      const step: Step = {
        call: call ?? { name: 'invalid', reason: reply.invalid! },
        actions: 0,
        scroll: 0,
      };
      if (call?.name === 'click') {
        step.hit = await controlAt(page, call.x, call.y);
        step.reflected = await controlAt(page, VIEWPORT.width - 1 - call.x, call.y);
      }
      if (call && call.name !== 'done') await perform(page, call);
      step.actions = (await readRun(page)).log.length;
      step.scroll = await page.evaluate(() => scrollY);
      steps.push(step);
      if (call?.name === 'done') {
        ending = 'done';
        break;
      }
      if (steps.length === STEP_LIMIT) break;
      reply = await agent.next({ screenshot: await look(), error: reply.invalid });
    }
    const { shell, log } = await readRun(page);
    const problems = grade(task, shell);
    return {
      model,
      version,
      served: [...served],
      task: task.id,
      ...condition,
      rep,
      passed: problems.length === 0 && ending !== 'refused',
      problems,
      ending,
      steps,
      log,
      usage,
      date: new Date().toISOString(),
    };
  } finally {
    await page.context().close();
  }
}
