import { type MenuItem, SideMenu } from '@/components/SideMenu';
import type { Session } from '@/features/auth/api';
import { readToken } from '@/features/auth/token';
import { ALL_STATUSES, countOrders, NOT_SHIPPED } from '@/features/orders/orders';
import { useStepCounts } from '@/features/orders/useStepCounts';
import { useTasksWaiting } from '@/features/work/useWork';
import { ORDERS, PACK, PICK, SHIP } from '@/pages';

const WAITING = ['PICKED', 'PACKED'] as const;

/** For workers, and for supervisors, who also see every order. */
export function WarehouseMenu({ session, current }: { session: Session; current: string }) {
  const isSupervisor = readToken(session.token).role === 'Supervisor';
  const { data: counts } = useStepCounts(session, isSupervisor ? ALL_STATUSES : WAITING);
  const { data: toPick } = useTasksWaiting(session);

  const items: MenuItem[] = [
    { ...PICK, count: toPick, counted: 'waiting' },
    { ...PACK, count: counts?.PICKED?.count, counted: 'waiting' },
    { ...SHIP, count: counts?.PACKED?.count, counted: 'waiting' },
  ];
  if (isSupervisor) {
    items.push({ ...ORDERS, count: countOrders(counts, NOT_SHIPPED), counted: 'not shipped yet', isApart: true });
  }
  return <SideMenu current={current} items={items} />;
}
