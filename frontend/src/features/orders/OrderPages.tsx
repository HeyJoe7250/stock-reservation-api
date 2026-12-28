import { Pager } from '@/components/Pager';
import { type OrderList, PAGE_SIZE } from './orders';

type Props = { list: OrderList; isDown: boolean; onGoTo: (page: number) => void };

export function OrderPages({ list: { orders, page, total, nextPage }, isDown, onGoTo }: Props) {
  const isOnlyPage = total <= PAGE_SIZE;
  const first = page * PAGE_SIZE + 1;
  const text = isOnlyPage
    ? (total === 1 ? '1 order' : `${total} orders`)
    : `${first} to ${first + orders.length - 1} of ${total}`;
  return <Pager text={text} isOnlyPage={isOnlyPage} page={page} nextPage={nextPage} isDown={isDown} onGoTo={onGoTo} />;
}
