import { http, HttpResponse } from 'msw/http';
import type { Product, Reservation } from '../features/stock/api';

type NewReservation = Pick<Reservation, 'sku' | 'quantity'>;

const status = (code: number) => new HttpResponse(null, { status: code });
const userOf = (request: Request) => request.headers.get('Authorization')?.replace('Bearer ', '') ?? '';

/** Answers the app's requests like the real API and Keycloak do. Passwords are the same as the username. */
export class FakeApi {
  products: Product[] = [
    { sku: 'SKU-001', name: 'Mechanical keyboard', totalQuantity: 5, availableQuantity: 5 },
    { sku: 'SKU-002', name: 'Wireless mouse', totalQuantity: 25, availableQuantity: 25 },
    { sku: 'SKU-003', name: 'Limited edition monitor', totalQuantity: 1, availableQuantity: 1 },
  ];
  isDown = false;
  loginsExpired = false;
  private reservations: (Reservation & { owner: string })[] = [];
  private nextId = 1;

  // The order matters: a handler that returns nothing passes the request on to the next one.
  readonly handlers = [
    http.all('*', () => {
      if (this.isDown) return HttpResponse.error();
    }),

    http.post('/realms/stock/protocol/openid-connect/token', async ({ request }) => {
      const form = await request.formData();
      const username = form.get('username');
      return form.get('password') === username ? HttpResponse.json({ access_token: username }) : status(400);
    }),

    http.all('*', ({ request }) => {
      if (!userOf(request) || this.loginsExpired) return status(401);
    }),

    http.get('/inventory', () => HttpResponse.json(this.products)),

    http.get('/reservations', ({ request }) =>
      HttpResponse.json(this.reservations.filter(({ owner }) => owner === userOf(request))),
    ),

    http.post('/reservations', async ({ request }) => {
      const { sku, quantity } = (await request.json()) as NewReservation;
      return status(this.reserveAs(userOf(request), sku, quantity) ? 201 : 409);
    }),

    http.delete('/reservations/:id', ({ request, params }) =>
      status(this.releaseAs(userOf(request), String(params.id)) ? 204 : 404),
    ),
  ];

  /** What another user does at the same moment. Returns false when there is not enough stock. */
  reserveAs(owner: string, sku: string, quantity: number) {
    const product = this.find(sku);
    if (product.availableQuantity < quantity) {
      return false;
    }
    product.availableQuantity -= quantity;
    const id = `reservation-${this.nextId++}`;
    this.reservations.unshift({ id, sku, quantity, createdAt: new Date().toISOString(), owner });
    return true;
  }

  private releaseAs(owner: string, id: string) {
    const reservation = this.reservations.find((r) => r.id === id && r.owner === owner);
    if (!reservation) {
      return false;
    }
    this.reservations = this.reservations.filter((r) => r !== reservation);
    this.find(reservation.sku).availableQuantity += reservation.quantity;
    return true;
  }

  private find(sku: string) {
    return this.products.find((product) => product.sku === sku)!;
  }
}
