/** A site drawn small enough to fit its box, with an optional pointer on top. */
import type { ComponentChildren, Ref } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import {
  type Action,
  CONDITIONS,
  type Condition,
  conditionId,
  type Shell,
  type ShellAction,
  type SiteId,
  VIEWPORT,
} from '../sites/core.ts';
import { Stage } from '../sites/stage.tsx';

export interface Pointer {
  x: number;
  y: number;
  /** Changes on every press, to restart the ripple. Zero means not pressed. */
  press: number;
  miss?: boolean;
}

export function Frame(props: {
  site: SiteId;
  condition: Condition;
  shell: Shell<any>;
  send(action: ShellAction<Action>): void;
  /** Nothing inside can be clicked or reached with the keyboard. */
  locked?: boolean;
  pointer?: Pointer | null;
  scroll?: number;
  view?: Ref<HTMLDivElement>;
}) {
  const { site, condition, shell, send, locked, pointer, scroll } = props;
  const box = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) =>
      setScale(entry!.contentRect.width / VIEWPORT.width),
    );
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (scroll !== undefined) page.current!.scrollTop = scroll;
  });
  return (
    <div class="frame" ref={box}>
      <div class="frame-inner" style={{ transform: `scale(${scale})` }} ref={props.view}>
        <div class={locked ? 'frame-page' : 'frame-page open'} ref={page} inert={locked}>
          <Stage site={site} condition={condition} shell={shell} send={send} />
        </div>
        {pointer && (
          <>
            {pointer.miss && (
              <i
                class="ghost"
                style={{ left: `${VIEWPORT.width - pointer.x}px`, top: `${pointer.y}px` }}
              />
            )}
            <i
              class={pointer.miss ? 'pointer miss' : 'pointer'}
              style={{ left: `${pointer.x}px`, top: `${pointer.y}px` }}
            >
              {pointer.press > 0 && <i class="ripple" key={pointer.press} />}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 2l15 11.5-7 .9 4 7.2-3 1.6-3.9-7.3L4 20.5z" />
              </svg>
            </i>
          </>
        )}
      </div>
    </div>
  );
}

/** The four versions around the two axes of the experiment. */
export function Quad(props: { children(condition: Condition): ComponentChildren }) {
  const cell = (lang: 'en' | 'ar', dir: 'ltr' | 'rtl') => {
    const condition = CONDITIONS.find((c) => c.lang === lang && c.dir === dir)!;
    return (
      <div class="quad-cell" key={conditionId(condition)}>
        {props.children(condition)}
      </div>
    );
  };
  return (
    <div class="quad">
      <span class="corner" />
      <span class="axis-layout">Left to right →</span>
      <span class="axis-layout">← Right to left</span>
      <span class="axis-language">English</span>
      {cell('en', 'ltr')}
      {cell('en', 'rtl')}
      <span class="axis-language">Arabic</span>
      {cell('ar', 'ltr')}
      {cell('ar', 'rtl')}
    </div>
  );
}

export const nameOf = (c: Condition) =>
  `${c.lang === 'en' ? 'English' : 'Arabic'}, ${c.dir === 'ltr' ? 'left to right' : 'right to left'}`;
