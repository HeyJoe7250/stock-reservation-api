import { type Session, requestAs } from '@/features/auth/api';

export type Product = { sku: string; name: string; totalQuantity: number; availableQuantity: number };

export type Reservation = {
  id: string;
  sku: string;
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

export type Stock = { products: Product[]; reservations: Reservation[] };

// Loaded together, so both change on screen at the same moment. The stock can still change between the two answers.
export async function getStock(session: Session, signal: AbortSignal): Promise<Stock> {
  const [products, reservations] = await Promise.all([
    requestAs(session, '/inventory', { signal }),
    requestAs(session, '/reservations', { signal }),
  ]);
  return { products: await products.json(), reservations: await reservations.json() };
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
