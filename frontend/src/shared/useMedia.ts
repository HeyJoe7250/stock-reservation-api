import { useCallback, useSyncExternalStore } from 'react';

/** From this width on, the side part is beside the list. Below it, it opens on top of the list. */
export const WIDE = '(min-width: 1280px)';

export function useMedia(query: string) {
  const subscribe = useCallback(
    (listener: () => void) => {
      const media = matchMedia(query);
      media.addEventListener('change', listener);
      return () => media.removeEventListener('change', listener);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches);
}
