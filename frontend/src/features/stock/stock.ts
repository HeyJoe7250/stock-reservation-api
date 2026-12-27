import type { Product, Reservation } from './api';

const LOW_STOCK = 2;

export const isLow = (product: Product) =>
  product.availableQuantity > 0 && product.availableQuantity <= LOW_STOCK;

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

type Filters = {
  search: string;
  lowOnly: boolean;
  /** Products that stay in the list, whatever the filters say. */
  keep: string[];
};

export function findProducts(products: Product[], { search, lowOnly, keep }: Filters) {
  const text = search.trim().toLowerCase();
  return products.filter(
    (product) =>
      keep.includes(product.sku) ||
      ((!lowOnly || isLow(product)) && `${product.name} ${product.sku}`.toLowerCase().includes(text)),
  );
}

/** Why the server refused, looking at the stock that is left now. */
export function explainRefusal(asked: number, available: number) {
  if (available === 0) {
    return 'Someone else reserved the last one just before you. You did not get it.';
  }
  return available < asked
    ? `Only ${available} left now. You asked for ${asked}, so nothing was reserved.`
    : 'The stock changed just now, so nothing was reserved. Try again.';
}
