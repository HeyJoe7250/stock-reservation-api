import { http, HttpResponse } from 'msw/http';
import type { Change, Order, OrderItem, OrderStatus } from '@/features/orders/api';
import type { Task } from '@/features/work/api';

type StoredTask = { id: string; order: Order; status: Task['status']; worker?: string };

const SHOP = 'service-account-web-shop';
const TASK_STATUS: Record<OrderStatus, Task['status']> = {
  RESERVED: 'PENDING',
  PICKING: 'IN_PROGRESS',
  PICKED: 'COMPLETED',
  PACKED: 'COMPLETED',
  SHIPPED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
};

const STEPS = ['pack', 'ship', 'cancel'] as const;

type Step = (typeof STEPS)[number];

const BEFORE: Record<Step, OrderStatus> = { pack: 'PICKED', ship: 'PACKED', cancel: 'RESERVED' };
const AFTER: Record<Step, OrderStatus> = { pack: 'PACKED', ship: 'SHIPPED', cancel: 'CANCELLED' };

/** Orders and picking tasks, with the same rules as the real API. */
export class FakeWarehouse {
  /** Does the work as usual, but the answer never arrives. */
  losesAnswers = false;
  private orders: Order[] = [];
  private tasks: StoredTask[] = [];
  private lastTime = Date.now() - 60 * 60_000;

  constructor(private readonly userOf: (request: Request) => string) {}

  readonly handlers = [
    http.get('/fulfillment/orders', ({ request }) => {
      const { searchParams } = new URL(request.url);
      const status = searchParams.get('status');
      const found = this.orders.filter((order) => !status || order.status === status);
      return HttpResponse.json(pageOf(searchParams.get('newestFirst') === 'true' ? found.toReversed() : found, searchParams));
    }),

    http.get('/fulfillment/orders/:id', ({ params }) => {
      const order = this.orders.find(({ id }) => id === params.id);
      return order ? HttpResponse.json(order) : new HttpResponse(null, { status: 404 });
    }),

    http.post('/fulfillment/orders/:id/:step', ({ request, params }) => {
      const order = this.orders.find(({ id }) => id === params.id)!;
      const step = STEPS.find((name) => name === params.step)!;
      const isDone = this.move(order, step, this.userOf(request));
      if (this.losesAnswers) return HttpResponse.error();
      return isDone ? HttpResponse.json(order) : new HttpResponse(null, { status: 409 });
    }),

    http.get('/picking/tasks', ({ request }) => {
      const { searchParams } = new URL(request.url);
      const tasks = this.tasks
        .filter(({ status }) => status === searchParams.get('status'))
        .map((task) => asSeenBy(this.userOf(request), task));
      return HttpResponse.json(pageOf(tasks, searchParams));
    }),

    http.post('/picking/tasks/:id/:step', ({ request, params }) => {
      const { order } = this.tasks.find(({ id }) => id === params.id)!;
      const username = this.userOf(request);
      const isDone =
        params.step === 'start' ? this.start(order.externalOrderId, username) : this.finish(order.externalOrderId, username);
      if (this.losesAnswers) return HttpResponse.error();
      return isDone
        ? HttpResponse.json(asSeenBy(username, this.taskOf(order.externalOrderId)))
        : new HttpResponse(null, { status: 409 });
    }),
  ];

  /** Adds an order that has come as far as this step. Every order comes a minute after the one before it. */
  add(externalOrderId: string, status: OrderStatus = 'RESERVED', { worker = 'noah', items = MOUSE } = {}) {
    const steps: OrderStatus[] =
      status === 'CANCELLED' ? ['RESERVED', status] : LINE.slice(0, LINE.indexOf(status) + 1);
    this.lastTime += 60_000;
    const createdAt = new Date(this.lastTime).toISOString();
    const history = steps.map((step, i): Change => ({ status: step, at: createdAt, by: i === 0 ? SHOP : worker }));
    const order: Order = { id: `order-${externalOrderId}`, externalOrderId, status, createdAt, items, history };
    this.orders.push(order);
    this.tasks.push({
      id: `task-${externalOrderId}`,
      order,
      status: TASK_STATUS[status],
      worker: history.some((change) => change.status === 'PICKING') ? worker : undefined,
    });
  }

  /** What someone does. Also for another person at the same moment. */
  start(number: string, username: string) {
    const task = this.taskOf(number);
    if (task.status === 'IN_PROGRESS') return task.worker === username;
    if (task.status !== 'PENDING') return false;
    task.worker = username;
    this.change(task.order, 'PICKING', username);
    return true;
  }

  finish(number: string, username: string) {
    const task = this.taskOf(number);
    if (task.status === 'COMPLETED') return true;
    if (task.status !== 'IN_PROGRESS' || (task.worker !== username && !username.startsWith('sam'))) return false;
    this.change(task.order, 'PICKED', username);
    return true;
  }

  pack = (number: string, username: string) => this.move(this.taskOf(number).order, 'pack', username);

  cancel = (number: string, username: string) => this.move(this.taskOf(number).order, 'cancel', username);

  private move(order: Order, step: Step, username: string) {
    if (order.history.some(({ status }) => status === AFTER[step])) return true;
    if (order.status !== BEFORE[step]) return false;
    this.change(order, AFTER[step], username);
    return true;
  }

  private change(order: Order, status: OrderStatus, by: string) {
    order.status = status;
    order.history.push({ status, at: new Date().toISOString(), by });
    this.taskOf(order.externalOrderId).status = TASK_STATUS[status];
  }

  private taskOf(number: string) {
    return this.tasks.find(({ order }) => order.externalOrderId === number)!;
  }
}

const LINE: OrderStatus[] = ['RESERVED', 'PICKING', 'PICKED', 'PACKED', 'SHIPPED'];

const MOUSE: OrderItem[] = [{ sku: 'SKU-002', name: 'Wireless mouse', quantity: 2 }];

const asSeenBy = (username: string, { id, order, status, worker }: StoredTask): Task => ({
  id,
  orderId: order.id,
  externalOrderId: order.externalOrderId,
  status,
  createdAt: order.createdAt,
  worker,
  isMine: worker === username,
  items: order.items,
});

export function pageOf<Item>(items: Item[], query: URLSearchParams) {
  const page = Number(query.get('page') ?? 0);
  const size = Number(query.get('size') ?? 20);
  return {
    items: items.slice(page * size, (page + 1) * size),
    page,
    totalPages: Math.ceil(items.length / size),
    totalItems: items.length,
  };
}
