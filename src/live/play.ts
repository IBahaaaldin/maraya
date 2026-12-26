/** Lets a visitor's model try one task in a frame. The tools and the grading are the real ones. */
import { STEP_LIMIT } from '../harness/tools.ts';
import type { Agent, Call, Ending } from '../harness/types.ts';
import type { Lang } from '../sites/core.ts';
import { grade } from '../sites/registry.tsx';
import { perform, prepare } from './hands.ts';
import { stylesOf, takePicture } from './picture.ts';

export interface Outcome {
  passed: boolean;
  problems: string[];
  ending: Ending | 'stopped';
}

export async function play(options: {
  view: Window & typeof globalThis;
  agent: Agent;
  task: Parameters<typeof grade>[0];
  lang: Lang;
  stopped(): boolean;
  onStep(call: Call | { name: 'invalid'; reason: string }): void;
  /** Called with the picture the model is about to see. */
  onLook?(picture: string): void;
}): Promise<Outcome> {
  const { view, agent, task, stopped } = options;
  prepare(view);
  const styles = await stylesOf(view.document);
  const look = async () => {
    // The site draws a moment after an action.
    await new Promise((resolve) => setTimeout(resolve, 80));
    const picture = await takePicture(view, styles);
    options.onLook?.(picture);
    return picture;
  };
  let ending: Outcome['ending'] = 'step-limit';
  let reply = await agent.begin(task.instruction[options.lang], await look());
  for (let steps = 1; ; steps++) {
    if (stopped()) {
      ending = 'stopped';
      break;
    }
    const { call } = reply;
    if (!call && !reply.invalid) {
      ending = reply.refused ? 'refused' : reply.cutOff ? 'cut-off' : 'no-action';
      break;
    }
    options.onStep(call ?? { name: 'invalid', reason: reply.invalid! });
    if (call?.name === 'done') {
      ending = 'done';
      break;
    }
    if (call) perform(view, call);
    if (steps === STEP_LIMIT) break;
    reply = await agent.next({ screenshot: await look(), error: reply.invalid });
  }
  const problems = grade(task, view.maraya.shell);
  return { passed: problems.length === 0 && ending !== 'refused', problems, ending };
}
