import { request } from '../../shared/http';
import type { Session } from '../auth/api';

export type Product = { sku: string; name: string; totalQuantity: number; availableQuantity: number };

export type Reservation = { id: string; sku: string; quantity: number; createdAt: string };

export type Stock = { products: Product[]; reservations: Reservation[] };

function send(session: Session, path: string, init?: RequestInit) {
  return request(path, {
    ...init,
    headers: { Authorization: `Bearer ${session.token}`, 'Content-Type': 'application/json' },
  });
}

// Loaded together, so the products and your reservations always match on screen.
export async function getStock(session: Session, signal: AbortSignal): Promise<Stock> {
  const [products, reservations] = await Promise.all([
    send(session, '/inventory', { signal }),
    send(session, '/reservations', { signal }),
  ]);
  return { products: await products.json(), reservations: await reservations.json() };
}

export async function reserve(session: Session, sku: string, quantity: number): Promise<void> {
  await send(session, '/reservations', { method: 'POST', body: JSON.stringify({ sku, quantity }) });
}

export async function release(session: Session, id: string): Promise<void> {
  await send(session, `/reservations/${id}`, { method: 'DELETE' });
}
