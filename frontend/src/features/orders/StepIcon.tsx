import { Icon, type IconName } from '@/components/Icon';
import type { OrderStatus } from './api';

const ICONS: Record<OrderStatus, IconName> = {
  RESERVED: 'clock',
  PICKING: 'cart',
  PICKED: 'check',
  PACKED: 'box',
  SHIPPED: 'truck',
  CANCELLED: 'cross',
};

export function StepIcon({ status }: { status: OrderStatus }) {
  return <Icon name={ICONS[status]} size={16} />;
}
