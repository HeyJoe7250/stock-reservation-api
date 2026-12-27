import { Face } from '@/components/Face';
import { Icon } from '@/components/Icon';
import { ListRow } from '@/components/ListRow';
import { OpenButton } from '@/components/OpenButton';
import { formatClock, formatDuration } from '@/shared/formatTime';
import { personName } from '@/shared/personName';
import type { Order } from './api';
import styles from './OrderRow.module.css';
import { isOver, lastChange, nameItems } from './orders';
import { StatusPill } from './StatusPill';

type Props = {
  order: Order;
  now: number;
  /** It went on to another step while you were looking. */
  isGone: boolean;
  isOpen: boolean;
  onOpen: (id: string) => void;
};

export function OrderRow({ order, now, isGone, isOpen, onOpen }: Props) {
  const { id, externalOrderId, status, createdAt } = order;
  const { by, at } = lastChange(order);
  const name = personName(by);

  return (
    <ListRow className={isGone ? `${styles.columns} ${styles.gone}` : styles.columns}>
      <div>
        <h3><OpenButton text={externalOrderId} isOpen={isOpen} onOpen={() => onOpen(id)} /></h3>
        <p className="small muted">{formatClock(createdAt)}</p>
      </div>
      <p className={styles.items}>{nameItems(order)}</p>
      <div className={styles.state}>
        <StatusPill status={status} />
        <p className={`${styles.since} small muted`}>
          {isOver(order) ? formatClock(at) : `for ${formatDuration(now - Date.parse(at))}`}
        </p>
      </div>
      <p className={styles.by}><Face name={name} />{name}</p>
      <Icon name="next" size={16} className={styles.arrow} />
    </ListRow>
  );
}
