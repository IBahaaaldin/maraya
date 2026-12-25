import type { Action, SiteId, Text } from './core.ts';

/** One step of the scripted player that proves a task can be done. */
export type Move = { tap: string } | { type: string; text: string } | { slide: string; to: number };

export interface Task<R = unknown, A extends Action = Action> {
  id: string;
  site: SiteId;
  /** Needs a control whose use depends on the layout: slider, calendar, pager, stars. */
  directional: boolean;
  instruction: Text;
  /** Done before the agent arrives. */
  setup?: A[];
  /** The site's data after a perfect run. Anything extra or missing is a failure. */
  goal(before: R): R;
  solution: Move[];
}

export const tap = (...ids: string[]): Move[] => ids.map((id) => ({ tap: id }));

/** Lists every place where two values differ. An empty list means they are equal. */
export function differences(actual: unknown, wanted: unknown, path = ''): string[] {
  if (Object.is(actual, wanted)) return [];
  const bothObjects =
    typeof actual === 'object' && typeof wanted === 'object' && actual !== null && wanted !== null;
  if (!bothObjects || Array.isArray(actual) !== Array.isArray(wanted)) {
    return [`${path || 'data'}: wanted ${JSON.stringify(wanted)}, got ${JSON.stringify(actual)}`];
  }
  const a = actual as Record<string, unknown>;
  const w = wanted as Record<string, unknown>;
  const keys = new Set([...Object.keys(a), ...Object.keys(w)]);
  return [...keys].flatMap((k) => differences(a[k], w[k], path ? `${path}.${k}` : k));
}
