import { Button } from '@/components/Button';
import { Switch } from '@/components/Switch';
import type { OrderStatus } from './api';
import { ALL_STATUSES, countOrders, isOldestFirst, type StepCounts } from './orders';
import styles from './OrderTools.module.css';

type Props = {
  counts?: StepCounts;
  /** Undefined shows every order. */
  status?: OrderStatus;
  hasNew: boolean;
  isDown: boolean;
  onChoose: (status?: OrderStatus) => void;
};

/** Above the list: every order or the cancelled ones, and in which order they are. */
export function OrderTools({ counts, status, hasNew, isDown, onChoose }: Props) {
  return (
    <div className={styles.tools}>
      <Switch
        label="Show"
        disabled={isDown}
        options={[
          { name: 'all', text: 'All orders', count: countOrders(counts, ALL_STATUSES) },
          { name: 'cancelled', text: 'Cancelled', count: counts?.CANCELLED?.count },
        ]}
        chosen={status === undefined ? 'all' : status === 'CANCELLED' ? 'cancelled' : undefined}
        onChoose={(name) => onChoose(name === 'cancelled' ? 'CANCELLED' : undefined)}
      />
      {hasNew ? (
        <Button className={styles.new} disabled={isDown} onClick={() => onChoose(status)}>Show new orders</Button>
      ) : (
        <p className="small muted">{isOldestFirst(status) ? 'Oldest first' : 'Newest first'}</p>
      )}
    </div>
  );
}
