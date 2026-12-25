/** Four live versions of one site. They share one state, so an action in one happens in all. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { conditionId, type Shell, type SiteId, step, VIEWPORT } from '../sites/core.ts';
import { begin, findTask, SITES } from '../sites/registry.tsx';
import { Frame, type Pointer, Quad } from './frame.tsx';

const DEMOS: { site: SiteId; name: string; task: string }[] = [
  { site: 'clinic', name: 'Clinic', task: 'clinic-book' },
  { site: 'shop', name: 'Shop', task: 'shop-delivery-date' },
  { site: 'gov', name: 'Government', task: 'gov-visit' },
  { site: 'bank', name: 'Bank', task: 'bank-dispute' },
];

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOVE = 750;
const REST = 550;
const END = 3000;

type Mode = 'playing' | 'paused' | 'yours';

export function Hero() {
  const [demo, setDemo] = useState(DEMOS[0]!);
  const task = findTask(demo.task)!;
  const [shell, setShell] = useState<Shell<any>>(() => begin(task));
  const [mode, setMode] = useState<Mode>(still ? 'paused' : 'playing');
  const [at, setAt] = useState(0);
  const [pointers, setPointers] = useState<Record<string, Pointer>>({});
  const [seen, setSeen] = useState(true);
  const views = useRef<Record<string, HTMLDivElement | null>>({});
  const root = useRef<HTMLDivElement>(null);

  const restart = (next = demo) => {
    setDemo(next);
    setShell(begin(findTask(next.task)!));
    setAt(0);
    setPointers({});
  };

  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => setSeen(entry!.isIntersecting));
    watch.observe(root.current!);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (mode !== 'playing' || !seen) return;
    const move = task.solution[at];
    if (!move || !('tap' in move)) {
      const timer = setTimeout(() => restart(), END);
      return () => clearTimeout(timer);
    }
    const find = (view: HTMLElement) =>
      view.querySelector<HTMLElement>(`[data-c="${CSS.escape(move.tap)}"]`);
    const next: Record<string, Pointer> = {};
    for (const [id, view] of Object.entries(views.current)) {
      const control = view && find(view);
      if (!control) continue;
      const outer = view.getBoundingClientRect();
      const scale = outer.width / VIEWPORT.width;
      const page = view.firstElementChild!;
      const middle = () => {
        const b = control.getBoundingClientRect();
        return {
          x: (b.x + b.width / 2 - outer.x) / scale,
          y: (b.y + b.height / 2 - outer.y) / scale,
        };
      };
      const { y } = middle();
      if (y < 40 || y > VIEWPORT.height - 40) page.scrollTop += y - VIEWPORT.height / 2;
      next[id] = { ...middle(), press: 0 };
    }
    setPointers(next);
    const press = setTimeout(() => {
      setPointers(
        Object.fromEntries(Object.entries(next).map(([k, p]) => [k, { ...p, press: at + 1 }])),
      );
      const first = Object.values(views.current).find(Boolean);
      if (first) find(first)?.click();
    }, MOVE);
    const onward = setTimeout(() => setAt(at + 1), MOVE + REST);
    return () => {
      clearTimeout(press);
      clearTimeout(onward);
    };
  }, [mode, seen, at, demo]);

  const takeOver = () => {
    setMode('yours');
    setPointers({});
  };

  return (
    <div class="hero-demo" ref={root}>
      <div class="demo-bar">
        <fieldset class="tabs">
          <legend class="hidden">Site</legend>
          {DEMOS.map((d) => (
            <button type="button" key={d.site} aria-pressed={d === demo} onClick={() => restart(d)}>
              {d.name}
            </button>
          ))}
        </fieldset>
        <div class="demo-actions">
          {mode === 'yours' ? (
            <button
              type="button"
              class="link"
              onClick={() => {
                restart();
                setMode('playing');
              }}
            >
              Play the demo again
            </button>
          ) : (
            <>
              <button
                type="button"
                class="link"
                onClick={() => setMode(mode === 'playing' ? 'paused' : 'playing')}
              >
                {mode === 'playing' ? 'Pause' : 'Play'}
              </button>
              <button type="button" class="solid" onClick={takeOver}>
                Take over
              </button>
            </>
          )}
        </div>
      </div>
      <div class="instruction">
        <p>{task.instruction.en}</p>
        <p lang="ar" dir="rtl">
          {task.instruction.ar}
        </p>
      </div>
      <Quad>
        {(condition) => {
          const id = conditionId(condition);
          return (
            <Frame
              site={demo.site}
              condition={condition}
              shell={shell}
              send={(action) => setShell((s) => step(SITES[demo.site].logic, s, action))}
              locked={mode !== 'yours'}
              pointer={pointers[id]}
              view={(el) => {
                views.current[id] = el;
              }}
            />
          );
        }}
      </Quad>
      <p class="note">
        {mode === 'yours'
          ? 'Click in any version. The other three follow.'
          : 'One set of clicks, four versions. The pointers on the left and right are exact reflections.'}
      </p>
    </div>
  );
}
