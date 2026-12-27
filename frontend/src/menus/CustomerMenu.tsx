import { SideMenu } from '@/components/SideMenu';
import type { Session } from '@/features/auth/api';
import { useStock } from '@/features/stock/useStock';
import { RESERVATIONS, STOCK } from '@/pages';

export function CustomerMenu({ session, current }: { session: Session; current: string }) {
  const { stock } = useStock(session);
  return (
    <SideMenu
      current={current}
      items={[
        STOCK,
        { ...RESERVATIONS, count: stock?.reservations.length, counted: 'held', isYours: true },
      ]}
    />
  );
}
