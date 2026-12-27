import styles from './Brand.module.css';
import { Icon } from './Icon';

/** The logo: a small pile of boxes. `iconOnly` still tells the name to people who hear the page. */
export function Brand({ iconOnly = false }: { iconOnly?: boolean }) {
  return (
    <span className={styles.brand}>
      <span className={styles.mark}>
        <Icon name="logo" size={18} />
      </span>
      <span className={iconOnly ? 'sr-only' : undefined}>Stock Reservation</span>
    </span>
  );
}
