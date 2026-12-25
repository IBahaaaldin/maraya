/** Turns runs into the numbers in docs/DESIGN.md. Used by the command line and the website. */
import { CONDITIONS, type Condition, conditionId } from '../sites/core.ts';
import { seeded } from './random.ts';
import type { Run } from './types.ts';

export interface Estimate {
  value: number;
  low: number;
  high: number;
  /** Chance of an effect this large when there is none, corrected for testing three hypotheses. */
  p?: number;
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
    refused: number;
    cutOff: number;
  }[];
  /** Steps are averaged over these tasks only: the ones passed at least once in every version. */
  stepTasks: number;
  /** Change in success rate. Negative means worse in Arabic, or worse right-to-left. */
  language: Estimate;
  layout: Estimate;
  /** The layout effect on tasks with a direction-dependent control, minus the effect on the rest. */
  directional: Estimate | null;
  /** How much larger the layout effect is in Arabic than in English. Not one of the hypotheses. */
  interaction: Estimate;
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

const interactionEffect = (r: Row) =>
  r.rate['ar-rtl']! - r.rate['ar-ltr']! - (r.rate['en-rtl']! - r.rate['en-ltr']!);

/** Removes noise such as 2e-17, which would otherwise count as above or below zero. */
const tidy = (n: number) => Math.round(n * 1e9) / 1e9 + 0;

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
  return { value: tidy(measure(rows)), low: tidy(at(0.025)), high: tidy(at(0.975)) };
}

const DRAWS = 20_000;

/** How often `draw` gives a result at least as far from zero as the real one. */
function chance(actual: number, draw: (next: () => number) => number): number {
  const next = seeded(2);
  let extreme = 0;
  for (let i = 0; i < DRAWS; i++) {
    if (Math.abs(draw(next)) >= Math.abs(actual) - 1e-9) extreme++;
  }
  return (extreme + 1) / (DRAWS + 1);
}

/** If a change has no effect, each task is as likely to go up as down. So flip signs at random. */
const signTest = (effects: number[]) =>
  chance(mean(effects), (next) => mean(effects.map((e) => (next() < 0.5 ? e : -e))));

/** If the kind of task does not matter, the labels can be dealt out again at random. */
function labelTest(effects: number[], marked: boolean[]): number {
  const count = marked.filter(Boolean).length;
  const gap = (list: number[]) => mean(list.slice(0, count)) - mean(list.slice(count));
  const sorted = [...effects.filter((_, i) => marked[i]), ...effects.filter((_, i) => !marked[i])];
  return chance(gap(sorted), (next) => {
    const list = [...sorted];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [list[i], list[j]] = [list[j]!, list[i]!];
    }
    return gap(list);
  });
}

/** Holm's correction: testing three things makes a lucky find more likely, so each must be rarer. */
export function holm(ps: number[]): number[] {
  const order = ps.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p);
  const out: number[] = [];
  let floor = 0;
  order.forEach(({ p, i }, rank) => {
    floor = Math.max(floor, Math.min(1, p * (ps.length - rank)));
    out[i] = floor;
  });
  return out;
}

export function summarise(runs: Run[], isDirectional: (task: string) => boolean): Summary {
  const inCell = (list: Run[], c: Condition) =>
    list.filter((r) => r.lang === c.lang && r.dir === c.dir);
  const rate = (list: Run[]) => mean(list.map((r) => Number(r.passed)));

  if (new Set(runs.map((r) => r.version)).size > 1) {
    throw new Error('These runs come from different versions of the benchmark.');
  }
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

  const passedIn = (task: string, c: Condition) =>
    inCell(complete, c).filter((r) => r.task === task && r.passed);
  const comparable = [...new Set(complete.map((r) => r.task))].filter((task) =>
    CONDITIONS.every((c) => passedIn(task, c).length > 0),
  );

  const both = new Set(rows.map((r) => r.directional)).size === 2;
  const over = (measure: (r: Row) => number) => (list: Row[]) => mean(list.map(measure));
  const layouts = rows.map(layoutEffect);
  const ps = holm([
    signTest(rows.map(languageEffect)),
    signTest(layouts),
    ...(both
      ? [
          labelTest(
            layouts,
            rows.map((r) => r.directional),
          ),
        ]
      : []),
  ]);
  return {
    model: runs[0]!.model,
    runs: complete.length,
    tasks: rows.length,
    success: mean(rows.map((r) => mean(Object.values(r.rate)))),
    cells: CONDITIONS.map((condition) => {
      const id = conditionId(condition);
      const list = inCell(complete, condition);
      const clicks = list.flatMap((r) => r.steps).filter((s) => s.call.name === 'click');
      const misses = clicks.filter((s) => s.hit === null && s.reflected);
      return {
        id,
        condition,
        success: mean(rows.map((r) => r.rate[id]!)),
        steps: comparable.length
          ? mean(comparable.map((t) => mean(passedIn(t, condition).map((r) => r.steps.length))))
          : null,
        misses: clicks.length ? misses.length / clicks.length : 0,
        refused: list.filter((r) => r.ending === 'refused').length,
        cutOff: list.filter((r) => r.ending === 'cut-off').length,
      };
    }),
    stepTasks: comparable.length,
    language: { ...bootstrap(rows, over(languageEffect)), p: ps[0] },
    layout: { ...bootstrap(rows, over(layoutEffect)), p: ps[1] },
    interaction: bootstrap(rows, over(interactionEffect)),
    directional: both
      ? {
          ...bootstrap(
            rows,
            (list) =>
              mean(list.filter((r) => r.directional).map(layoutEffect)) -
              mean(list.filter((r) => !r.directional).map(layoutEffect)),
          ),
          p: ps[2],
        }
      : null,
  };
}
