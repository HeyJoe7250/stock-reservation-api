import { formatDuration } from '@/shared/formatTime';
import { useNow } from '@/shared/useNow';
import type { OrderStatus } from './api';
import styles from './OrderFlow.module.css';
import { STATUS_NAMES, type StepCounts, STEPS } from './orders';
import looks from './stepLook.module.css';

type Props = {
  /** Undefined while they are loading. */
  counts?: StepCounts;
  chosen?: OrderStatus;
  /** Without the server, the old list is better than none. */
  isDown: boolean;
  onChoose: (step: OrderStatus) => void;
};

/** The way of an order through the warehouse, with how many are in each step. Choosing one shows only those. */
export function OrderFlow({ counts, chosen, isDown, onChoose }: Props) {
  const now = useNow();

  function about(step: OrderStatus) {
    const oldest = counts?.[step]?.oldest;
    if (!oldest) return counts ? 'none' : '';
    return step === 'SHIPPED' ? 'done' : `oldest ${formatDuration(now - Date.parse(oldest))}`;
  }

  return (
    <div role="group" aria-label="Step" className={styles.flow}>
      {STEPS.map((step) => (
        <button
          key={step}
          type="button"
          className={`${styles.step} ${looks[step]}`}
          aria-pressed={step === chosen}
          disabled={isDown}
          onClick={() => onChoose(step)}
        >
          <span className={styles.count}>{counts?.[step]?.count}</span>{' '}
          <span className={styles.name}>{STATUS_NAMES[step]} <span className={styles.oldest}>{about(step)}</span></span>
        </button>
      ))}
    </div>
  );
}
