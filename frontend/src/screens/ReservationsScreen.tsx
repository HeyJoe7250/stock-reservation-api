import { ServerNotice } from '@/components/ServerNotice';
import type { Session } from '@/features/auth/api';
import { ReservationList } from '@/features/stock/ReservationList';
import { byEnd } from '@/features/stock/stock';
import { useStock } from '@/features/stock/useStock';
import { PageLayout } from '@/layouts/PageLayout';
import { RESERVATIONS, STOCK } from '@/pages';
import { goToPage } from '@/shared/address';
import { formatTime } from '@/shared/formatTime';
import { useBriefly } from '@/shared/useBriefly';

export function ReservationsScreen({ session }: { session: Session }) {
  const { stock, isDown, updatedAt, refresh } = useStock(session);
  const [message, showMessage] = useBriefly<string>(4000);
  const firstEnd = stock && byEnd(stock.reservations)[0]?.expiresAt;

  return (
    <PageLayout
      title={RESERVATIONS.name}
      line={firstEnd && `The first units go back into stock ${formatTime(firstEnd)}.`}
      notice={isDown && <ServerNotice updatedAt={updatedAt} onRetry={refresh} />}
      message={stock ? message : 'Loading reservations'}
    >
      <ReservationList
        session={session}
        stock={stock}
        isDown={isDown}
        onReleased={showMessage}
        onGoToStock={() => goToPage(STOCK.path)}
      />
    </PageLayout>
  );
}
