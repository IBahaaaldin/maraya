/** Controls shared by every site. Each one carries `data-c`, the name tests use to find it. */
import { type ComponentChildren, createContext } from 'preact';
import { useContext, useRef } from 'preact/hooks';
import {
  addMonths,
  type Condition,
  dateName,
  monthGrid,
  monthName,
  type Text,
  WEEKDAYS,
} from './core.ts';

interface Ui extends Condition {
  open: string | null;
  setOpen(id: string | null): void;
}

export const UiContext = createContext<Ui>({ lang: 'en', dir: 'ltr', open: null, setOpen() {} });

export function useUi() {
  const ui = useContext(UiContext);
  return { ...ui, t: (text: Text) => text[ui.lang] };
}

type Children = { children?: ComponentChildren };

/** An arrow along the reading direction of the layout. It flips with the page. */
export function Arrow({ to }: { to: 'next' | 'prev' }) {
  return (
    <svg class={`arrow ${to}`} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" />
    </svg>
  );
}

export function Button(
  props: Children & {
    c: string;
    onClick(): void;
    kind?: 'main' | 'plain' | 'quiet';
    disabled?: boolean;
    label?: string;
  },
) {
  return (
    <button
      type="button"
      data-c={props.c}
      class={`btn ${props.kind ?? 'plain'}`}
      disabled={props.disabled}
      aria-label={props.label}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}

export function Field(props: {
  c: string;
  label: string;
  value: string;
  onInput(value: string): void;
}) {
  return (
    <label class="field">
      <span>{props.label}</span>
      <input
        data-c={props.c}
        value={props.value}
        autocomplete="off"
        spellcheck={false}
        onInput={(e) => props.onInput(e.currentTarget.value)}
      />
    </label>
  );
}

export interface Option {
  id: string;
  label: string;
}

export function Select(props: {
  c: string;
  label: string;
  value: string | null;
  options: Option[];
  placeholder: string;
  onChange(id: string): void;
}) {
  const { open, setOpen } = useUi();
  const isOpen = open === props.c;
  const current = props.options.find((o) => o.id === props.value);
  return (
    <div class="field select">
      <span id={`${props.c}-label`}>{props.label}</span>
      <button
        type="button"
        data-c={props.c}
        class="select-box"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-labelledby={`${props.c}-label`}
        onClick={() => setOpen(isOpen ? null : props.c)}
      >
        <span>{current?.label ?? props.placeholder}</span>
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" />
        </svg>
      </button>
      {isOpen && (
        <div class="options" role="listbox" aria-labelledby={`${props.c}-label`}>
          {props.options.map((o) => (
            <button
              type="button"
              key={o.id}
              role="option"
              aria-selected={o.id === props.value}
              data-c={`${props.c}:${o.id}`}
              onClick={() => props.onChange(o.id)}
            >
              <span>{o.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** One choice out of a few, all visible. */
export function Choice(props: {
  c: string;
  label: string;
  value: string | null;
  options: Option[];
  onChange(id: string): void;
}) {
  return (
    <div class="field" role="radiogroup" aria-label={props.label}>
      <span>{props.label}</span>
      <div class="choices">
        {props.options.map((o) => (
          // biome-ignore lint/a11y/useSemanticElements: drawn as a button so all browsers match
          <button
            type="button"
            key={o.id}
            role="radio"
            aria-checked={o.id === props.value}
            data-c={`${props.c}:${o.id}`}
            onClick={() => props.onChange(o.id)}
          >
            <span>{o.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function Check(props: { c: string; label: string; on: boolean; onChange(): void }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: drawn as a button so all browsers match
    <button
      type="button"
      role="checkbox"
      aria-checked={props.on}
      data-c={props.c}
      class="check"
      onClick={props.onChange}
    >
      <i>{props.on ? '✓' : ''}</i>
      <span>{props.label}</span>
    </button>
  );
}

/** Off sits at the start of the reading direction, on at the end. */
export function Toggle(props: { c: string; label: string; on: boolean; onChange(): void }) {
  return (
    <div class="toggle">
      <span>{props.label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={props.on}
        aria-label={props.label}
        data-c={props.c}
        onClick={props.onChange}
      >
        <i />
      </button>
    </div>
  );
}

export function Stepper(props: {
  c: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange(value: number): void;
}) {
  return (
    <div class="field">
      <span>{props.label}</span>
      <div class="stepper">
        <Button
          c={`${props.c}:minus`}
          label={`${props.label} −`}
          disabled={props.value <= props.min}
          onClick={() => props.onChange(props.value - 1)}
        >
          −
        </Button>
        <b>{props.value}</b>
        <Button
          c={`${props.c}:plus`}
          label={`${props.label} +`}
          disabled={props.value >= props.max}
          onClick={() => props.onChange(props.value + 1)}
        >
          +
        </Button>
      </div>
    </div>
  );
}

/** Grows along the reading direction: to the right in one layout, to the left in the other. */
export function Slider(props: {
  c: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format(value: number): string;
  onChange(value: number): void;
}) {
  const { dir } = useUi();
  const track = useRef<HTMLDivElement>(null);
  const { min, max, step, value } = props;
  const set = (raw: number) => {
    const next = Math.min(max, Math.max(min, min + Math.round((raw - min) / step) * step));
    if (next !== value) props.onChange(next);
  };
  const fromPointer = (e: PointerEvent) => {
    const box = track.current!.getBoundingClientRect();
    const along = dir === 'rtl' ? box.right - e.clientX : e.clientX - box.left;
    set(min + (along / box.width) * (max - min));
  };
  const part = `${((value - min) / (max - min)) * 100}%`;
  return (
    <div class="field">
      <div class="slider-head">
        <span>{props.label}</span>
        <b>{props.format(value)}</b>
      </div>
      <div
        class="slider"
        role="slider"
        tabIndex={0}
        aria-label={props.label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        data-c={props.c}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          fromPointer(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e);
        }}
        onKeyDown={(e) => {
          const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
          const back = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
          if (e.key === forward || e.key === 'ArrowUp') set(value + step);
          else if (e.key === back || e.key === 'ArrowDown') set(value - step);
          else return;
          e.preventDefault();
        }}
      >
        <div class="track" ref={track}>
          <div class="fill" style={{ inlineSize: part }} />
          <div class="thumb" style={{ insetInlineStart: part }} />
        </div>
      </div>
      <div class="slider-ends">
        <small>{props.format(min)}</small>
        <small>{props.format(max)}</small>
      </div>
    </div>
  );
}

export function Stars(props: {
  c: string;
  label: string;
  value: number;
  onChange(value: number): void;
}) {
  return (
    <div class="field" role="radiogroup" aria-label={props.label}>
      <span>{props.label}</span>
      <div class="stars">
        {[1, 2, 3, 4, 5].map((n) => (
          // biome-ignore lint/a11y/useSemanticElements: drawn as a button so all browsers match
          <button
            type="button"
            key={n}
            role="radio"
            aria-checked={n === props.value}
            aria-label={String(n)}
            class={n <= props.value ? 'on' : ''}
            data-c={`${props.c}:${n}`}
            onClick={() => props.onChange(n)}
          >
            ★
          </button>
        ))}
      </div>
    </div>
  );
}

/** Two arrows with a title between them. */
export function Pager(props: {
  c: string;
  title: string;
  canPrev: boolean;
  canNext: boolean;
  onMove(delta: 1 | -1): void;
}) {
  return (
    <div class="pager">
      <Button
        c={`${props.c}:prev`}
        label="previous"
        disabled={!props.canPrev}
        onClick={() => props.onMove(-1)}
      >
        <Arrow to="prev" />
      </Button>
      <b>{props.title}</b>
      <Button
        c={`${props.c}:next`}
        label="next"
        disabled={!props.canNext}
        onClick={() => props.onMove(1)}
      >
        <Arrow to="next" />
      </Button>
    </div>
  );
}

export function Calendar(props: {
  c: string;
  month: string;
  first: string;
  last: string;
  value: string | null;
  isFree(date: string): boolean;
  onMonth(month: string): void;
  onPick(date: string): void;
}) {
  const { lang } = useUi();
  return (
    <div class="calendar">
      <Pager
        c={props.c}
        title={monthName(props.month, lang)}
        canPrev={props.month > props.first}
        canNext={props.month < props.last}
        onMove={(d) => props.onMonth(addMonths(props.month, d))}
      />
      <div class="days">
        {WEEKDAYS[lang].map((d) => (
          <small key={d}>{d}</small>
        ))}
        {monthGrid(props.month).map((date, i) =>
          date ? (
            <button
              type="button"
              key={date}
              data-c={`${props.c}:${date}`}
              aria-label={dateName(date, lang)}
              class={date === props.value ? 'on' : ''}
              disabled={!props.isFree(date)}
              onClick={() => props.onPick(date)}
            >
              {Number(date.slice(8))}
            </button>
          ) : (
            <i key={`blank-${i}`} />
          ),
        )}
      </div>
    </div>
  );
}

export function Header<P extends string>(props: {
  brand: string;
  pages: Record<P, Text>;
  page: string;
  onGo(page: P): void;
}) {
  const { t } = useUi();
  return (
    <div class="top">
      <strong class="brand">{props.brand}</strong>
      <nav>
        {(Object.keys(props.pages) as P[]).map((id) => (
          <Button key={id} c={`nav:${id}`} kind="quiet" onClick={() => props.onGo(id)}>
            {t(props.pages[id])}
          </Button>
        ))}
      </nav>
    </div>
  );
}

export function Done(props: { title: string; back: string; onBack(): void }) {
  return (
    <section class="narrow panel done">
      <h1>{props.title}</h1>
      <Button c="done:back" onClick={props.onBack}>
        {props.back}
      </Button>
    </section>
  );
}

/** Turns a record of names into options. */
export function useOptions() {
  const { t } = useUi();
  return (names: Record<string, Text>): Option[] =>
    Object.entries(names).map(([id, text]) => ({ id, label: t(text) }));
}
