import { changeQuery, goBackOr, useAddress } from '@/shared/address';
import { useMedia, WIDE } from '@/shared/useMedia';

const openOrderIn = (query: URLSearchParams) => query.get('order') || undefined;

/**
 * The order that someone has opened. It is in the address, so a reload or a link shows it too. On a small screen its
 * details cover the list, and the Back button closes them.
 */
export function useOpenOrder() {
  const { query } = useAddress();
  const isWide = useMedia(WIDE);

  return {
    openId: openOrderIn(query),
    isWide,
    open: (id: string) => changeQuery({ order: id }, { withBack: !isWide }),
    /** Does nothing when another order has been opened by now. */
    close: (id: string) => {
      if (openOrderIn(new URLSearchParams(location.search)) === id) goBackOr({ order: undefined });
    },
  };
}
