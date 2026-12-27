import { formatDay, formatExactTime } from '@/shared/formatTime';
import { personName } from '@/shared/personName';
import type { Order } from './api';
import styles from './OrderHistory.module.css';
import { STATUS_NAMES, STEPS } from './orders';
import { StepIcon } from './StepIcon';
import looks from './stepLook.module.css';

/** What happened, and the steps that are still to come. */
export function OrderHistory({ order: { status, history } }: { order: Order }) {
  const toCome = status === 'CANCELLED' ? [] : STEPS.slice(history.length);
  return (
    <>
      <h3>History</h3>
      <ol className={styles.history}>
        {history.map((change, i) => (
          <li key={change.status} className={looks[change.status]}>
            <span className={styles.icon}><StepIcon status={change.status} /></span>
            <div>
              <h4>{STATUS_NAMES[change.status]}</h4>
              <p className="small muted">{personName(change.by)}</p>
            </div>
            <div className={styles.time}>
              <p>{formatExactTime(change.at)}</p>
              {(i === 0 || formatDay(change.at) !== formatDay(history[i - 1].at)) && (
                <p className="small muted">{formatDay(change.at)}</p>
              )}
            </div>
          </li>
        ))}
        {toCome.map((step) => (
          <li key={step} className={styles.toCome}>
            <span className={styles.icon}><StepIcon status={step} /></span>
            <p>{STATUS_NAMES[step]}<span className="sr-only">, not yet</span></p>
          </li>
        ))}
      </ol>
    </>
  );
}
