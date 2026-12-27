import type { ReactNode } from 'react';
import styles from './Problem.module.css';

/** Something that went differently than someone expected, in the place where they are looking. */
export function Problem({ children }: { children: ReactNode }) {
  return <p role="alert" className={styles.problem}>{children}</p>;
}
