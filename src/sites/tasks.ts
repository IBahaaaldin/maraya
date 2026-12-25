/** All tasks. Kept apart from the pages, so that statistics can be built without a browser. */
import { bankTasks } from './bank.tasks.ts';
import { clinicTasks } from './clinic.tasks.ts';
import { govTasks } from './gov.tasks.ts';
import { shopTasks } from './shop.tasks.ts';
import type { Task } from './task.ts';

export const TASKS: Task<any, any>[] = [...shopTasks, ...clinicTasks, ...govTasks, ...bankTasks];

export const findTask = (id: string) => TASKS.find((t) => t.id === id);
