import { useState } from 'react';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { ServerNotice } from '@/components/ServerNotice';
import { Sheet } from '@/components/Sheet';
import type { Session } from '@/features/auth/api';
import type { OrderStatus } from '@/features/orders/api';
import { OrderDetails } from '@/features/orders/OrderDetails';
import { OrderFlow } from '@/features/orders/OrderFlow';
import { OrderList } from '@/features/orders/OrderList';
import { OrderPages } from '@/features/orders/OrderPages';
import { ALL_STATUSES, countOrders, hasLeft, NOT_SHIPPED } from '@/features/orders/orders';
import { OrderTools } from '@/features/orders/OrderTools';
import { StatusPill } from '@/features/orders/StatusPill';
import { useOpenOrder } from '@/features/orders/useOpenOrder';
import { useOrder, useOrders } from '@/features/orders/useOrders';
import { useStepCounts } from '@/features/orders/useStepCounts';
import { PageLayout } from '@/layouts/PageLayout';
import { SplitLayout } from '@/layouts/SplitLayout';
import { ORDERS } from '@/pages';
import { changeQuery, useAddress } from '@/shared/address';
import { readPage } from '@/shared/paging';
import { scrollToTop } from '@/shared/scrollToTop';
import { useBriefly } from '@/shared/useBriefly';

export function OrdersScreen({ session }: { session: Session }) {
  const { query } = useAddress();
  const status = ALL_STATUSES.find((name) => name === query.get('step'));
  // A new number starts a new list, also with the same filter.
  const [opened, setOpened] = useState(0);
  const { data: list, isDown, updatedAt, refresh } = useOrders(session, { status, page: readPage(query.get('page')) }, opened);
  const { data: counts } = useStepCounts(session, ALL_STATUSES);
  const [message, showMessage] = useBriefly<string>(4000);

  // On a wide screen there is always an order beside the list.
  const { openId, isWide, open, close } = useOpenOrder();
  const shownId = openId ?? (isWide ? list?.orders[0]?.id : undefined);
  const inList = list?.orders.find(({ id }) => id === shownId);
  // The list only follows the orders that are still in its step.
  const isFollowed = inList !== undefined && !hasLeft(inList, status);
  const { data: single, isDown: isMissing } = useOrder(session, shownId, list !== undefined && !isFollowed);
  const order = isFollowed ? inList : (single ?? inList);

  function show(step?: OrderStatus, page = 0) {
    changeQuery({ step, page: page > 0 ? page + 1 : undefined });
    setOpened(opened + 1);
    scrollToTop();
  }

  const notShipped = countOrders(counts, NOT_SHIPPED);

  return (
    <PageLayout
      title={ORDERS.name}
      line={notShipped === undefined ? undefined : `${notShipped === 1 ? '1 order is' : `${notShipped} orders are`} not shipped yet.`}
      notice={isDown && <ServerNotice updatedAt={updatedAt} onRetry={refresh} />}
      message={list ? message : 'Loading orders'}
    >
      <OrderFlow counts={counts} chosen={status} isDown={isDown} onChoose={show} />
      <SplitLayout
        side={
          <Sheet
            title={order?.externalOrderId ?? (openId && 'Order')}
            subtitle={order && <StatusPill status={order.status} />}
            isOpen={openId !== undefined}
            onClose={() => openId && close(openId)}
          >
            {order && <OrderDetails session={session} order={order} isDown={isDown} onMessage={showMessage} />}
            {list && !order && (!shownId || isMissing) && <EmptyState icon="receipt" text="No order to show." />}
          </Sheet>
        }
      >
        <OrderTools counts={counts} status={status} hasNew={list?.hasNew ?? false} isDown={isDown} onChoose={show} />
        <OrderList list={list} status={status} openId={shownId} onOpen={open} />
        {list && list.orders.length > 0 && (
          <OrderPages list={list} isDown={isDown} onGoTo={(page) => show(status, page)} />
        )}
        {list?.orders.length === 0 && (
          <EmptyState
            icon="receipt"
            text={status ? 'No order is in this step.' : 'No orders yet. Orders from the shop appear here.'}
          >
            {status && <Button look="secondary" disabled={isDown} onClick={() => show()}>Show all orders</Button>}
          </EmptyState>
        )}
      </SplitLayout>
    </PageLayout>
  );
}
