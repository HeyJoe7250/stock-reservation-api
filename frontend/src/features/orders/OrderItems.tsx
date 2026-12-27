import type { OrderItem } from './api';
import styles from './OrderItems.module.css';

/** The products of an order. */
export function OrderItems({ items }: { items: OrderItem[] }) {
  return (
    <ul aria-label="Products" className={styles.items}>
      {items.map(({ sku, name, quantity }) => (
        <li key={sku}>
          <p>{name}<span className="small muted">{sku}</span></p>
          <strong>{quantity}<span className="sr-only"> {quantity === 1 ? 'unit' : 'units'}</span></strong>
        </li>
      ))}
    </ul>
  );
}
