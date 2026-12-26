/**
 * Acts on a site inside a frame. The benchmark uses a real mouse and keyboard. A web page has
 * neither, so this sends the same events by hand.
 */
import type { Call } from '../harness/types.ts';

const WHEEL = 600;
const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), [tabindex="0"]';

type View = Window & typeof globalThis;

/** Made-up pointers cannot be captured, so the frame gets its own simple version of capturing. */
export function prepare(view: View) {
  const held = new WeakMap<Element, number>();
  const proto = view.Element.prototype;
  proto.setPointerCapture = function (id) {
    held.set(this, id);
  };
  proto.hasPointerCapture = function (id) {
    return held.get(this) === id;
  };
  proto.releasePointerCapture = function () {
    held.delete(this);
  };
}

function pointer(view: View, target: Element, type: string, x: number, y: number) {
  const options = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1 };
  target.dispatchEvent(new view.PointerEvent(type, options));
}

function press(view: View, x: number, y: number): Element | null {
  const target = view.document.elementFromPoint(x, y);
  if (!target) return null;
  pointer(view, target, 'pointerdown', x, y);
  const focus =
    target.closest<HTMLElement>(FOCUSABLE) ??
    target.closest('label')?.querySelector<HTMLElement>('input');
  if (focus) focus.focus({ preventScroll: true });
  else (view.document.activeElement as HTMLElement | null)?.blur();
  return target;
}

function release(view: View, target: Element, x: number, y: number) {
  pointer(view, target, 'pointerup', x, y);
  target.closest<HTMLElement>('.slider')?.releasePointerCapture(1);
}

function write(view: View, field: HTMLInputElement, text: string) {
  field.setRangeText(text, field.selectionStart ?? 0, field.selectionEnd ?? 0, 'end');
  field.dispatchEvent(new view.Event('input', { bubbles: true }));
}

function pressKey(view: View, key: string) {
  const doc = view.document;
  const active = doc.activeElement as HTMLElement;
  const field = active instanceof view.HTMLInputElement ? active : null;
  const event = new view.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  if (!active.dispatchEvent(event)) return;
  if (key === 'Tab') {
    const all = [...doc.querySelectorAll<HTMLElement>(FOCUSABLE)];
    all[(all.indexOf(active) + 1) % all.length]?.focus();
  } else if (field) {
    const start = field.selectionStart ?? 0;
    const end = field.selectionEnd ?? 0;
    const size = field.value.length;
    if (key === 'SelectAll') field.select();
    else if (key === 'Home' || key === 'ArrowUp') field.setSelectionRange(0, 0);
    else if (key === 'End' || key === 'ArrowDown') field.setSelectionRange(size, size);
    else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const step = (key === 'ArrowRight') === (view.getComputedStyle(field).direction === 'ltr');
      const at = Math.min(size, Math.max(0, step ? end + 1 : start - 1));
      field.setSelectionRange(at, at);
    } else if (key === 'Backspace' || key === 'Delete') {
      if (start === end) {
        if (key === 'Backspace') field.setSelectionRange(Math.max(0, start - 1), end);
        else field.setSelectionRange(start, Math.min(size, end + 1));
      }
      write(view, field, '');
    }
  } else if (key === 'Enter' && active.matches('button')) active.click();
  else if (key === 'PageDown') view.scrollBy(0, WHEEL);
  else if (key === 'PageUp') view.scrollBy(0, -WHEEL);
  else if (key === 'ArrowDown') view.scrollBy(0, 40);
  else if (key === 'ArrowUp') view.scrollBy(0, -40);
  else if (key === 'Home') view.scrollTo(0, 0);
  else if (key === 'End') view.scrollTo(0, view.document.body.scrollHeight);
}

export function perform(view: View, call: Call) {
  switch (call.name) {
    case 'click': {
      const target = press(view, call.x, call.y);
      if (!target) return;
      release(view, target, call.x, call.y);
      const { HTMLElement } = view;
      const clicked = target instanceof HTMLElement ? target : target.closest('button, label');
      if (clicked instanceof HTMLElement) clicked.click();
      return;
    }
    case 'drag': {
      const target = press(view, call.x, call.y);
      if (!target) return;
      for (let i = 1; i <= 8; i++) {
        const x = call.x + ((call.to_x - call.x) * i) / 8;
        pointer(view, target, 'pointermove', x, call.y + ((call.to_y - call.y) * i) / 8);
      }
      release(view, target, call.to_x, call.to_y);
      return;
    }
    case 'type': {
      const field = view.document.activeElement;
      if (field instanceof view.HTMLInputElement) write(view, field, call.text);
      return;
    }
    case 'key':
      return pressKey(view, call.key);
    case 'scroll':
      return view.scrollBy(0, call.direction === 'down' ? WHEEL : -WHEEL);
  }
}
