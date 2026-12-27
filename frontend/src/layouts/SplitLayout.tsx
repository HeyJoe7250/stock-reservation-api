import type { ReactNode } from 'react';
import styles from './SplitLayout.module.css';

/** A list, and beside it a Sheet with the details of what is chosen in the list. */
export function SplitLayout({ side, children }: { side: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.split}>
      <div>{children}</div>
      <div className={styles.side}>{side}</div>
    </div>
  );
}
