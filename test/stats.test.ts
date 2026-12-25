import { describe, expect, test } from 'vitest';
import { seeded } from '../src/harness/random.ts';
import { holm, summarise } from '../src/harness/stats.ts';
import type { Run } from '../src/harness/types.ts';
import { CONDITIONS, type Condition } from '../src/sites/core.ts';

const run = (task: string, c: Condition, passed: boolean, steps: Run['steps'] = []): Run => ({
  model: 'm',
  version: 'v',
  served: ['m'],
  task,
  ...c,
  rep: 1,
  passed,
  problems: [],
  ending: 'done',
  steps,
  log: [],
  usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  cost: 0,
  date: '',
});
const everyCell = (tasks: string[], passed: (task: string, c: Condition) => boolean) =>
  tasks.flatMap((t) => CONDITIONS.map((c) => run(t, c, passed(t, c))));
const isDirectional = (id: string) => id.startsWith('d');
const TASKS = ['d1', 'd2', 'd3', 'n1', 'n2', 'n3'];

describe('summarise', () => {
  test('puts a pure language problem under language only', () => {
    const s = summarise(
      everyCell(TASKS, (_, c) => c.lang === 'en'),
      isDirectional,
    );
    expect(s.language).toMatchObject({ value: -1, low: -1, high: -1 });
    expect(s.layout).toEqual({ value: 0, low: 0, high: 0, p: 1 });
    expect(s.success).toBe(0.5);
  });

  test('puts a pure layout problem under layout only', () => {
    const s = summarise(
      everyCell(TASKS, (_, c) => c.dir === 'ltr'),
      isDirectional,
    );
    expect(s.layout.value).toBe(-1);
    expect(s.language.value).toBe(0);
    expect(s.directional!.value).toBe(0);
  });

  test('sees when only directional tasks suffer from the layout', () => {
    const s = summarise(
      everyCell(TASKS, (t, c) => c.dir === 'ltr' || !isDirectional(t)),
      isDirectional,
    );
    expect(s.layout.value).toBe(-0.5);
    expect(s.directional!.value).toBe(-1);
  });

  test('gives a wide interval when tasks disagree', () => {
    const s = summarise(
      everyCell(TASKS, (t, c) => c.dir === 'ltr' || t !== 'd1'),
      isDirectional,
    );
    expect(s.layout.value).toBeCloseTo(-1 / 6);
    expect(s.layout.low).toBeLessThan(-0.3);
    expect(s.layout.high).toBe(0);
  });

  test('leaves out a task that was not run in all four versions', () => {
    const half = run('n9', CONDITIONS[0]!, true);
    const s = summarise([...everyCell(TASKS, () => false), half], isDirectional);
    expect(s.tasks).toBe(6);
    expect(s.success).toBe(0);
  });

  test('counts a mirror miss only when the click hit nothing and its reflection hit something', () => {
    const click = (hit: string | null, reflected: string | null) => ({
      call: { name: 'click' as const, x: 1, y: 1 },
      hit,
      reflected,
      actions: 0,
      scroll: 0,
    });
    const steps = [click(null, 'a'), click(null, null), click('a', 'b'), click('a', null)];
    const s = summarise(
      CONDITIONS.map((c) => run('d1', c, true, steps)),
      isDirectional,
    );
    expect(s.cells.map((c) => c.misses)).toEqual([0.25, 0.25, 0.25, 0.25]);
  });

  const many = Array.from({ length: 20 }, (_, i) => `${i < 12 ? 'd' : 'n'}${i}`);

  test('calls a large effect real, and four unlucky tasks chance', () => {
    const large = summarise(
      everyCell(many, (_, c) => c.lang === 'en'),
      isDirectional,
    );
    expect(large.language.p).toBeLessThan(0.001);
    const unlucky = everyCell(
      many,
      (t, c) => !(many.indexOf(t) < 4 && c.lang === 'en' && c.dir === 'rtl'),
    );
    const s = summarise(unlucky, isDirectional);
    expect(s.layout.high).toBeLessThan(0); // The interval alone would call this real.
    expect(s.layout.p).toBeGreaterThan(0.05);
  });

  test('rarely finds something when there is nothing', () => {
    const next = seeded(7);
    let found = 0;
    for (let i = 0; i < 100; i++) {
      const s = summarise(
        everyCell(many, () => next() < 0.7),
        isDirectional,
      );
      if ([s.language, s.layout, s.directional!].some((e) => e.p! < 0.05)) found++;
    }
    expect(found).toBeLessThanOrEqual(10);
  });

  test('is not fooled by rounding', () => {
    const three = (task: string, c: Condition, passes: number) =>
      [0, 1, 2].map((rep) => ({ ...run(task, c, rep < passes), rep }));
    const runs = TASKS.flatMap((t) =>
      CONDITIONS.flatMap((c) => three(t, c, c.dir === 'ltr' ? 2 : 3)),
    );
    expect(summarise(runs, isDirectional).language).toEqual({ value: 0, low: 0, high: 0, p: 1 });
  });

  test('shows when only Arabic right-to-left fails', () => {
    const s = summarise(
      everyCell(TASKS, (_, c) => c.lang === 'en' || c.dir === 'ltr'),
      isDirectional,
    );
    expect(s.interaction.value).toBe(-1);
  });

  test('compares steps only over tasks passed in every version', () => {
    const click = { call: { name: 'done' as const }, actions: 0, scroll: 0 };
    const steps = (n: number) => Array.from({ length: n }, () => click);
    const runs = CONDITIONS.flatMap((c) => [
      run('d1', c, true, steps(4)),
      run('n1', c, c.lang === 'en', steps(12)),
    ]);
    const s = summarise(runs, isDirectional);
    expect(s.stepTasks).toBe(1);
    expect(s.cells.map((c) => c.steps)).toEqual([4, 4, 4, 4]);
  });

  test('refuses to mix versions', () => {
    const runs = everyCell(TASKS, () => true);
    runs[0]!.version = 'older';
    expect(() => summarise(runs, isDirectional)).toThrow('different versions');
  });

  test("corrects like Holm's method", () => {
    expect(holm([0.01, 0.04, 0.03])).toEqual([0.03, 0.06, 0.06]);
    expect(holm([0.5, 0.9])).toEqual([1, 1]);
  });
});
