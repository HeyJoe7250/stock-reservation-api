import type { OrderStatus } from './api';
import { STATUS_NAMES } from './orders';
import styles from './StatusPill.module.css';
import { StepIcon } from './StepIcon';
import looks from './stepLook.module.css';

export function StatusPill({ status }: { status: OrderStatus }) {
  return <p className={`${styles.pill} ${looks[status]}`}><StepIcon status={status} />{STATUS_NAMES[status]}</p>;
}
