/** The numbers from docs/DESIGN.md: success in the four versions, and the two effects. */
import type { Estimate, Summary } from '../harness/stats.ts';
import { nameOf } from './frame.tsx';
import type { ModelResult } from './results.plugin.ts';

const percent = (n: number) => `${Math.round(n * 100)}%`;
const points = (n: number) => {
  const size = Math.round(Math.abs(n) * 100);
  return size === 0 ? '0' : `${n > 0 ? '+' : '−'}${size}`;
};

const ROWS = [
  { key: 'language', kind: 'language', name: 'Arabic instead of English' },
  { key: 'layout', kind: 'layout', name: 'Right to left instead of left to right' },
  {
    key: 'directional',
    kind: 'extra',
    name: 'Extra layout effect on sliders, calendars, pagers and stars',
  },
  { key: 'interaction', kind: 'extra', name: 'Extra layout effect in Arabic' },
] as const;

/** The test decides, not the interval, which is a little too narrow with twenty tasks. */
const reading = (e: Estimate) => {
  if (e.p === undefined) return 'Not tested';
  if (e.p >= 0.05) return 'Could be chance';
  return e.value < 0 ? 'Worse' : 'Better';
};

function Effects({ summary }: { summary: Summary }) {
  const rows = ROWS.flatMap((r) => (summary[r.key] ? [{ ...r, e: summary[r.key]! }] : []));
  const most = Math.max(0.2, ...rows.flatMap(({ e }) => [Math.abs(e.low), Math.abs(e.high)]));
  const edge = Math.ceil(most * 10) / 10;
  const x = (n: number) => `${((n + edge) / (2 * edge)) * 100}%`;
  return (
    <div class="effects">
      {rows.map(({ key, kind, name, e }) => (
        <div class={`effect ${kind}`} key={key}>
          <p>
            {name}
            <b>{points(e.value)} points</b>
          </p>
          <div class="plot" aria-hidden="true">
            <i class="zero" style={{ left: x(0) }} />
            <i class="range" style={{ left: x(e.low), right: `calc(100% - ${x(e.high)})` }} />
            <i class="dot" style={{ left: x(e.value) }} />
          </div>
          <small>
            95% interval {points(e.low)} to {points(e.high)}. {reading(e)}
          </small>
        </div>
      ))}
      <div class="scale" aria-hidden="true">
        <span>{points(-edge)}</span>
        <span>0</span>
        <span>{points(edge)}</span>
      </div>
    </div>
  );
}

function Score({ model, summary }: { model: string; summary: Summary }) {
  const stopped = summary.cells.flatMap((c) => [
    ...(c.refused ? [`${c.refused} refused in ${nameOf(c.condition)}`] : []),
    ...(c.cutOff ? [`${c.cutOff} cut off in ${nameOf(c.condition)}`] : []),
  ]);
  const cell = (id: string) => {
    const c = summary.cells.find((x) => x.id === id)!;
    return (
      <td style={{ '--fill': percent(c.success) }} key={id}>
        <b>{percent(c.success)}</b>
        <small>
          {c.steps === null ? 'no steps to compare' : `${c.steps.toFixed(1)} steps`}
          <br />
          {(c.misses * 100).toFixed(1)}% mirror misses
        </small>
      </td>
    );
  };
  return (
    <article class="score">
      <h3>{model}</h3>
      <p class="soft">
        {percent(summary.success)} of tasks passed. {summary.tasks} tasks, {summary.runs} runs.
      </p>
      {summary.stepTasks > 0 && (
        <p class="soft">
          Steps compare the {summary.stepTasks} tasks that were passed in all four versions.
        </p>
      )}
      {stopped.length > 0 && (
        <p class="soft">Runs the model did not finish by itself: {stopped.join(', ')}.</p>
      )}
      <div class="score-body">
        <table>
          <caption class="hidden">Tasks passed by {model} in each version</caption>
          <thead>
            <tr>
              <td />
              <th scope="col">Left to right</th>
              <th scope="col">Right to left</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">English</th>
              {cell('en-ltr')}
              {cell('en-rtl')}
            </tr>
            <tr>
              <th scope="row">Arabic</th>
              {cell('ar-ltr')}
              {cell('ar-rtl')}
            </tr>
          </tbody>
        </table>
        <Effects summary={summary} />
      </div>
    </article>
  );
}

export function Scores({ models }: { models: ModelResult[] }) {
  const tested = models
    .filter((m) => m.model !== 'random' && m.summary)
    .sort((a, b) => b.summary!.success - a.summary!.success);
  const luck = models.find((m) => m.model === 'random')?.summary;
  return (
    <>
      {tested.map((m) => (
        <Score key={m.model} model={m.model} summary={m.summary!} />
      ))}
      {!tested.length && (
        <div class="empty">
          <p>No AI model has been run yet.</p>
          <p>
            The questions, the measures and the analysis were written down first, so that results
            cannot shape them. Scores will appear here, including a result of “no difference”.
          </p>
        </div>
      )}
      {luck && (
        <p class="luck">
          <b>What luck scores.</b> A player that clicks at random passed{' '}
          {Math.round(luck.success * luck.runs)} of {luck.runs} runs. About{' '}
          {Math.round((luck.cells.reduce((sum, c) => sum + c.misses, 0) / luck.cells.length) * 100)}
          % of its clicks counted as mirror misses, so a model has to go above that before the
          number means anything.
        </p>
      )}
    </>
  );
}
