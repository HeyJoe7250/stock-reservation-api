import { type Session, requestAs } from '@/features/auth/api';
import { type Page, toQuery } from '@/shared/paging';

export type OrderStatus = 'RESERVED' | 'PICKING' | 'PICKED' | 'PACKED' | 'SHIPPED' | 'CANCELLED';

export type OrderItem = { sku: string; name: string; quantity: number };

/** `by` is the username of the person or system. */
export type Change = { status: OrderStatus; at: string; by: string };

export type Order = {
  id: string;
  /** The number that people use, for example WEB-1001. */
  externalOrderId: string;
  status: OrderStatus;
  createdAt: string;
  items: OrderItem[];
  /** From the first step to the last one. */
  history: Change[];
};

type OrdersToGet = { status?: OrderStatus; newestFirst?: boolean; page?: number; size: number };

export async function getOrders(session: Session, wanted: OrdersToGet, signal?: AbortSignal): Promise<Page<Order>> {
  return (await requestAs(session, `/fulfillment/orders?${toQuery(wanted)}`, { signal })).json();
}

/** @param id can come from the address, so it can be anything */
export async function getOrder(session: Session, id: string, signal?: AbortSignal): Promise<Order> {
  return (await requestAs(session, `/fulfillment/orders/${encodeURIComponent(id)}`, { signal })).json();
}

/** Asking twice is safe: the server does a step only once. */
export async function changeOrder(session: Session, id: string, step: 'pack' | 'ship' | 'cancel'): Promise<Order> {
  return (await requestAs(session, `/fulfillment/orders/${id}/${step}`, { method: 'POST' })).json();
}
