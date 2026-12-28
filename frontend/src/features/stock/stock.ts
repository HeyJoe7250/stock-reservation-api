import type { Product, Reservation } from './api';

/** Everything about stock and reservations. Refresh it after a change. */
export const STOCK = ['stock'];

/** Fills whole rows with 2, 3, 4 or 6 products beside each other. */
export const PAGE_SIZE = 24;

/** The server accepts no longer text. */
export const MAX_SEARCH = 100;

export type ProductFilter = { search: string; lowOnly: boolean; page: number };

export const isSameFilter = (a: ProductFilter, b: ProductFilter) =>
  a.search === b.search && a.lowOnly === b.lowOnly && a.page === b.page;

export const units = (count: number) => (count === 1 ? '1 unit' : `${count} units`);

const totalUnits = (reservations: Reservation[]) =>
  reservations.reduce((sum, { quantity }) => sum + quantity, 0);

/** Never more than the units that are not available, even when a reservation ended while the page was loading. */
export function yourUnits(reservations: Reservation[], { sku, totalQuantity, availableQuantity }: Product) {
  const reserved = totalUnits(reservations.filter((reservation) => reservation.sku === sku));
  return Math.min(reserved, totalQuantity - availableQuantity);
}

/** The one that ends first comes first. Those that never end come last. */
export const byEnd = (reservations: Reservation[]) =>
  reservations.toSorted((a, b) => endOf(a) - endOf(b));

const endOf = ({ expiresAt }: Reservation) => (expiresAt ? Date.parse(expiresAt) : Infinity);

/** Why the server refused, looking at the stock that is left now. */
export function explainRefusal(asked: number, available: number) {
  if (available === 0) {
    return 'Someone else reserved the last one just before you. You did not get it.';
  }
  return available < asked
    ? `Only ${available} left now. You asked for ${asked}, so nothing was reserved.`
    : 'The stock changed just now, so nothing was reserved. Try again.';
}
