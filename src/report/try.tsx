/** Lets a visitor do a task, graded by the same code that grades the models. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { type Condition, type Dir, type Lang, type Shell, step } from '../sites/core.ts';
import { begin, findTask, grade, SITES, TASKS } from '../sites/registry.tsx';
import { Frame } from './frame.tsx';

export const SITE_NAMES = { shop: 'Shop', clinic: 'Clinic', gov: 'Government', bank: 'Bank' };

export function TaskPicker(props: { value: string; onPick(id: string): void }) {
  return (
    <label class="pick">
      <span>Task</span>
      <select value={props.value} onChange={(e) => props.onPick(e.currentTarget.value)}>
        {Object.entries(SITE_NAMES).map(([site, name]) => (
          <optgroup key={site} label={name}>
            {TASKS.filter((t) => t.site === site).map((t) => (
              <option key={t.id} value={t.id}>
                {t.instruction.en}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

export function Switch<T extends string>(props: {
  label: string;
  kind: 'language' | 'layout';
  value: T;
  options: [T, string][];
  onPick(value: T): void;
}) {
  return (
    <fieldset class={`switch ${props.kind}`}>
      <legend>{props.label}</legend>
      {props.options.map(([id, name]) => (
        <button
          type="button"
          key={id}
          aria-pressed={id === props.value}
          onClick={() => props.onPick(id)}
        >
          {name}
        </button>
      ))}
    </fieldset>
  );
}

export function Try() {
  const [id, setId] = useState('clinic-form');
  const task = findTask(id)!;
  const [shell, setShell] = useState<Shell<any>>(() => begin(task));
  const [condition, setCondition] = useState<Condition>({ lang: 'ar', dir: 'rtl' });
  const [result, setResult] = useState<string[] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  // On a narrow screen only part of the site fits. Show the side where reading starts.
  useEffect(() => {
    box.current!.scrollLeft = condition.dir === 'rtl' ? box.current!.scrollWidth : 0;
  }, [condition.dir]);
  const restart = (next = id) => {
    setId(next);
    setShell(begin(findTask(next)!));
    setResult(null);
  };
  return (
    <>
      <div class="try-bar">
        <TaskPicker value={id} onPick={restart} />
        <Switch<Lang>
          label="Language"
          kind="language"
          value={condition.lang}
          options={[
            ['en', 'English'],
            ['ar', 'Arabic'],
          ]}
          onPick={(lang) => setCondition({ ...condition, lang })}
        />
        <Switch<Dir>
          label="Layout"
          kind="layout"
          value={condition.dir}
          options={[
            ['ltr', 'Left to right'],
            ['rtl', 'Right to left'],
          ]}
          onPick={(dir) => setCondition({ ...condition, dir })}
        />
      </div>
      <p class="your-task" lang={condition.lang} dir={condition.lang === 'ar' ? 'rtl' : 'ltr'}>
        {task.instruction[condition.lang]}
      </p>
      <div class="try-frame" ref={box}>
        <Frame
          site={task.site}
          condition={condition}
          shell={shell}
          send={(action) => {
            setShell((s) => step(SITES[task.site].logic, s, action));
            setResult(null);
          }}
        />
      </div>
      <div class="try-end">
        <button type="button" class="solid" onClick={() => setResult(grade(task, shell))}>
          Check my work
        </button>
        <button type="button" class="link" onClick={() => restart()}>
          Start again
        </button>
        <div role="status" class="verdict">
          {result?.length === 0 && <p class="pass">Passed. The saved data matches exactly.</p>}
          {!!result?.length && (
            <>
              <p class="fail">Not yet. The saved data differs:</p>
              <ul>
                {result.slice(0, 4).map((r) => (
                  <li key={r}>
                    <code>{r}</code>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </>
  );
}
