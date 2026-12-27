import { describe, expect, test } from 'vitest';
import type { Order } from './api';
import { continueList, readPage } from './orders';

const order = (id: string): Order => ({
  id, externalOrderId: id, status: 'RESERVED', createdAt: '2026-12-27T10:00:00Z', items: [], history: [],
});

describe('the page in the address', () => {
  test.each([
    [null, 0], ['1', 0], ['3', 2], ['2.7', 1], ['0', 0], ['-4', 0], ['x', 0], ['9999999', 1_000_000], ['Infinity', 1_000_000],
  ])('%s is page %i', (text, page) => {
    expect(readPage(text)).toBe(page);
  });
});

test('the first orders appear at once in an empty list, because nothing can move', () => {
  const empty = { orders: [], page: 0, total: 0, hasNew: false };
  const list = continueList([], empty, { items: [order('1')], page: 0, totalPages: 1, totalItems: 1 });

  expect(list).toMatchObject({ orders: [{ id: '1' }], total: 1, hasNew: false });
});
