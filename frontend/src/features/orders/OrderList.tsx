import { GhostRows } from '@/components/GhostRows';
import { useKeepFocus } from '@/shared/useKeepFocus';
import { useNow } from '@/shared/useNow';
import type { OrderStatus } from './api';
import { OrderRow } from './OrderRow';
import { hasLeft, type OrderList as List } from './orders';

type Props = {
  /** Undefined while it is loading. */
  list?: List;
  /** The step that the list is about, if it is about one. */
  status?: OrderStatus;
  openId?: string;
  onOpen: (id: string) => void;
};

export function OrderList({ list, status, openId, onOpen }: Props) {
  const now = useNow();
  const keepFocus = useKeepFocus<HTMLDivElement>();

  return (
    <div {...keepFocus}>
      <ul aria-label="Orders">
        {!list && <GhostRows count={8} />}
        {list?.orders.map((order) => (
          <OrderRow
            key={order.id}
            order={order}
            now={now}
            isGone={hasLeft(order, status)}
            isOpen={order.id === openId}
            onOpen={onOpen}
          />
        ))}
      </ul>
    </div>
  );
}
