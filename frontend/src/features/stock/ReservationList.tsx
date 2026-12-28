import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { GhostRows } from '@/components/GhostRows';
import type { Session } from '@/features/auth/api';
import { useKeepFocus } from '@/shared/useKeepFocus';
import { useNow } from '@/shared/useNow';
import type { Reservation } from './api';
import { ReservationCard } from './ReservationCard';
import styles from './ReservationList.module.css';
import { byEnd } from './stock';

type Props = {
  session: Session;
  /** Undefined while it is loading. */
  reservations?: Reservation[];
  /** No releasing while the server is down. */
  isDown: boolean;
  onReleased: (message: string) => void;
  onGoToStock: () => void;
};

export function ReservationList({ session, reservations, isDown, onReleased, onGoToStock }: Props) {
  const now = useNow();
  // A released or expired reservation takes its button with it.
  const keepFocus = useKeepFocus<HTMLDivElement>();

  return (
    <div {...keepFocus} className={styles.list}>
      {reservations?.length === 0 ? (
        <EmptyState icon="clock" text="You have nothing reserved. Reserve a product to see it here.">
          <Button onClick={onGoToStock}>See the stock</Button>
        </EmptyState>
      ) : (
        <ul aria-label="Reservations">
          {!reservations && <GhostRows count={3} />}
          {reservations && byEnd(reservations).map((reservation) => (
            <ReservationCard
              key={reservation.id}
              session={session}
              reservation={reservation}
              now={now}
              isDown={isDown}
              onReleased={onReleased}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
