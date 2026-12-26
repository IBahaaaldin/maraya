/** Stands in for `node:timers/promises`, so that the harness code also runs in a browser. */
export const setTimeout = (ms: number) =>
  new Promise<void>((resolve) => {
    globalThis.setTimeout(resolve, ms);
  });
