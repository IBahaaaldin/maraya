/** Every site and task in one place. */
import type { ComponentType } from 'preact';
import {
  type Action,
  type Shell,
  type ShellAction,
  type SiteId,
  type SiteLogic,
  start,
  step,
} from './core.ts';
import { shopTasks } from './shop.tasks.ts';
import { ShopView, shop } from './shop.tsx';
import { differences, type Task } from './task.ts';

export interface Site {
  // The four sites have different state types. Nothing outside a site looks inside them.
  logic: SiteLogic<any, any>;
  View: ComponentType<{ s: any; send(a: any): void }>;
}

export const SITES: Partial<Record<SiteId, Site>> = {
  shop: { logic: shop, View: ShopView },
};

export const TASKS: Task<any, any>[] = [...shopTasks];

export const findTask = (id: string) => TASKS.find((t) => t.id === id);

/** The state a run begins with. */
export function begin(task: Task<any, any>): Shell<any> {
  const { logic } = SITES[task.site]!;
  return (task.setup ?? []).reduce((s: Shell<any>, a: Action) => step(logic, s, a), start(logic));
}

/** Rebuilds the state after a list of recorded actions. */
export function replay(task: Task<any, any>, log: ShellAction<Action>[]): Shell<any> {
  return log.reduce((s, a) => step(SITES[task.site]!.logic, s, a), begin(task));
}

/** What is wrong with the final data. An empty list means the task succeeded. */
export function grade(task: Task<any, any>, final: Shell<any>): string[] {
  return differences(final.data.record, task.goal(begin(task).data.record));
}
