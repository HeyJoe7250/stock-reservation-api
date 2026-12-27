import type { Session } from '@/features/auth/api';
import type { Order } from './api';
import { CancelOrder } from './CancelOrder';
import { OrderHistory } from './OrderHistory';
import { OrderItems } from './OrderItems';

type Props = { session: Session; order: Order; isDown: boolean; onMessage: (message: string) => void };

export function OrderDetails({ session, order, isDown, onMessage }: Props) {
  return (
    <>
      <OrderItems items={order.items} />
      <OrderHistory order={order} />
      <CancelOrder key={order.id} session={session} order={order} isDown={isDown} onMessage={onMessage} />
    </>
  );
}
