/** Plays recorded runs of one task side by side. Rebuilt from the actions, not from video. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Run } from '../harness/types.ts';
import { conditionId } from '../sites/core.ts';
import { findTask, replay } from '../sites/registry.tsx';
import { Frame, nameOf, type Pointer, Quad } from './frame.tsx';
import type { ModelResult } from './results.plugin.ts';
import { TaskPicker } from './try.tsx';

const FILES = import.meta.glob<Run>('../../results/*/*.json', { import: 'default' });
const ENDINGS = {
  done: 'said it was done',
  'step-limit': 'ran out of steps',
  'no-action': 'stopped acting',
  refused: 'refused',
  'cut-off': 'was cut off',
};
const PACE = 900;

const label = (model: string) => (model === 'random' ? 'Random clicking' : model);

/** What the frame shows while step number `at` is happening. */
function moment(run: Run, at: number) {
  const now = run.steps[at - 1];
  const before = run.steps[at - 2];
  let pointer: Pointer | null = null;
  if (now?.call.name === 'click' || now?.call.name === 'drag') {
    pointer = {
      x: now.call.x,
      y: now.call.y,
      press: at,
      miss: now.call.name === 'click' && !now.hit && !!now.reflected,
    };
  }
  return {
    // The page as the player saw it. After the last step, the page as it was left.
    log: run.log.slice(0, now ? (before?.actions ?? 0) : run.log.length),
    scroll: (now ? before?.scroll : run.steps.at(-1)?.scroll) ?? 0,
    pointer,
  };
}

export function Replays({ models }: { models: ModelResult[] }) {
  const sorted = [...models].sort(
    (a, b) => Number(a.model === 'random') - Number(b.model === 'random'),
  );
  const [model, setModel] = useState(sorted[0]!);
  const [id, setId] = useState('clinic-book');
  const [runs, setRuns] = useState<Record<string, Run>>({});
  const [rep, setRep] = useState(1);
  const [at, setAt] = useState(1);
  const [playing, setPlaying] = useState(false);
  const task = findTask(id)!;
  const reps = Math.max(...model.runs.map((r) => r.rep));

  useEffect(() => {
    let current = true;
    const lines = model.runs.filter((r) => r.task === id && r.rep === rep);
    Promise.all(lines.map((r) => FILES[`../../results/${r.file}.json`]!())).then((loaded) => {
      if (!current) return;
      setRuns(Object.fromEntries(loaded.map((r) => [conditionId(r), r])));
      setAt(1);
    });
    return () => {
      current = false;
    };
  }, [model, id, rep]);

  const longest = Math.max(1, ...Object.values(runs).map((r) => r.steps.length)) + 1;
  useEffect(() => {
    if (!playing) return;
    if (at >= longest) return setPlaying(false);
    const timer = setTimeout(() => setAt(at + 1), PACE);
    return () => clearTimeout(timer);
  }, [playing, at, longest]);

  const moments = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(runs)
          .filter(([, run]) => run.task === id)
          .map(([key, run]) => {
            const m = moment(run, at);
            return [key, { ...m, shell: replay(task, m.log) }];
          }),
      ),
    [runs, at, id],
  );

  return (
    <>
      <div class="replay-bar">
        <label class="pick">
          <span>Player</span>
          <select
            value={model.model}
            onChange={(e) => {
              setModel(models.find((m) => m.model === e.currentTarget.value)!);
              setRep(1);
            }}
          >
            {sorted.map((m) => (
              <option key={m.model} value={m.model}>
                {label(m.model)}
              </option>
            ))}
          </select>
        </label>
        {reps > 1 && (
          <label class="pick">
            <span>Try</span>
            <select value={rep} onChange={(e) => setRep(Number(e.currentTarget.value))}>
              {Array.from({ length: reps }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
        )}
        <TaskPicker value={id} onPick={setId} />
      </div>
      <div class="scrub">
        <button
          type="button"
          class="solid"
          onClick={() => {
            if (at >= longest) setAt(1);
            setPlaying(!playing);
          }}
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        <input
          type="range"
          aria-label="Step"
          min={1}
          max={longest}
          value={at}
          onInput={(e) => {
            setPlaying(false);
            setAt(Number(e.currentTarget.value));
          }}
        />
        <output>{at >= longest ? 'End' : `Step ${at}`}</output>
      </div>
      <Quad>
        {(condition) => {
          const key = conditionId(condition);
          const run = runs[key];
          const m = moments[key];
          if (!run || !m) return <p class="missing">{nameOf(condition)}: not run.</p>;
          return (
            <>
              <Frame
                site={task.site}
                condition={condition}
                shell={m.shell}
                send={() => {}}
                locked
                pointer={m.pointer}
                scroll={m.scroll}
              />
              <p class={run.passed ? 'outcome pass' : 'outcome fail'}>
                <b>{run.passed ? '✓ Passed' : '✕ Failed'}</b>, {ENDINGS[run.ending]} after{' '}
                {run.steps.length} steps
              </p>
            </>
          );
        }}
      </Quad>
      <p class="note">
        An orange pointer is a mirror miss: the click hit nothing, but the same point on the other
        side of the page, marked with a ring, would have hit a control.
      </p>
    </>
  );
}
