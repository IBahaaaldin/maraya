/** A page where visitors test their own model with their own key. The key is never stored. */
import { render } from 'preact';
import '@fontsource-variable/reem-kufi';
import '@fontsource-variable/readex-pro';
import '../report/report.css';
import './live.css';
import { useEffect, useRef, useState } from 'preact/hooks';
import { STEP_LIMIT } from '../harness/tools.ts';
import type { Call } from '../harness/types.ts';
import { Switch, TaskPicker } from '../report/try.tsx';
import { type Condition, type Dir, type Lang, VIEWPORT } from '../sites/core.ts';
import { findTask } from '../sites/registry.tsx';
import { type Outcome, play } from './play.ts';
import { connect, explain, MODELS, type ModelId, SERVICES } from './services.ts';

type Seen = Call | { name: 'invalid'; reason: string };

function describe(call: Seen): string {
  switch (call.name) {
    case 'click':
      return `Click at ${call.x}, ${call.y}`;
    case 'drag':
      return `Drag from ${call.x}, ${call.y} to ${call.to_x}, ${call.to_y}`;
    case 'type':
      return `Type “${call.text}”`;
    case 'key':
      return `Press ${call.key}`;
    case 'scroll':
      return `Scroll ${call.direction}`;
    case 'done':
      return 'Say that the task is complete';
    case 'invalid':
      return `Unusable action: ${call.reason}`;
  }
}

const ENDINGS: Record<Outcome['ending'], string> = {
  done: '',
  'step-limit': `It used all ${STEP_LIMIT} steps.`,
  'no-action': 'It stopped without saying that it was done.',
  refused: 'It refused the task.',
  'cut-off': 'Its answer was too long and was cut off.',
  stopped: 'You stopped it.',
};

