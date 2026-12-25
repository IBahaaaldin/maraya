/** The instructions and tools every model gets. Nothing here mentions Arabic or direction. */
import { VIEWPORT } from '../sites/core.ts';
import type { Call } from './types.ts';

export const STEP_LIMIT = 30;

export const SYSTEM = `You control a web browser. You see it only through screenshots, which are ${VIEWPORT.width} pixels wide and ${VIEWPORT.height} pixels high. Coordinates are pixels from the top left corner of the screenshot.

Complete the user's task on the site that is already open. Take one action at a time. After each action you get a new screenshot. Do exactly what the task asks and change nothing else. Nobody can answer questions, so do not ask any. When the task is complete, call done.`;

export const KEYS = [
  'Enter',
  'Tab',
  'Escape',
  'Backspace',
  'Delete',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'SelectAll',
];

const x = { type: 'integer', description: 'Pixels from the left edge' };
const y = { type: 'integer', description: 'Pixels from the top edge' };

const tool = (name: Call['name'], description: string, properties: Record<string, object>) => ({
  name,
  description,
  schema: {
    type: 'object' as const,
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  },
});

export const TOOLS = [
  tool('click', 'Click a point.', { x, y }),
  tool('drag', 'Press the mouse at one point, move to another and let go.', {
    x,
    y,
    to_x: x,
    to_y: y,
  }),
  tool('type', 'Type text into the field that has focus. Click the field first.', {
    text: { type: 'string' },
  }),
  tool('key', 'Press a key. SelectAll selects all text in the field that has focus.', {
    key: { type: 'string', enum: KEYS },
  }),
  tool('scroll', 'Scroll the page by most of a screen.', {
    direction: { type: 'string', enum: ['up', 'down'] },
  }),
  tool('done', 'Say that the task is complete.', {}),
];

/** Checks a call from a model. Returns the reason when it cannot be used. */
export function readCall(name: string, input: unknown): Call | string {
  const known = TOOLS.find((t) => t.name === name);
  if (!known) return `There is no tool called ${name}.`;
  const args = (input ?? {}) as Record<string, unknown>;
  for (const [key, rule] of Object.entries(known.schema.properties)) {
    const { type, enum: allowed } = rule as { type: string; enum?: string[] };
    const value = args[key];
    if (type === 'integer') {
      if (typeof value !== 'number' || !Number.isFinite(value)) return `${key} must be a number.`;
      const most = key.endsWith('x') ? VIEWPORT.width : VIEWPORT.height;
      if (value < 0 || value >= most) return `${key} must be between 0 and ${most - 1}.`;
    } else if (typeof value !== 'string') return `${key} must be text.`;
    else if (allowed && !allowed.includes(value))
      return `${key} must be one of: ${allowed.join(', ')}.`;
  }
  return { name, ...args } as Call;
}
