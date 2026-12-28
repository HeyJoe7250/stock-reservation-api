import { expect, test } from 'vitest';
import type { Order } from './api';
import { continueList } from './orders';

const order = (id: string): Order => ({
  id, externalOrderId: id, status: 'RESERVED', createdAt: '2026-12-27T10:00:00Z', items: [], history: [],
});

test('the first orders appear at once in an empty list, because nothing can move', () => {
  const empty = { orders: [], page: 0, total: 0, hasNew: false };
  const list = continueList([], empty, { items: [order('1')], page: 0, totalPages: 1, totalItems: 1 });

  expect(list).toMatchObject({ orders: [{ id: '1' }], total: 1, hasNew: false });
});
