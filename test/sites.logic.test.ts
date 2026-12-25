/** Sensible ways to do a task that differ from the scripted one must also pass. */
import { expect, test } from 'vitest';
import type { Action, ShellAction } from '../src/sites/core.ts';
import { findTask, grade, replay } from '../src/sites/registry.tsx';

const result = (id: string, log: object[]) => {
  const task = findTask(id)!;
  return grade(task, replay(task, log as ShellAction<Action>[]));
};

test('adding one tray twice is the same as adding two', () => {
  const add = [
    { type: 'view', product: 'tray' },
    { type: 'draft', set: { size: 'large', finish: 'walnut' } },
    { type: 'add' },
  ];
  const deliver = [
    { type: 'delivery', id: 'date' },
    { type: 'date', date: '2026-12-10' },
    { type: 'order' },
  ];
  expect(result('shop-delivery-date', [...add, ...add, ...deliver])).toEqual([]);
});

test('a plate number can be typed in Arabic-Indic digits', () => {
  const set = { months: 9, zone: 'b', plate: '٤٨٢١٣' };
  expect(result('gov-parking', [{ type: 'permit', set }, { type: 'apply' }])).toEqual([]);
});
