import { useState } from 'react';
import { useOpenOrder } from '@/features/orders/useOpenOrder';
import { findOrder, firstOrder, type Work } from './work';

/** The order in the panel: the one that someone has opened, or else the first one to do. */
export function useChosenOrder(work?: Work) {
  const { openId, isWide, open, close } = useOpenOrder();
  // It stays the same when the list changes, so nobody presses the button of another order.
  const [firstId, setFirstId] = useState<string>();

  const chosen = work && (findOrder(work, openId) ?? findOrder(work, firstId));
  const next = work && firstOrder(work);
  if (!chosen && next) setFirstId(next);
  const chosenId = chosen?.row.item.orderId;

  return {
    chosen,
    chosenId,
    /** On a small screen, only an order that someone has opened covers the list. */
    isOpen: openId !== undefined && openId === chosenId,
    /** The one that is marked in the list. */
    markedId: isWide ? chosenId : openId,
    open,
    close,
    /** The first order to do now takes its place, unless someone has opened another one by now. */
    leave: (orderId: string) => {
      setFirstId(undefined);
      close(orderId);
    },
  };
}
