import { useLayoutEffect, useRef } from 'react';

// Can have the focus, but Tab skips it.
const ROW = '[tabindex="-1"]';

// Where the keyboard focus was last. A click somewhere else means the person has left it.
let lastFocused: Element | null = null;
document.addEventListener('focusin', ({ target }) => {
  if (target instanceof Element) lastFocused = target;
});
document.addEventListener('pointerdown', ({ target }) => {
  if (!(target instanceof Node && lastFocused?.contains(target))) lastFocused = null;
});

/**
 * Keeps the keyboard focus in this part of the page when the focused button or field disappears.
 * It goes to the row of the next one, or else to the part itself. Never to a button, because someone who is
 * just pressing Enter would press the wrong one.
 */
export function useKeepFocus<Part extends HTMLElement>() {
  const part = useRef<Part>(null);
  const places = useRef<Element[]>([]);

  // After every change, because anything can make a button disappear.
  useLayoutEffect(() => {
    const before = places.current;
    places.current = [...part.current!.querySelectorAll(`button, input, ${ROW}`)];
    const position = before.findIndex((place) => place === lastFocused);
    if (position < 0 || lastFocused!.isConnected || document.activeElement !== document.body) return;

    const next = before.slice(position).find((place) => place.isConnected);
    const place = next ?? places.current.at(-1) ?? part.current!;
    place.closest<HTMLElement>(ROW)!.focus({ preventScroll: true });
  });

  return { ref: part, tabIndex: -1 };
}
