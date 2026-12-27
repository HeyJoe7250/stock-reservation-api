import type { Session } from '@/features/auth/api';
import { useLiveQuery } from '@/shared/useLiveQuery';
import { getOrders, type OrderStatus } from './api';
import type { StepCounts } from './orders';
import { ORDERS } from './useOrders';

/** How many orders are in each of these steps, and since when the oldest one waits. */
export function useStepCounts(session: Session, steps: readonly OrderStatus[]) {
  return useLiveQuery({
    queryKey: [...ORDERS, 'counts', steps],
    queryFn: async ({ signal }): Promise<StepCounts> =>
      Object.fromEntries(
        await Promise.all(
          steps.map(async (status) => {
            const { items, totalItems } = await getOrders(session, { status, size: 1 }, signal);
            return [status, { count: totalItems, oldest: items[0]?.createdAt }] as const;
          }),
        ),
      ),
  });
}
