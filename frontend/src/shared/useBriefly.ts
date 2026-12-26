import { useCallback, useEffect, useRef, useState } from 'react';

/** A value that disappears by itself, for messages like "Reserved". */
export function useBriefly<T>(milliseconds: number) {
  const [value, setValue] = useState<T | null>(null);
  const timer = useRef<number>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const show = useCallback(
    (newValue: T) => {
      clearTimeout(timer.current);
      setValue(newValue);
      timer.current = window.setTimeout(() => setValue(null), milliseconds);
    },
    [milliseconds],
  );

  return [value, show] as const;
}
