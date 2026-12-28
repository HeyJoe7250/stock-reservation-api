import { Pager } from '@/components/Pager';
import { type Page, pageAfter } from '@/shared/paging';
import type { Product } from './api';
import { PAGE_SIZE } from './stock';

type Props = {
  products: Page<Product>;
  isDown: boolean;
  /** Another page or search is on its way. */
  isWaiting: boolean;
  onGoTo: (page: number) => void;
};

/** Counts what the server found. A product that only stays in view because you are reserving it is extra. */
export function ProductPages({ products, onGoTo, ...rest }: Props) {
  const { page, totalPages, totalItems: total } = products;
  const isOnlyPage = page === 0 && totalPages <= 1;
  const first = page * PAGE_SIZE + 1;
  // The last page can become empty while you are there.
  const text = isOnlyPage || first > total
    ? (total === 1 ? '1 product' : `${total} products`)
    : `${first} to ${Math.min((page + 1) * PAGE_SIZE, total)} of ${total}`;
  return (
    <Pager text={text} isOnlyPage={isOnlyPage} page={page} nextPage={pageAfter(products)} onGoTo={onGoTo} {...rest} />
  );
}
