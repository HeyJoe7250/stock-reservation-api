import { ListRow } from '@/components/ListRow';
import { OpenButton } from '@/components/OpenButton';
import { nameItems } from '@/features/orders/orders';
import type { Job, Row } from './work';
import styles from './WorkLine.module.css';

type Props = {
  row: Row<Pick<Job, 'orderId' | 'externalOrderId' | 'items'>>;
  /** At the right: how long it waits, who has it or what happened. */
  end: string;
  isOpen: boolean;
  onOpen: (orderId: string) => void;
};

/** One order. Its products and its button are in the panel. */
export function WorkLine({ row: { item, isGone }, end, isOpen, onOpen }: Props) {
  return (
    <ListRow className={isGone ? `${styles.columns} ${styles.gone}` : styles.columns}>
      <h3><OpenButton text={item.externalOrderId} isOpen={isOpen} onOpen={() => onOpen(item.orderId)} /></h3>
      <p className={styles.items}>{nameItems(item)}</p>
      <p className="small muted">{end}</p>
    </ListRow>
  );
}
