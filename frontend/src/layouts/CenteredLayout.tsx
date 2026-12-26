import type { ReactNode } from 'react';
import styles from './CenteredLayout.module.css';

/** One small white sheet in the middle of the page, for example to log in. */
export function CenteredLayout({ children }: { children: ReactNode }) {
  return (
    <main className={styles.page}>
      <h1>Stock Reservation</h1>
      <div className={styles.sheet}>{children}</div>
    </main>
  );
}
