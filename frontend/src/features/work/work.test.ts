import { describe, expect, test } from 'vitest';
import type { Task } from './api';
import { continuePicking, continueRows, firstOrder, groupWork, NO_PICKING, withFinished, withGone, withStarted } from './work';

const at = (minute: string) => `2026-12-27T09:0${minute}:00Z`;

/** Order 3 came in after order 2. */
const job = (orderId: string) => ({ orderId, createdAt: at(orderId) });
const task = (orderId: string, isMine = true): Task => ({
  id: `task-${orderId}`,
  orderId,
  externalOrderId: orderId,
  status: 'IN_PROGRESS',
  createdAt: '2026-12-27T09:00:00Z',
  isMine,
  items: [],
});
const names = (rows: { item: { orderId: string }; isGone: boolean }[]) =>
  rows.map(({ item, isGone }) => (isGone ? `${item.orderId} gone` : item.orderId));

describe('a list that stays still', () => {
  test('an order that is gone keeps its place, and new ones come at the end', () => {
    const before = continueRows([], [job('1'), job('2'), job('3')]);

    expect(names(continueRows(before, [job('0'), job('1'), job('3'), job('4')]))).toEqual([
      '1', '2 gone', '3', '0', '4',
    ]);
  });

  test('an order that comes back is waiting again, in the same place', () => {
    const before = continueRows(continueRows([], [job('1'), job('2')]), [job('2')]);

    expect(names(continueRows(before, [job('1'), job('2')]))).toEqual(['1', '2']);
  });

  test('an order that did not fit in the answer is not gone', () => {
    const before = continueRows([], [job('1'), job('2'), job('4')]);

    // There is room for two. Order 3 comes in between, so order 4 falls off.
    expect(names(continueRows(before, [job('1'), job('3')], Date.parse(at('3'))))).toEqual(['1', '2 gone', '4', '3']);
  });
});

describe('what is being picked', () => {
  const before = continuePicking(NO_PICKING, [task('1'), task('2'), task('3', false)]);

  test('mine and those of others are apart', () => {
    expect(names(before.mine)).toEqual(['1', '2']);
    expect(names(before.others)).toEqual(['3']);
  });

  test('starting the same order twice shows it once', () => {
    expect(names(withStarted(before, task('2')).mine)).toEqual(['2', '1']);
  });

  test('a finished order keeps its place', () => {
    expect(names(withFinished(before, task('1')).mine)).toEqual(['1 gone', '2']);
  });
});

test('only the last ones that are gone stay, and nothing that waits ever leaves', () => {
  const rows = ['1', '2', '3', '4', '5', '6', '7', '8'].map((id) => ({ item: task(id), isGone: id !== '7' && id !== '8' }));

  expect(names(withGone(rows, '7'))).toEqual(['3 gone', '4 gone', '5 gone', '6 gone', '7 gone', '8']);
});

describe('the page', () => {
  const jobs = ['1', '2', '3', '4'].map((id) => ({ item: { ...task(id), before: undefined }, isGone: id === '3' }));

  test('an order that is being picked is not in the waiting list too', () => {
    const { mine, waiting, others } = groupWork(jobs, continuePicking(NO_PICKING, [task('1'), task('2', false)]));

    expect(names(mine)).toEqual(['1']);
    expect(names(others)).toEqual(['2']);
    expect(names(waiting)).toEqual(['3 gone', '4']);
  });

  test('first comes what you are picking, then the oldest order that waits', () => {
    const picking = continuePicking(NO_PICKING, [task('1'), task('2', false)]);

    expect(firstOrder(groupWork(jobs, picking))).toBe('1');
    expect(firstOrder(groupWork(jobs, withFinished(picking, task('1'))))).toBe('4');
    expect(firstOrder(groupWork([], NO_PICKING))).toBeUndefined();
  });
});
