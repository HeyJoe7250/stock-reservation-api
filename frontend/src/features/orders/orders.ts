import { formatClock } from '@/shared/formatTime';
import { personName } from '@/shared/personName';
import type { Change, Order, OrderStatus, Page } from './api';

export const STEPS = ['RESERVED', 'PICKING', 'PICKED', 'PACKED', 'SHIPPED'] as const satisfies OrderStatus[];

export const STATUS_NAMES: Record<OrderStatus, string> = {
  RESERVED: 'Reserved',
  PICKING: 'Picking',
  PICKED: 'Picked',
  PACKED: 'Packed',
  SHIPPED: 'Shipped',
  CANCELLED: 'Cancelled',
};

export const isOver = ({ status }: Pick<Order, 'status'>) => status === 'SHIPPED' || status === 'CANCELLED';

export const lastChange = ({ history }: Order) => history.at(-1)!;

export const changeTo = ({ history }: Order, status: OrderStatus): Change | undefined =>
  history.find((change) => change.status === status);

/** The first product, and how many more there are. */
export const nameItems = ({ items }: Pick<Order, 'items'>) =>
  items.length > 1 ? `${items[0].name} + ${items.length - 1} more` : (items[0]?.name ?? '');

export const countUnits = ({ items }: Order) => items.reduce((sum, { quantity }) => sum + quantity, 0);

/** Why an order can no longer be cancelled, or who cancelled it. */
export function explainChange(order: Order) {
  const { status, by, at } = order.history[1];
  return status === 'CANCELLED'
    ? `${personName(by)} cancelled this order at ${formatClock(at)}.`
    : `${personName(by)} started picking at ${formatClock(at)}. The order is not cancelled.`;
}

/* ---------- How many are in each step ---------- */

/** `oldest` is when the order came in that is in this step and waits longest. */
export type StepCounts = Partial<Record<OrderStatus, { count: number; oldest?: string }>>;

/** Undefined while they are loading. */
export function countOrders(counts: StepCounts | undefined, steps: readonly OrderStatus[]) {
  return counts && steps.reduce((sum, step) => sum + (counts[step]?.count ?? 0), 0);
}

export const ALL_STATUSES = [...STEPS, 'CANCELLED'] as const satisfies OrderStatus[];

export const NOT_SHIPPED = STEPS.filter((step) => step !== 'SHIPPED');

/* ---------- The list ---------- */

export const PAGE_SIZE = 20;

/** Undefined means every order. */
export type Filter = { status?: OrderStatus; page: number };

// More than the server accepts.
const LAST_PAGE = 1_000_000;

/** The page in the address, which people can change to anything. There it starts at 1, and here at 0. */
export function readPage(text: string | null) {
  const page = Math.trunc(Number(text)) - 1;
  return page > 0 ? Math.min(page, LAST_PAGE) : 0;
}

/** Work that still has to be done starts with the order that waits longest. */
export const isOldestFirst = (status?: OrderStatus) => status !== undefined && !isOver({ status });

/** An order that went on to the next step while you were looking. */
export const hasLeft = (order: Order, status?: OrderStatus) => status !== undefined && order.status !== status;

export type OrderList = {
  orders: Order[];
  page: number;
  total: number;
  /** Where the orders after these are. Undefined on the last page. */
  nextPage?: number;
  /** New orders do not push the list down. A button shows them. */
  hasNew: boolean;
};

/**
 * When orders leave, later ones move up to an earlier page. Then the next page would skip them.
 * @param shown what is on this page, from oldest to newest
 */
function nextPage(shown: Order[], page: number, latest: Page<Order>) {
  const fresh = latest.items.filter(({ id }) => !shown.some((order) => order.id === id));
  const newestSeen = Date.parse(shown.at(-1)?.createdAt ?? '');
  const hasMovedFar = page > 0 && latest.totalItems > 0 && !(Date.parse(latest.items[0]?.createdAt) <= newestSeen);
  // So many have left that the ones after these can be on any earlier page.
  if (hasMovedFar) return 0;
  return shown.length + fresh.length > PAGE_SIZE ? page : pageAfter(latest);
}

export const pageAfter = ({ page, totalPages }: Page<Order>) => (page + 1 < totalPages ? page + 1 : undefined);

/**
 * No order leaves the list or moves while you look at it, so nobody opens the wrong one.
 * @param shown what is on the screen, already brought up to date
 */
export function continueList(shown: Order[], before: OrderList, latest: Page<Order>, status?: OrderStatus): OrderList {
  const fresh = latest.items.filter(({ id }) => !shown.some((order) => order.id === id));
  if (shown.length === 0 && before.page === 0) {
    // Nothing is on the screen that could move.
    return { ...before, orders: fresh, total: latest.totalItems, nextPage: pageAfter(latest) };
  }
  if (!isOldestFirst(status)) {
    return { ...before, orders: shown, hasNew: before.page === 0 && fresh.length > 0, nextPage: pageAfter(latest) };
  }
  const left = shown.filter((order) => hasLeft(order, status)).length;
  const orders = [...shown, ...fresh.slice(0, PAGE_SIZE - shown.length)];
  return {
    ...before,
    orders,
    total: Math.max(latest.totalItems + left, before.page * PAGE_SIZE + orders.length),
    nextPage: nextPage(shown, before.page, latest),
  };
}
