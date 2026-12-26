import type { Product, Reservation } from './api';

const LOW_STOCK = 2;

export const isLow = (product: Product) =>
  product.availableQuantity > 0 && product.availableQuantity <= LOW_STOCK;

export const units = (count: number) => (count === 1 ? '1 unit' : `${count} units`);

export const totalUnits = (reservations: Reservation[]) =>
  reservations.reduce((sum, { quantity }) => sum + quantity, 0);

export const yourUnits = (reservations: Reservation[], sku: string) =>
  totalUnits(reservations.filter((reservation) => reservation.sku === sku));

type Filters = {
  search: string;
  lowOnly: boolean;
  /** Products that stay in the list even when they are no longer low. */
  keep: string[];
};

export function findProducts(products: Product[], { search, lowOnly, keep }: Filters) {
  const text = search.trim().toLowerCase();
  return products.filter(
    (product) =>
      (!lowOnly || isLow(product) || keep.includes(product.sku)) &&
      `${product.name} ${product.sku}`.toLowerCase().includes(text),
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
