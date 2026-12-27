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
 * It goes to its own row, or to the row of the next one, or else to the part itself. Never to a button, because
 * someone who is just pressing Enter would press the wrong one.
 */
export function useKeepFocus<Part extends HTMLElement>() {
  const part = useRef<Part>(null);
  const places = useRef<{ place: Element; row: HTMLElement }[]>([]);

  // After every change, because anything can make a button disappear.
  useLayoutEffect(() => {
    const before = places.current;
    places.current = [...part.current!.querySelectorAll(`button, input, ${ROW}`)].map((place) => ({
      place,
      row: place.closest<HTMLElement>(ROW)!,
    }));
    const position = before.findIndex(({ place }) => place === lastFocused);
    if (position < 0 || lastFocused!.isConnected || document.activeElement !== document.body) return;

    const near = before.slice(position).find(({ row }) => row.isConnected) ?? places.current.at(-1);
    // Nothing is left here, for example after the last question: then what is around it.
    const around = part.current!.hasChildNodes() ? part.current : part.current!.parentElement!.closest<HTMLElement>(ROW);
    (near?.row ?? around)?.focus({ preventScroll: true });
  });

  return { ref: part, tabIndex: -1 };
}
