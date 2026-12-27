import type { ReactNode } from 'react';
import styles from './ListRow.module.css';

type Props = {
  /** Its columns. */
  className: string;
  children: ReactNode;
};

/** A row that opens its details. It needs an OpenButton inside, and shows by itself when that one is open. */
export function ListRow({ className, children }: Props) {
  return <li tabIndex={-1} className={`${styles.row} ${className}`}>{children}</li>;
}
