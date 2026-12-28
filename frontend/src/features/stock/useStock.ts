import { useQueryClient } from '@tanstack/react-query';
import type { Session } from '@/features/auth/api';
import type { Page } from '@/shared/paging';
import { useLiveQuery } from '@/shared/useLiveQuery';
import { getProduct, getProducts, getReservations, type Product, type Reservation } from './api';
import { PAGE_SIZE, type ProductFilter, STOCK } from './stock';

/** What the page shows. While the next one is loading, `filter` is still the one before. */
export type Stock = { filter: ProductFilter; products: Page<Product>; reservations: Reservation[] };

/** Products that stay in the list, also when the filter does not find them. It can change while a page is loading. */
export type Keep = { readonly current: ReadonlySet<string> };

/** One page of products and your reservations. They are loaded together, so both change on screen at the same moment. */
export function useStock(session: Session, filter: ProductFilter, keep: Keep) {
  const queryKey = [...STOCK, 'products', filter];
  const client = useQueryClient();
  return useLiveQuery({
    queryKey,
    queryFn: async ({ signal }): Promise<Stock> => {
      const shownPage = client.getQueryData<Stock>(queryKey)?.products.page;
      const [products, reservations] = await Promise.all([
        loadPage(session, filter, shownPage, keep, signal),
        getReservations(session, signal),
      ]);
      return { filter, products: await addKept(session, products, keep, signal), reservations };
    },
    keepLast: true,
    // A page that is opened again must not show the stock of before.
    gcTime: 0,
  });
}

/** @param shownPage the page that is on screen already */
async function loadPage(
  session: Session, { search, lowOnly, page }: ProductFilter, shownPage: number | undefined, keep: Keep, signal: AbortSignal,
): Promise<Page<Product>> {
  const getPage = (number: number) =>
    getProducts(session, { search, lowStock: lowOnly, page: number, size: PAGE_SIZE }, signal);
  const latest = await getPage(page);
  // An old link can point to a page that is gone. But reserving the only product on a page must not open another one.
  const showsKept = shownPage === page && keep.current.size > 0;
  const isGone = latest.items.length === 0 && latest.totalPages > 0 && !showsKept;
  return isGone ? getPage(latest.totalPages - 1) : latest;
}

/** Looks at `keep` as late as possible, because someone can reserve a product until the new page is there. */
async function addKept(session: Session, found: Page<Product>, keep: Keep, signal: AbortSignal): Promise<Page<Product>> {
  const missing = [...keep.current].filter((sku) => found.items.every((product) => product.sku !== sku));
  if (missing.length === 0) {
    return found;
  }
  const kept = await Promise.all(missing.map((sku) => getProduct(session, sku, signal)));
  const items = [...found.items, ...kept].toSorted((a, b) => (a.sku < b.sku ? -1 : 1));
  // Someone may have reserved another one since.
  return addKept(session, { ...found, items }, keep, signal);
}

export function useLowStockCount(session: Session) {
  return useLiveQuery({
    queryKey: [...STOCK, 'low-count'],
    queryFn: async ({ signal }) => (await getProducts(session, { lowStock: true, size: 1 }, signal)).totalItems,
  });
}
