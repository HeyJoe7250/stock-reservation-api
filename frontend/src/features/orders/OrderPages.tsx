import { Button } from '@/components/Button';
import styles from './OrderPages.module.css';
import { type OrderList, PAGE_SIZE } from './orders';

type Props = { list: OrderList; isDown: boolean; onGoTo: (page: number) => void };

export function OrderPages({ list: { orders, page, total, nextPage }, isDown, onGoTo }: Props) {
  if (total <= PAGE_SIZE) {
    return <div className={styles.pages}><p className="small muted">{total === 1 ? '1 order' : `${total} orders`}</p></div>;
  }
  const first = page * PAGE_SIZE + 1;
  return (
    <div className={styles.pages}>
      <p className="small muted">{first} to {first + orders.length - 1} of {total}</p>
      <Button look="secondary" disabled={isDown || page === 0} onClick={() => onGoTo(page - 1)}>Previous</Button>
      <Button look="secondary" disabled={isDown || nextPage === undefined} onClick={() => onGoTo(nextPage!)}>Next</Button>
    </div>
  );
}
