import { describe, expect, test } from 'vitest';
import { summarise } from '../src/harness/stats.ts';
import type { Run } from '../src/harness/types.ts';
import { CONDITIONS, type Condition } from '../src/sites/core.ts';

const run = (task: string, c: Condition, passed: boolean, steps: Run['steps'] = []): Run => ({
  model: 'm',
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
    expect(s.language).toEqual({ value: -1, low: -1, high: -1 });
    expect(s.layout).toEqual({ value: 0, low: 0, high: 0 });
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
});
