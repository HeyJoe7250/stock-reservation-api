import { useEffect, useEffectEvent, useState } from 'react';

const PAUSE_MS = 250;

/** Text in a field that is only used after a short pause, not after every letter. Setting null drops what is typed. */
export function useTyping(value: string, onPause: (text: string) => void) {
  // Null when nobody is typing. Then the field follows the value.
  const [typed, setTyped] = useState<string | null>(null);
  const [before, setBefore] = useState(value);
  // Something else changed the value, for example the Back button. That wins.
  if (value !== before) {
    setBefore(value);
    setTyped(null);
  }

  const pause = useEffectEvent((text: string) => {
    setTyped(null);
    if (text !== value) onPause(text);
  });

  useEffect(() => {
    const timer = typed === null ? undefined : setTimeout(() => pause(typed), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [typed]);

  return [typed ?? value, setTyped] as const;
}
