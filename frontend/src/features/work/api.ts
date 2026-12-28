import { type Session, requestAs } from '@/features/auth/api';
import type { OrderItem } from '@/features/orders/api';
import type { Page } from '@/shared/paging';

/** The picking of one order. `createdAt` is when the order came in. */
export type Task = {
  id: string;
  orderId: string;
  externalOrderId: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
  /** Who started it. Missing while nobody has. */
  worker?: string;
  isMine: boolean;
  items: OrderItem[];
};

export async function getTasks(
  session: Session,
  { status, size, page = 0 }: { status: Task['status']; size: number; page?: number },
  signal: AbortSignal,
): Promise<Page<Task>> {
  return (await requestAs(session, `/picking/tasks?status=${status}&size=${size}&page=${page}`, { signal })).json();
}

/** Asking twice is safe: the server does it only once. Someone else's task gives a conflict. */
export async function changeTask(session: Session, id: string, step: 'start' | 'complete'): Promise<Task> {
  return (await requestAs(session, `/picking/tasks/${id}/${step}`, { method: 'POST' })).json();
}
