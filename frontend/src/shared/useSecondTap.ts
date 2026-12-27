import { type MouseEvent, useCallback, useLayoutEffect, useRef } from 'react';

const SECOND_TAP_MS = 1000;

/**
 * After a tap, the next button can appear right under the same finger. A second tap must not press that one too.
 * This happens by itself when the same thing gets another state, so also when an answer was lost and the change is seen
 * later. Call `ignore` when something else takes its place. Put `guard` on the part around the buttons.
 */
export function useSecondTap(id?: string, state?: string) {
  const ignoreUntil = useRef(0);
  const before = useRef({ id, state });
  const ignore = useCallback(() => { ignoreUntil.current = Date.now() + SECOND_TAP_MS; }, []);

  useLayoutEffect(() => {
    if (before.current.id === id && before.current.state !== state) ignore();
    before.current = { id, state };
  }, [id, state, ignore]);

  return {
    ignore,
    guard: {
      onClickCapture: (event: MouseEvent) => {
        if (Date.now() < ignoreUntil.current) event.stopPropagation();
      },
    },
  };
}
