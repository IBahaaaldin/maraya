/** Turns runs into the numbers in docs/DESIGN.md. Used by the command line and the website. */
import { CONDITIONS, type Condition, conditionId } from '../sites/core.ts';
import { seeded } from './random.ts';
import type { Run } from './types.ts';

export interface Estimate {
  value: number;
  low: number;
  high: number;
}

export interface Summary {
  model: string;
  runs: number;
  tasks: number;
  success: number;
  cells: {
    id: string;
    condition: Condition;
    success: number;
    steps: number | null;
    misses: number;
  }[];
  /** Change in success rate. Negative means worse in Arabic, or worse right-to-left. */
  language: Estimate;
  layout: Estimate;
  /** The layout effect on tasks with a direction-dependent control, minus the effect on the rest. */
  directional: Estimate | null;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** One task with its success rate in each version. */
interface Row {
  directional: boolean;
  rate: Record<string, number>;
}

const languageEffect = (r: Row) =>
  (r.rate['ar-ltr']! + r.rate['ar-rtl']! - r.rate['en-ltr']! - r.rate['en-rtl']!) / 2;
const layoutEffect = (r: Row) =>
  (r.rate['en-rtl']! + r.rate['ar-rtl']! - r.rate['en-ltr']! - r.rate['ar-ltr']!) / 2;

/** A 95% interval from drawing whole tasks again and again. */
function bootstrap(rows: Row[], measure: (rows: Row[]) => number, draws = 5000): Estimate {
  const next = seeded(1);
  const values: number[] = [];
  while (values.length < draws) {
    const value = measure(rows.map(() => rows[Math.floor(next() * rows.length)]!));
    // A draw can miss one of the two kinds of task. It says nothing, so it is drawn again.
    if (!Number.isNaN(value)) values.push(value);
  }
  values.sort((a, b) => a - b);
  const at = (q: number) => values[Math.round(q * (draws - 1))]!;
  return { value: measure(rows), low: at(0.025), high: at(0.975) };
}

export function summarise(runs: Run[], isDirectional: (task: string) => boolean): Summary {
  const inCell = (list: Run[], c: Condition) =>
    list.filter((r) => r.lang === c.lang && r.dir === c.dir);
  const rate = (list: Run[]) => mean(list.map((r) => Number(r.passed)));

  const rows: Row[] = [];
  const complete: Run[] = [];
  for (const task of new Set(runs.map((r) => r.task))) {
    const own = runs.filter((r) => r.task === task);
    // A task counts only when all four versions were run. Otherwise it would tilt the comparison.
    if (CONDITIONS.some((c) => inCell(own, c).length === 0)) continue;
    complete.push(...own);
    rows.push({
      directional: isDirectional(task),
      rate: Object.fromEntries(CONDITIONS.map((c) => [conditionId(c), rate(inCell(own, c))])),
    });
  }
  if (!rows.length) throw new Error('No task has been run in all four versions yet.');

  const both = new Set(rows.map((r) => r.directional)).size === 2;
  const over = (measure: (r: Row) => number) => (list: Row[]) => mean(list.map(measure));
  return {
    model: runs[0]!.model,
    runs: complete.length,
    tasks: rows.length,
    success: mean(rows.map((r) => mean(Object.values(r.rate)))),
    cells: CONDITIONS.map((condition) => {
      const id = conditionId(condition);
      const list = inCell(complete, condition);
      const passed = list.filter((r) => r.passed);
      const clicks = list.flatMap((r) => r.steps).filter((s) => s.call.name === 'click');
      const misses = clicks.filter((s) => s.hit === null && s.reflected);
      return {
        id,
        condition,
        success: mean(rows.map((r) => r.rate[id]!)),
        steps: passed.length ? mean(passed.map((r) => r.steps.length)) : null,
        misses: clicks.length ? misses.length / clicks.length : 0,
      };
    }),
    language: bootstrap(rows, over(languageEffect)),
    layout: bootstrap(rows, over(layoutEffect)),
    directional: both
      ? bootstrap(
          rows,
          (list) =>
            mean(list.filter((r) => r.directional).map(layoutEffect)) -
            mean(list.filter((r) => !r.directional).map(layoutEffect)),
        )
      : null,
  };
}
