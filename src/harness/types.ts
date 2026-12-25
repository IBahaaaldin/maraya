import type { Action, Dir, Lang, ShellAction } from '../sites/core.ts';

/** Everything an agent can do. The same for every model. */
export type Call =
  | { name: 'click'; x: number; y: number }
  | { name: 'drag'; x: number; y: number; to_x: number; to_y: number }
  | { name: 'type'; text: string }
  | { name: 'key'; key: string }
  | { name: 'scroll'; direction: 'up' | 'down' }
  | { name: 'done' };

export interface Usage {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

export interface Reply {
  /** Null when the model answered without using a tool. */
  call: Call | null;
  /** A call the harness could not read, told back to the model. */
  invalid?: string;
  refused?: boolean;
  /** The answer was longer than allowed and stopped in the middle. */
  cutOff?: boolean;
  /** The exact model that answered, as the service names it. */
  served?: string;
  usage: Usage;
}

/** One conversation with one model about one task. */
export interface Agent {
  begin(instruction: string, screenshot: string): Promise<Reply>;
  next(result: { screenshot: string; error?: string }): Promise<Reply>;
}

export interface Step {
  call: Call | { name: 'invalid'; reason: string };
  /** The control under a click. Null when the click hit nothing. */
  hit?: string | null;
  /** The control under the same point reflected left to right. */
  reflected?: string | null;
  /** How many site actions had happened after this step, and how far the page was scrolled. */
  actions: number;
  scroll: number;
}

export type Ending = 'done' | 'step-limit' | 'no-action' | 'refused' | 'cut-off';

export interface Run {
  model: string;
  /** Fingerprint of the sites and the harness. */
  version: string;
  /** The models that answered, as the service names them. */
  served: string[];
  task: string;
  lang: Lang;
  dir: Dir;
  rep: number;
  passed: boolean;
  problems: string[];
  ending: Ending;
  steps: Step[];
  log: ShellAction<Action>[];
  usage: Usage;
  /** In US dollars. Null when the price of the model is not known. */
  cost: number | null;
  date: string;
}
