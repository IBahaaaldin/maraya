/** The instructions and tools every model gets. Nothing here mentions Arabic or direction. */
import { VIEWPORT } from '../sites/core.ts';
import type { Call } from './types.ts';

export const STEP_LIMIT = 30;

/**
 * How a model names a point. Some models are trained on pixels, others on a grid from 0 to 1000
 * laid over any picture. Each gets the kind it knows, so that aim does not decide the score.
 */
export type Coordinates = 'pixels' | 'thousand';

const POINTS = {
  pixels: 'Coordinates are pixels from the top left corner of the screenshot.',
  thousand:
    'Coordinates run from 0 to 1000 over the screenshot: x from its left edge to its right edge, y from its top edge to its bottom edge.',
};

export const systemFor = (
  coordinates: Coordinates,
) => `You control a web browser. You see it only through screenshots, which are ${VIEWPORT.width} pixels wide and ${VIEWPORT.height} pixels high. ${POINTS[coordinates]}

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

export function toolsFor(coordinates: Coordinates) {
  const unit = coordinates === 'pixels' ? 'Pixels' : 'Distance from 0 to 1000';
  const x = { type: 'integer', description: `${unit} from the left edge` };
  const y = { type: 'integer', description: `${unit} from the top edge` };
  return [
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
}

/** Checks a call from a model and turns points into pixels. Returns the reason when it is unusable. */
export function readCall(
  name: string,
  input: unknown,
  coordinates: Coordinates = 'pixels',
): Call | string {
  const known = toolsFor(coordinates).find((t) => t.name === name);
  if (!known) return `There is no tool called ${name}.`;
  const args = { ...(input as Record<string, unknown> | null) };
  for (const [key, rule] of Object.entries(known.schema.properties)) {
    const { type, enum: allowed } = rule as { type: string; enum?: string[] };
    const value = args[key];
    if (type === 'integer') {
      if (typeof value !== 'number' || !Number.isFinite(value)) return `${key} must be a number.`;
      const size = key.endsWith('x') ? VIEWPORT.width : VIEWPORT.height;
      const most = coordinates === 'pixels' ? size - 1 : 1000;
      if (value < 0 || value > most) return `${key} must be between 0 and ${most}.`;
      if (coordinates === 'thousand') {
        args[key] = Math.min(size - 1, Math.round((value / 1000) * size));
      }
    } else if (typeof value !== 'string') return `${key} must be text.`;
    else if (allowed && !allowed.includes(value))
      return `${key} must be one of: ${allowed.join(', ')}.`;
  }
  return { name, ...args } as Call;
}
