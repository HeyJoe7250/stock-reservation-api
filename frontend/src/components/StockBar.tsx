import styles from './StockBar.module.css';

// With more units than this, single parts are too thin to see, so each group is one piece.
const MAX_PARTS = 40;

type Props = {
  total: number;
  available: number;
  yours: number;
  /** How many of the available units you are about to take. */
  picked?: number;
};

/** The same width for every product, with one part for each unit. */
export function StockBar({ total, available, yours, picked = 0 }: Props) {
  const taken = total - available - yours;
  const groups = [
    { look: styles.yours, count: yours },
    { look: styles.picked, count: picked },
    { look: styles.available, count: available - picked },
    { look: styles.taken, count: taken },
  ].filter(({ count }) => count > 0);

  const joined = total > MAX_PARTS;
  const parts = joined
    ? groups.map(({ look, count }) => <i key={look} className={look} style={{ flexGrow: count }} />)
    : groups.flatMap(({ look, count }) => Array<string>(count).fill(look)).map((look, i) => <i key={i} className={look} />);

  return (
    <div
      className={`${styles.bar} ${joined ? styles.joined : ''}`}
      role="img"
      aria-label={`${available} available, ${yours} yours, ${taken} taken`}
    >
      {parts}
    </div>
  );
}

export function StockLegend() {
  return (
    <p className={styles.legend}>
      <span><i className={styles.yours} />Yours</span>
      <span><i className={styles.available} />Available</span>
      <span><i className={styles.taken} />Taken</span>
    </p>
  );
}
