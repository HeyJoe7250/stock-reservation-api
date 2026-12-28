import { useCallback, useRef } from 'react';
import { changeQuery, useAddress } from '@/shared/address';
import { readPage } from '@/shared/paging';
import { scrollToTop } from '@/shared/scrollToTop';
import { useTyping } from '@/shared/useTyping';
import { MAX_SEARCH, type ProductFilter } from './stock';
import { useUnanswered } from './useReservations';

/** Which products to show. The address remembers it, so a reload or a link shows the same ones. */
export function useProductFilter() {
  const { query } = useAddress();
  const filter: ProductFilter = {
    search: (query.get('search') ?? '').slice(0, MAX_SEARCH),
    lowOnly: query.get('show') === 'low',
    page: readPage(query.get('page')),
  };
  /** The search field can be a moment ahead of the filter. */
  const [searchText, typeSearch] = useTyping(filter.search, (search) => change({ search }));
  // Products you reserved stay in the list until you change it, although they may not match any more.
  // Those without an answer stay even then.
  const getUnanswered = useUnanswered();
  const keep = useRef(new Set(getUnanswered()));

  /** Uses what is being typed too, so nothing changes again a moment later. */
  function change({ search = searchText, lowOnly = filter.lowOnly, page = 0 }: Partial<ProductFilter>) {
    typeSearch(null);
    keep.current = new Set(getUnanswered());
    changeQuery({ search, show: lowOnly ? 'low' : undefined, page: page > 0 ? page + 1 : undefined });
  }

  function goTo(page: number) {
    // Another search starts at its own first page.
    change({ page: searchText === filter.search ? page : 0 });
    scrollToTop();
  }

  const keepInList = useCallback((sku: string) => void keep.current.add(sku), []);

  return { filter, searchText, typeSearch, keep, change, goTo, keepInList };
}
