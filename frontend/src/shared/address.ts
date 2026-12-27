import { useSyncExternalStore } from 'react';
import { scrollToTop } from './scrollToTop';

const CHANGED = 'address-changed';

/** The address remembers what you look at, so a reload, a link or the Back button shows the same thing. */
export function useAddress() {
  const address = useSyncExternalStore(onAddressChange, () => location.pathname + location.search);
  const { pathname, searchParams } = new URL(address, location.origin);
  return { path: pathname, query: searchParams };
}

function onAddressChange(listener: () => void) {
  window.addEventListener('popstate', listener);
  window.addEventListener(CHANGED, listener);
  return () => {
    window.removeEventListener('popstate', listener);
    window.removeEventListener(CHANGED, listener);
  };
}

export function goToPage(path: string) {
  history.pushState(null, '', path);
  window.dispatchEvent(new Event(CHANGED));
  scrollToTop();
}

type Values = Record<string, string | number | undefined>;

/** Changes the part after the "?" and leaves out what is empty. */
export function changeQuery(values: Values, { withBack = false } = {}) {
  const query = new URLSearchParams(location.search);
  for (const [name, value] of Object.entries(values)) {
    if (value) query.set(name, String(value));
    else query.delete(name);
  }
  const address = query.size > 0 ? `${location.pathname}?${query}` : location.pathname;
  if (withBack) history.pushState({ canGoBack: true }, '', address);
  else history.replaceState(history.state, '', address);
  window.dispatchEvent(new Event(CHANGED));
}

/** Undoes `changeQuery` with `withBack`. Someone who came from a link has nothing to go back to. */
export function goBackOr(change: Values) {
  if (history.state?.canGoBack) {
    // Going back takes a moment. Pressing twice must not go back twice.
    history.replaceState(null, '');
    history.back();
  } else {
    changeQuery(change);
  }
}
