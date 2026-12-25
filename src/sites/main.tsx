/** The page an agent sees: site.html?task=shop-lamp&lang=ar&dir=rtl */
import { render } from 'preact';
import type { Action, Condition, Shell, ShellAction } from './core.ts';
import { step } from './core.ts';
import { begin, findTask, SITES } from './registry.tsx';
import { Stage } from './stage.tsx';

declare global {
  interface Window {
    maraya: { shell: Shell<any>; log: ShellAction<Action>[] };
  }
}

const query = new URLSearchParams(location.search);
const task = findTask(query.get('task') ?? '');
const condition: Condition = {
  lang: query.get('lang') === 'ar' ? 'ar' : 'en',
  dir: query.get('dir') === 'rtl' ? 'rtl' : 'ltr',
};

if (task) {
  const state = { shell: begin(task), log: [] as ShellAction<Action>[] };
  window.maraya = state;
  const root = document.getElementById('app')!;
  const send = (action: ShellAction<Action>) => {
    state.log.push(action);
    state.shell = step(SITES[task.site]!.logic, state.shell, action);
    draw();
  };
  const draw = () =>
    render(<Stage site={task.site} condition={condition} shell={state.shell} send={send} />, root);
  draw();
  // Screenshots wait for this, so that no run sees a fallback font.
  Promise.all([
    document.fonts.load('400 16px "Readex Pro Variable"', 'abc'),
    document.fonts.load('400 16px "Readex Pro Variable"', 'ابج'),
  ]).then(() => {
    document.documentElement.dataset.ready = 'yes';
  });
} else {
  document.body.textContent = 'Unknown task.';
}
