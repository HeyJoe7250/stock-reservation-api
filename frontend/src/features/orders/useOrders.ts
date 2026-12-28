import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Session } from '@/features/auth/api';
import { pageAfter } from '@/shared/paging';
import { useLiveQuery } from '@/shared/useLiveQuery';
import { changeOrder, getOrder, getOrders, type Order } from './api';
import {
  continueList, type Filter, hasLeft, isOldestFirst, isOver, type OrderList, PAGE_SIZE,
} from './orders';

/** Everything about orders. Refresh it after a change. */
export const ORDERS = ['orders'];

/** @param opened a new number starts a new list, also with the same filter */
export function useOrders(session: Session, filter: Filter, opened: number) {
  const queryKey = [...ORDERS, 'list', filter, opened];
  const client = useQueryClient();
  return useLiveQuery({
    queryKey,
    queryFn: ({ signal }) => loadOrders(session, filter, client.getQueryData<OrderList>(queryKey), signal),
    // A list that is opened again starts from the beginning.
    gcTime: 0,
  });
}

async function loadOrders(session: Session, filter: Filter, before: OrderList | undefined, signal: AbortSignal) {
  const { status, page } = filter;
  const wanted = { status, newestFirst: !isOldestFirst(status), size: PAGE_SIZE };
  const latest = await getOrders(session, { ...wanted, page: before?.page ?? page }, signal);
  if (before) {
    const shown = await Promise.all(before.orders.map((order) => update(session, order, latest.items, filter, signal)));
    return continueList(shown, before, latest, status);
  }
  // An old link can point to a page that is gone.
  const isPastTheEnd = latest.items.length === 0 && latest.totalPages > 0;
  const found = isPastTheEnd
    ? await getOrders(session, { ...wanted, page: latest.totalPages - 1 }, signal)
    : latest;
  return {
    orders: found.items,
    page: found.page,
    total: found.totalItems,
    nextPage: pageAfter(found),
    hasNew: false,
  };
}

/** An order that is not on this page any more is asked for by itself, unless it cannot change in this list. */
async function update(session: Session, order: Order, latest: Order[], { status }: Filter, signal: AbortSignal) {
  const isFinal = isOver(order) || hasLeft(order, status);
  return latest.find(({ id }) => id === order.id) ?? (isFinal ? order : await getOrder(session, order.id, signal));
}

/** For an order that is not in the list, for example from a link. */
export function useOrder(session: Session, id: string | undefined, enabled: boolean) {
  return useLiveQuery({
    queryKey: [...ORDERS, 'one', id],
    queryFn: ({ signal }) => getOrder(session, id!, signal),
    enabled: enabled && id !== undefined,
  });
}

/** Stays pending until the list is up to date too, also when it fails. */
export function useCancelOrder(session: Session) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => changeOrder(session, id, 'cancel'),
    onSettled: () => client.invalidateQueries({ queryKey: ORDERS }),
  });
}
