import { formatDuration } from '@/shared/formatTime';
import styles from './TimeRing.module.css';

const MINUTE = 60_000;
const SOON = 3 * MINUTE;
// More parts than this are too thin to see.
const MAX_PARTS = 30;

type Props = { from: number; until: number; now: number };

/** The time that is left, with one part of the ring for each minute, like the bar with one part for each unit. */
export function TimeRing({ from, until, now }: Props) {
  const left = Math.max(0, until - now);
  const parts = Math.min(MAX_PARTS, Math.max(1, Math.round((until - from) / MINUTE)));
  const partsLeft = Math.min(parts, Math.ceil((left / (until - from)) * parts));
  const [number, ...unit] = formatDuration(left).split(' ');
  const circle = { cx: 36, cy: 36, r: 32, pathLength: parts * 10 };

  return (
    <div className={left < SOON ? `${styles.ring} ${styles.soon}` : styles.ring}>
      <svg viewBox="0 0 72 72" aria-hidden="true">
        <circle {...circle} strokeDasharray="8 2" />
        {/* Dashes for the time that is left, and then one gap that is longer than the ring. */}
        <circle {...circle} className={styles.left} strokeDasharray={`${'8 2 '.repeat(partsLeft)}0 ${parts * 20}`} />
      </svg>
      <p>
        <strong>{number}</strong>
        <span>{unit.join(' ')}<span className="sr-only"> left</span></span>
      </p>
    </div>
  );
}
