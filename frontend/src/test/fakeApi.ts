import { http, HttpResponse } from 'msw/http';
import { readToken } from '@/features/auth/token';
import type { NewReservation, Product, Reservation } from '@/features/stock/api';
import { FakeWarehouse, pageOf } from './fakeWarehouse';

const HOLD_FOR_MS = 15 * 60_000;

const status = (code: number) => new HttpResponse(null, { status: code });

/** Everyone else is a customer. */
const ROLES: Record<string, string> = { wendy: 'warehouse-worker', sam: 'warehouse-supervisor' };

/** Has the same shape as a real one, but no signature. */
const tokenFor = (username: string) =>
  `.${btoa(JSON.stringify({ preferred_username: username, roles: [ROLES[username] ?? 'customer'] }))}.`;

const withLowStock = (product: Omit<Product, 'lowStock'>): Product => ({
  ...product,
  lowStock: product.availableQuantity === 1 || product.availableQuantity === 2,
});

const userOf = (request: Request) => {
  const token = request.headers.get('Authorization')?.replace('Bearer ', '');
  return token ? readToken(token).username : '';
};

/** Answers the app's requests like the real API and Keycloak do. Passwords are the same as the username. */
export class FakeApi {
  products: Omit<Product, 'lowStock'>[] = [
    { sku: 'SKU-001', name: 'Mechanical keyboard', totalQuantity: 5, availableQuantity: 5 },
    { sku: 'SKU-002', name: 'Wireless mouse', totalQuantity: 25, availableQuantity: 25 },
    { sku: 'SKU-003', name: 'Limited edition monitor', totalQuantity: 1, availableQuantity: 1 },
  ];
  readonly warehouse = new FakeWarehouse(userOf);
  isDown = false;
  loginsExpired = false;
  /** Reserves as usual, but the first answer for each request never arrives. */
  losesAnswers = false;
  private reservations: (Reservation & { owner: string })[] = [];
  private byKey = new Map<string, Reservation>();
  private nextId = 1;

  // The order matters: a handler that returns nothing passes the request on to the next one.
  readonly handlers = [
    http.all('*', () => (this.isDown ? HttpResponse.error() : undefined)),

    http.post('/realms/stock/protocol/openid-connect/token', async ({ request }) => {
      const form = new URLSearchParams(await request.text());
      const username = form.get('username')!.toLowerCase();
      return form.get('password') === username ? HttpResponse.json({ access_token: tokenFor(username) }) : status(400);
    }),

    http.all('*', ({ request }) => (!userOf(request) || this.loginsExpired ? status(401) : undefined)),

    http.get('/inventory', ({ request }) => {
      const query = new URL(request.url).searchParams;
      const words = (query.get('search') ?? '').toLowerCase().split(/[\s,]+/);
      const found = this.products
        .map(withLowStock)
        .filter(({ sku, name }) => words.every((word) => `${name} ${sku}`.toLowerCase().includes(word)))
        .filter(({ lowStock }) => lowStock || query.get('lowStock') !== 'true');
      return HttpResponse.json(pageOf(found, query));
    }),

    http.get('/inventory/:sku', ({ params }) => HttpResponse.json(withLowStock(this.find(String(params.sku))))),

    http.get('/reservations', ({ request }) =>
      HttpResponse.json(this.reservationsOf(userOf(request))),
    ),

    http.post<never, Omit<NewReservation, 'key'>>('/reservations', async ({ request }) => {
      const { sku, quantity } = await request.json();
      const key = request.headers.get('Idempotency-Key') ?? '';
      const earlier = this.byKey.get(key);
      const reservation = earlier ?? this.reserveAs(userOf(request), sku, quantity);
      if (reservation) this.byKey.set(key, reservation);
      if (this.losesAnswers && !earlier) return HttpResponse.error();
      return reservation ? HttpResponse.json(reservation, { status: 201 }) : status(409);
    }),

    http.delete('/reservations/:id', ({ request, params }) =>
      status(this.releaseAs(userOf(request), String(params.id)) ? 204 : 404),
    ),

    ...this.warehouse.handlers,
  ];

  /** What another user does at the same moment. Returns null when there is not enough stock. */
  reserveAs(owner: string, sku: string, quantity: number) {
    const product = this.find(sku);
    if (product.availableQuantity < quantity) {
      return null;
    }
    product.availableQuantity -= quantity;
    const id = `reservation-${this.nextId++}`;
    const reservation: Reservation & { owner: string } = {
      id,
      sku,
      name: product.name,
      quantity,
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + HOLD_FOR_MS).toISOString(),
      owner,
    };
    this.reservations.unshift(reservation);
    return reservation;
  }

  reservationsOf = (owner: string) => this.reservations.filter((r) => r.owner === owner && r.status === 'ACTIVE');

  private releaseAs(owner: string, id: string) {
    const reservation = this.reservations.find((r) => r.id === id && r.owner === owner);
    if (!reservation) {
      return false;
    }
    this.end(reservation, 'RELEASED');
    return true;
  }

  /** What someone does in another window. */
  releaseAllOf(owner: string) {
    this.reservations.filter((r) => r.owner === owner).forEach((reservation) => this.end(reservation, 'RELEASED'));
  }

  /** What the server does by itself when the time is over. */
  expireAll() {
    this.products.forEach(({ sku }) => this.expire(sku));
  }

  expire(sku: string) {
    this.reservations.filter((r) => r.sku === sku).forEach((reservation) => this.end(reservation, 'EXPIRED'));
  }

  private end(reservation: Reservation, reason: 'RELEASED' | 'EXPIRED') {
    if (reservation.status === 'ACTIVE') {
      reservation.status = reason;
      this.find(reservation.sku).availableQuantity += reservation.quantity;
    }
  }

  private find(sku: string) {
    return this.products.find((product) => product.sku === sku)!;
  }
}
