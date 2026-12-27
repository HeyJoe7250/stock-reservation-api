import { useEffect, useState } from 'react';

/** The time, once a second, for texts like "for 4 min". */
export function useNow() {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  return now;
}
