/** npm run bench -- --model claude-haiku-5-5 --reps 3 --budget 5 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { CONDITIONS, type Condition, conditionId } from '../sites/core.ts';
import { findTask, TASKS } from '../sites/registry.tsx';
import { checkAim } from './aim.ts';
import { openStudio } from './browser.ts';
import { agentFor, costOf } from './models.ts';
import { runTask } from './run.ts';
import { type Estimate, summarise } from './stats.ts';
import type { Run } from './types.ts';
import { benchmarkVersion } from './version.ts';

const HELP = `Usage: npm run bench -- --model <name> [options]

  --model    A Claude or Gemini model, "random", or a name your MARAYA_BASE_URL service knows
  --tasks    Only tasks whose name starts with this, for example "shop"
  --aim      Only check that the model can click where it means to. Do this first
  --reps     Tries per task and version (default 1)
  --budget   Stop starting new runs when this model has cost this many US dollars in total,
             earlier runs included (default 5)
  --workers  Runs at the same time (default 4)
  --out      Folder for the results (default "results")

Finished runs are skipped, so the same command continues where it stopped.`;

const { values: args } = parseArgs({
  options: {
    model: { type: 'string' },
    tasks: { type: 'string', default: '' },
    reps: { type: 'string', default: '1' },
    budget: { type: 'string', default: '5' },
    workers: { type: 'string', default: '4' },
    out: { type: 'string', default: 'results' },
    aim: { type: 'boolean', default: false },
    help: { type: 'boolean', default: false },
  },
});

const whole = (name: 'reps' | 'workers') => {
  const n = Number(args[name]);
  if (!Number.isInteger(n) || n < 1) throw new Error(`--${name} must be a whole number above 0.`);
  return n;
};

async function main() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const { model } = args;
  if (args.help || !model) {
    console.log(HELP);
    process.exitCode = args.help ? 0 : 1;
    return;
  }
  const budget = Number(args.budget);
  if (!(budget > 0)) throw new Error('--budget must be a number above 0.');
  const tasks = TASKS.filter((t) => t.id.startsWith(args.tasks));
  if (!tasks.length) throw new Error(`No task starts with "${args.tasks}".`);
  agentFor(model, ''); // Fails here, before the browser starts, when something is not set up.

  if (args.aim) return checkAim(model);

  const folder = join(args.out, model.replaceAll(/[^\w.-]/g, '_'));
  mkdirSync(folder, { recursive: true });
  const version = benchmarkVersion();
  const earlier = readRuns(folder);
  if (earlier.some((r) => r.version !== version)) {
    throw new Error(
      `${folder} has runs from another version of the benchmark. Move or delete them first.`,
    );
  }
  const jobs: { task: string; condition: Condition; rep: number; file: string }[] = [];
  for (let rep = 1; rep <= whole('reps'); rep++) {
    for (const { id } of tasks) {
      for (const condition of CONDITIONS) {
        const file = join(folder, `${id}.${conditionId(condition)}.${rep}.json`);
        if (!existsSync(file)) jobs.push({ task: id, condition, rep, file });
      }
    }
  }
  console.log(`${model}: ${jobs.length} runs to do.`);

  let spent = earlier.reduce((sum, r) => sum + (r.cost ?? 0), 0);
  let failure: unknown = null;
  const studio = await openStudio();
  const work = async () => {
    while (jobs.length && spent < budget && !failure) {
      const { file, ...job } = jobs.shift()!;
      const name = `${job.task} ${conditionId(job.condition)} #${job.rep}`;
      try {
        const run = await runTask(studio, agentFor(model, name), { model, version, ...job });
        const cost = costOf(model, run.usage);
        spent += cost ?? 0;
        writeFileSync(file, `${JSON.stringify({ ...run, cost })}\n`);
        console.log(`${run.passed ? 'pass' : 'FAIL'}  ${name}  ${run.steps.length} steps`);
      } catch (error) {
        // Nothing is saved, so a fault in the network never counts as a mistake by the model.
        failure = error;
      }
    }
  };
  try {
    await Promise.all(Array.from({ length: whole('workers') }, work));
  } finally {
    await studio.close();
  }
  if (jobs.length && !failure) console.log(`Stopped at the budget with ${jobs.length} runs left.`);
  console.log(`This model has cost about $${spent.toFixed(2)} in total.`);
  report(folder);
  if (failure) throw failure;
}

const readRuns = (folder: string) =>
  readdirSync(folder)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(join(folder, f), 'utf8')) as Run);

function report(folder: string) {
  const runs = readRuns(folder);
  if (!runs.length) return;
  let s: ReturnType<typeof summarise>;
  try {
    s = summarise(runs, (id) => findTask(id)!.directional);
  } catch (error) {
    console.log((error as Error).message);
    return;
  }
  const percent = (n: number) => `${(n * 100).toFixed(1)}%`;
  const effect = (e: Estimate) => {
    const sign = (n: number) => `${n > 0 ? '+' : ''}${(n * 100).toFixed(1)}`;
    return `${sign(e.value)} points (95% interval ${sign(e.low)} to ${sign(e.high)}${e.p === undefined ? '' : `, p = ${e.p.toFixed(3)}`})`;
  };
  console.log(`\n${s.tasks} tasks, ${s.runs} runs`);
  console.table(
    Object.fromEntries(
      s.cells.map((c) => [
        c.id,
        {
          success: percent(c.success),
          steps: c.steps?.toFixed(1) ?? '-',
          'mirror misses': percent(c.misses),
        },
      ]),
    ),
  );
  console.log(`Arabic instead of English:         ${effect(s.language)}`);
  console.log(`Right-to-left instead of left-to-right: ${effect(s.layout)}`);
  console.log(`Extra layout effect in Arabic (not a hypothesis): ${effect(s.interaction)}`);
  if (s.directional)
    console.log(`Extra layout effect on directional tasks: ${effect(s.directional)}`);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
