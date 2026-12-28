import { SideMenu } from '@/components/SideMenu';
import type { Session } from '@/features/auth/api';
import { useReservations } from '@/features/stock/useReservations';
import { RESERVATIONS, STOCK } from '@/pages';

export function CustomerMenu({ session, current }: { session: Session; current: string }) {
  const { data: reservations } = useReservations(session);
  return (
    <SideMenu
      current={current}
      items={[
        STOCK,
        { ...RESERVATIONS, count: reservations?.length, counted: 'held', isYours: true },
      ]}
    />
  );
}
