import styles from './GhostRows.module.css';

/** Grey shapes in place of a list that is still loading. */
export function GhostRows({ count }: { count: number }) {
  return Array.from({ length: count }, (_, i) => <li key={i} className={styles.ghost} aria-hidden="true" />);
}
