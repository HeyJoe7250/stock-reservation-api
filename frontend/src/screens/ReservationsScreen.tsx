import { ServerNotice } from '@/components/ServerNotice';
import type { Session } from '@/features/auth/api';
import { ReservationList } from '@/features/stock/ReservationList';
import { byEnd } from '@/features/stock/stock';
import { useReservations } from '@/features/stock/useReservations';
import { PageLayout } from '@/layouts/PageLayout';
import { RESERVATIONS, STOCK } from '@/pages';
import { goToPage } from '@/shared/address';
import { formatTime } from '@/shared/formatTime';
import { useBriefly } from '@/shared/useBriefly';

export function ReservationsScreen({ session }: { session: Session }) {
  const { data: reservations, isDown, updatedAt, refresh } = useReservations(session);
  const [message, showMessage] = useBriefly<string>(4000);
  const firstEnd = reservations && byEnd(reservations)[0]?.expiresAt;

  return (
    <PageLayout
      title={RESERVATIONS.name}
      line={firstEnd && `The first units go back into stock ${formatTime(firstEnd)}.`}
      notice={isDown && <ServerNotice updatedAt={updatedAt} onRetry={refresh} />}
      message={reservations ? message : 'Loading reservations'}
    >
      <ReservationList
        session={session}
        reservations={reservations}
        isDown={isDown}
        onReleased={showMessage}
        onGoToStock={() => goToPage(STOCK.path)}
      />
    </PageLayout>
  );
}
