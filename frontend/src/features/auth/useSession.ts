import { useCallback, useState } from 'react';
import type { Session } from './api';

// Kept for this browser tab only, so a refresh does not log you out.
const STORAGE_KEY = 'session';

function savedSession(): Session | null {
  const saved = sessionStorage.getItem(STORAGE_KEY);
  return saved ? JSON.parse(saved) : null;
}

export function useSession() {
  const [session, setSession] = useState(savedSession);
  const [notice, setNotice] = useState('');

  const start = useCallback((newSession: Session) => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(newSession));
    setSession(newSession);
  }, []);

  const end = useCallback((reason = '') => {
    sessionStorage.removeItem(STORAGE_KEY);
    setNotice(reason);
    setSession(null);
  }, []);

  return { session, notice, start, end };
}
