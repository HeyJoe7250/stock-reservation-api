import { type Session, requestAs } from '@/features/auth/api';
import { type Page, toQuery } from '@/shared/paging';

export type Product = {
  sku: string;
  name: string;
  totalQuantity: number;
  availableQuantity: number;
  /** Almost sold out. */
  lowStock: boolean;
};

export type Reservation = {
  id: string;
  sku: string;
  /** The name of the product. */
  name: string;
  quantity: number;
  status: 'ACTIVE' | 'RELEASED' | 'EXPIRED';
  createdAt: string;
  /** Then the units go back by themselves. Missing when it never expires. */
  expiresAt?: string;
};

export type NewReservation = {
  sku: string;
  quantity: number;
  /** The server reserves only once for each key, however often the request is sent. */
  key: string;
};

type ProductsToGet = { search?: string; lowStock?: boolean; page?: number; size: number };

export async function getProducts(session: Session, wanted: ProductsToGet, signal: AbortSignal): Promise<Page<Product>> {
  return (await requestAs(session, `/inventory?${toQuery(wanted)}`, { signal })).json();
}

export async function getProduct(session: Session, sku: string, signal: AbortSignal): Promise<Product> {
  return (await requestAs(session, `/inventory/${encodeURIComponent(sku)}`, { signal })).json();
}

/** Your own active reservations. */
export async function getReservations(session: Session, signal: AbortSignal): Promise<Reservation[]> {
  return (await requestAs(session, '/reservations', { signal })).json();
}

export async function reserve(session: Session, { sku, quantity, key }: NewReservation): Promise<Reservation> {
  const response = await requestAs(session, '/reservations', {
    method: 'POST',
    body: JSON.stringify({ sku, quantity }),
    headers: { 'Idempotency-Key': key },
  });
  return response.json();
}

export async function release(session: Session, id: string): Promise<void> {
  await requestAs(session, `/reservations/${id}`, { method: 'DELETE' });
}
