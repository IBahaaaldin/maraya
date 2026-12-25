/** Gives the website a small summary of every run in results/. Full runs are loaded on demand. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { type Summary, summarise } from '../harness/stats.ts';
import type { Ending, Run } from '../harness/types.ts';
import type { Dir, Lang } from '../sites/core.ts';
import { findTask } from '../sites/tasks.ts';

export interface RunLine {
  /** Path below results/, without ".json". */
  file: string;
  task: string;
  lang: Lang;
  dir: Dir;
  rep: number;
  passed: boolean;
  ending: Ending;
  steps: number;
}

export interface ModelResult {
  model: string;
  /** Null until at least one task has been run in all four versions. */
  summary: Summary | null;
  runs: RunLine[];
}

const NAME = 'virtual:results';

export function readResults(folder: string): ModelResult[] {
  if (!existsSync(folder)) return [];
  const models = readdirSync(folder, { withFileTypes: true }).filter((f) => f.isDirectory());
  return models.flatMap(({ name }) => {
    const files = readdirSync(join(folder, name)).filter((f) => f.endsWith('.json'));
    const runs = files.map((f) => ({
      file: `${name}/${f.slice(0, -5)}`,
      run: JSON.parse(readFileSync(join(folder, name, f), 'utf8')) as Run,
    }));
    if (!runs.length) return [];
    let summary: Summary | null = null;
    try {
      summary = summarise(
        runs.map((r) => r.run),
        (id) => findTask(id)!.directional,
      );
    } catch {
      // Not enough runs yet. The page says so.
    }
    return {
      model: runs[0]!.run.model,
      summary,
      runs: runs.map(({ file, run }) => ({
        file,
        task: run.task,
        lang: run.lang,
        dir: run.dir,
        rep: run.rep,
        passed: run.passed,
        ending: run.ending,
        steps: run.steps.length,
      })),
    };
  });
}

export function results(folder = 'results'): Plugin {
  return {
    name: 'maraya-results',
    resolveId: (id) => (id === NAME ? `\0${NAME}` : null),
    load: (id) =>
      id === `\0${NAME}` ? `export default ${JSON.stringify(readResults(folder))}` : null,
  };
}
