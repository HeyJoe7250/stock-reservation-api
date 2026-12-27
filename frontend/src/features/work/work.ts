import type { Change, OrderItem } from '@/features/orders/api';
import { STATUS_NAMES } from '@/features/orders/orders';
import { formatClock } from '@/shared/formatTime';
import { personName } from '@/shared/personName';
import type { Task } from './api';

export type Kind = 'pick' | 'pack' | 'ship';

type Texts = {
  /** Above the orders that wait. */
  title: string;
  button: string;
  waiting: string;
  /** What to do when someone else was faster. */
  ifLost: string;
  /** For an order that has left the list. */
  gone: string;
  empty: string;
};

export const TEXTS: Record<Kind, Texts> = {
  pick: {
    title: 'Waiting to be picked',
    button: 'Start picking',
    waiting: 'Starting',
    ifLost: 'Take another one.',
    gone: 'No longer waiting',
    empty: 'Nothing to pick. New orders appear here.',
  },
  pack: {
    title: 'Waiting to be packed',
    button: 'Mark as packed',
    waiting: 'Saving',
    ifLost: 'It is packed now.',
    gone: 'Packed',
    empty: 'Nothing to pack. Picked orders appear here.',
  },
  ship: {
    title: 'Waiting to be shipped',
    button: 'Mark as shipped',
    waiting: 'Saving',
    ifLost: 'It is shipped now.',
    gone: 'Shipped',
    empty: 'Nothing to ship. Packed orders appear here.',
  },
};

/** One order that waits to be picked, packed or shipped. */
export type Job = {
  orderId: string;
  externalOrderId: string;
  /** Only for picking. */
  taskId?: string;
  /** When the order came in. */
  createdAt: string;
  /** Who did the step before this one. Missing when nobody has touched the order. */
  before?: Change;
  items: OrderItem[];
};

/* ---------- Lists that stay still ---------- */

/** `isGone`: it no longer waits, but it keeps its place. */
export type Row<Item> = { item: Item; isGone: boolean };

/**
 * While a list is open, no row leaves or moves, so nobody presses the button of the wrong order. New ones come at
 * the end.
 * @param knownUntil an answer has room for the oldest ones only. Those after this time can still be waiting.
 */
export function continueRows<Item extends { orderId: string; createdAt: string }>(
  before: Row<Item>[],
  latest: Item[],
  knownUntil = Infinity,
): Row<Item>[] {
  const waiting = new Map(latest.map((item) => [item.orderId, item]));
  const known = before.map(({ item, isGone }) => {
    const now = waiting.get(item.orderId);
    waiting.delete(item.orderId);
    return { item: now ?? item, isGone: !now && (isGone || Date.parse(item.createdAt) < knownUntil) };
  });
  return [...known, ...[...waiting.values()].map((item) => ({ item, isGone: false }))];
}

/** What you did just now stays in sight. More than this would only be in the way. */
const MAX_GONE = 5;

/** It keeps its place. Only now, when someone has just finished something, older ones that are gone leave the list. */
export function withGone<Item extends { orderId: string }>(rows: Row<Item>[], orderId: string): Row<Item>[] {
  const now = rows.map((row) => (row.item.orderId === orderId ? { ...row, isGone: true } : row));
  const tooOld = now.filter(({ isGone, item }) => isGone && item.orderId !== orderId).slice(0, 1 - MAX_GONE);
  return now.filter((row) => !tooOld.includes(row));
}

/** The orders that are being picked now. */
export type Picking = { mine: Row<Task>[]; others: Row<Task>[] };

export const NO_PICKING: Picking = { mine: [], others: [] };

export const continuePicking = ({ mine, others }: Picking, latest: Task[]): Picking => ({
  mine: continueRows(mine, latest.filter(({ isMine }) => isMine)),
  others: continueRows(others, latest.filter(({ isMine }) => !isMine)),
});

/** The new order comes first. */
export const withStarted = ({ mine, others }: Picking, task: Task): Picking => ({
  mine: [{ item: task, isGone: false }, ...mine.filter(({ item }) => item.orderId !== task.orderId)],
  others,
});

export const withFinished = ({ mine, others }: Picking, { orderId }: Task): Picking => ({
  mine: withGone(mine, orderId),
  others: withGone(others, orderId),
});

/* ---------- The page ---------- */

/** Everything on the page. */
export type Work = Picking & { waiting: Row<Job>[] };

/** An order is on the page once: what someone picks does not wait any more. */
export function groupWork(jobs: Row<Job>[], picking: Picking): Work {
  const picked = new Set([...picking.mine, ...picking.others].map(({ item }) => item.orderId));
  return { ...picking, waiting: jobs.filter(({ item }) => !picked.has(item.orderId)) };
}

/** An order, and where on the page it is. */
export type Found = { group: 'waiting'; row: Row<Job> } | { group: 'mine' | 'others'; row: Row<Task> };

export function findOrder({ mine, waiting, others }: Work, orderId?: string): Found | undefined {
  const find = <Item extends { orderId: string }>(rows: Row<Item>[]) => rows.find(({ item }) => item.orderId === orderId);
  const job = find(waiting);
  if (job) return { group: 'waiting', row: job };
  const own = find(mine);
  if (own) return { group: 'mine', row: own };
  const other = find(others);
  return other && { group: 'others', row: other };
}

/** What to do now: finish what you are picking, or else take the order that waits longest. */
export const firstOrder = ({ mine, waiting }: Work) =>
  [...mine, ...waiting].find(({ isGone }) => !isGone)?.item.orderId;

/** What happened with an order so far, in one line. */
export function describeOrder(kind: Kind, found: Found) {
  if (found.group === 'waiting') {
    if (found.row.isGone) return TEXTS[kind].gone;
    const { before, createdAt } = found.row.item;
    return before
      ? `${STATUS_NAMES[before.status]} by ${personName(before.by)}, ${formatClock(before.at)}`
      : `Ordered ${formatClock(createdAt)}`;
  }
  if (found.row.isGone) return 'Picked, ready to pack';
  return found.group === 'mine'
    ? 'You are picking this order'
    : `${personName(found.row.item.worker ?? '')} is picking this order`;
}
