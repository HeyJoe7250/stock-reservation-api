import type { ReactNode } from 'react';
import styles from './ColumnHeads.module.css';

/** The small grey line with column names above a list. */
export function ColumnHeads({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`${styles.heads} ${className}`}>{children}</div>;
}