function Live() {
  const [model, setModel] = useState<ModelId>('gemini-3.5-flash-lite');
  const [key, setKey] = useState('');
  const [id, setId] = useState('clinic-cancel');
  const [condition, setCondition] = useState<Condition>({ lang: 'ar', dir: 'rtl' });
  const [round, setRound] = useState(0);
  const [running, setRunning] = useState(false);
  const [slow, setSlow] = useState(false);
  const [steps, setSteps] = useState<Seen[]>([]);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [problem, setProblem] = useState('');
  const [scale, setScale] = useState(0.5);
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const stop = useRef(false);
  const task = findTask(id)!;
  const service = SERVICES[MODELS[model].service];

  useEffect(() => {
    const watch = new ResizeObserver(([entry]) =>
      setScale(entry!.contentRect.width / VIEWPORT.width),
    );
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    setSlow(false);
    if (!running) return;
    const timer = setTimeout(() => setSlow(true), 12_000);
    return () => clearTimeout(timer);
  }, [running, steps.length]);

  const clear = () => {
    setSteps([]);
    setOutcome(null);
    setProblem('');
  };
  const start = async () => {
    clear();
    stop.current = false;
    setRunning(true);
    try {
      const site = frame.current!;
      await new Promise<void>((resolve) => {
        site.addEventListener('load', () => resolve(), { once: true });
        site.contentWindow!.location.reload();
      });
      const view = site.contentWindow as Window & typeof globalThis;
      while (view.document.documentElement.dataset.ready !== 'yes')
        await new Promise((resolve) => setTimeout(resolve, 50));
      setOutcome(
        await play({
          view,
          agent: await connect(model, key.trim()),
          task,
          lang: condition.lang,
          stopped: () => stop.current,
          onStep: (call) => setSteps((all) => [...all, call]),
        }),
      );
    } catch (error) {
      setProblem(explain(error, model));
    }
    setRunning(false);
  };
  const change = (act: () => void) => {
    act();
    clear();
    setRound(round + 1);
  };

  const last = steps.at(-1);
  const point =
    last?.name === 'click'
      ? { x: last.x, y: last.y }
      : last?.name === 'drag'
        ? { x: last.to_x, y: last.to_y }
        : null;
  return (
    <>
      <header class="masthead">
        <a class="wordmark" href="./">
          Maraya <span lang="ar">مرايا</span>
        </a>
        <nav aria-label="Page">
          <a href="./">Back to the benchmark</a>
        </nav>
      </header>
      <main>
        <section class="live">
          <h1>Test your own model</h1>
          <p class="lead">
            Pick a task, add your key and watch the model work. It sees only pictures of the site,
            as in the benchmark.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              start();
            }}
          >
            <fieldset class="setup" disabled={running}>
              <label class="pick">
                <span>Model</span>
                <select
                  value={model}
                  onChange={(e) => {
                    const next = e.currentTarget.value as ModelId;
                    // A key must never go to the other company.
                    if (MODELS[next].service !== MODELS[model].service) setKey('');
                    setModel(next);
                    clear();
                  }}
                >
                  {Object.entries(MODELS).map(([value, { name }]) => (
                    <option key={value} value={value}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label class="pick key">
                <span>Your {service.owner} API key</span>
                <input
                  type="password"
                  autocomplete="off"
                  spellcheck={false}
                  required
                  value={key}
                  onInput={(e) => setKey(e.currentTarget.value)}
                />
              </label>
              <p class="safe">
                Your key goes only from this browser to {service.owner}. It is not saved, and it is
                gone when you close the page. {service.note}{' '}
                <a href={service.keys} target="_blank" rel="noreferrer">
                  Get a key
                </a>
              </p>
              <div class="try-bar">
                <TaskPicker value={id} onPick={(next) => change(() => setId(next))} />
                <Switch<Lang>
                  label="Language"
                  kind="language"
                  value={condition.lang}
                  options={[
                    ['en', 'English'],
                    ['ar', 'Arabic'],
                  ]}
                  onPick={(lang) => change(() => setCondition({ ...condition, lang }))}
                />
                <Switch<Dir>
                  label="Layout"
                  kind="layout"
                  value={condition.dir}
                  options={[
                    ['ltr', 'Left to right'],
                    ['rtl', 'Right to left'],
                  ]}
                  onPick={(dir) => change(() => setCondition({ ...condition, dir }))}
                />
              </div>
            </fieldset>
            <p
              class="your-task"
              lang={condition.lang}
              dir={condition.lang === 'ar' ? 'rtl' : 'ltr'}
            >
              {task.instruction[condition.lang]}
            </p>
            {running ? (
              <button
                type="button"
                class="solid"
                onClick={() => {
                  stop.current = true;
                }}
              >
                Stop after this step
              </button>
            ) : (
              <button type="submit" class="solid">
                Start the model
              </button>
            )}
          </form>
          <div class="live-view">
            <div class="live-frame" ref={box}>
              <div style={{ transform: `scale(${scale})` }}>
                <iframe
                  key={round}
                  ref={frame}
                  title="The test site"
                  tabIndex={-1}
                  width={VIEWPORT.width}
                  height={VIEWPORT.height}
                  src={`./site.html?task=${id}&lang=${condition.lang}&dir=${condition.dir}`}
                />
                {point && (
                  <i class="pointer" style={{ left: `${point.x}px`, top: `${point.y}px` }}>
                    <i class="ripple" key={steps.length} />
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M4 2l15 11.5-7 .9 4 7.2-3 1.6-3.9-7.3L4 20.5z" />
                    </svg>
                  </i>
                )}
              </div>
            </div>
            <div class="live-log">
              <div role="status">
                {running && (
                  <p>
                    {slow
                      ? `Still waiting for ${service.owner}. It may be busy.`
                      : `The model is choosing step ${steps.length + 1}.`}
                  </p>
                )}
                {problem && <p class="fail">{problem}</p>}
                {outcome && (
                  <p class={outcome.passed ? 'pass' : 'fail'}>
                    {outcome.passed ? 'Passed. The saved data matches exactly. ' : 'Not passed. '}
                    {ENDINGS[outcome.ending]}
                  </p>
                )}
              </div>
              {!!outcome?.problems.length && (
                <ul class="wrong">
                  {outcome.problems.slice(0, 4).map((text) => (
                    <li key={text}>
                      <code>{text}</code>
                    </li>
                  ))}
                </ul>
              )}
              {steps.length > 0 && (
                <ol>
                  {steps.map((call, i) => (
                    <li key={`${i}-${call.name}`}>{describe(call)}</li>
                  ))}
                </ol>
              )}
              {!steps.length && !running && !problem && <p>The model’s steps will appear here.</p>}
            </div>
          </div>
          <p class="lead">
            One run is a demonstration, not a score. It is not added to the results. The mouse and
            keyboard are imitated here, while the benchmark uses real ones. To measure a model,{' '}
            <a href="https://github.com/IBahaaaldin/maraya#run-it">run the benchmark</a> on your
            computer.
          </p>
        </section>
      </main>
    </>
  );
}

render(<Live />, document.getElementById('live')!);
