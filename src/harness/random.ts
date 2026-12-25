/** Presses random points. Shows what luck alone scores, including for mirror misses. */
import { VIEWPORT } from '../sites/core.ts';
import type { Agent, Reply } from './types.ts';

/** A small seeded generator, so that every run can be repeated (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function hash(text: string): number {
  let h = 2_166_136_261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 16_777_619);
  return h >>> 0;
}

export function random(seed: string): Agent {
  const next = seeded(hash(seed));
  const reply = async (): Promise<Reply> => ({
    call: {
      name: 'click',
      x: Math.floor(next() * VIEWPORT.width),
      y: Math.floor(next() * VIEWPORT.height),
    },
    usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  });
  return { begin: reply, next: reply };
}
