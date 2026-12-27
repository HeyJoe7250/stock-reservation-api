import { Button } from '@/components/Button';
import type { Session } from '@/features/auth/api';
import { formatClock, formatTime } from '@/shared/formatTime';
import type { Reservation } from './api';
import styles from './ReservationCard.module.css';
import { units } from './stock';
import { TimeRing } from './TimeRing';
import { useRelease } from './useStock';

type Props = {
  session: Session;
  reservation: Reservation;
  name: string;
  now: number;
  isDown: boolean;
  onReleased: (message: string) => void;
};

export function ReservationCard({ session, reservation, name, now, isDown, onReleased }: Props) {
  const { sku, quantity, createdAt, expiresAt } = reservation;
  const release = useRelease(session, () => onReleased(`Released ${quantity} × ${name}`));
  const label = release.isPending ? 'Releasing' : 'Release';

  return (
    <li tabIndex={-1} className={styles.card}>
      <div className={styles.top}>
        <div className={styles.about}>
          <h3>{name}</h3>
          <p className="muted">{units(quantity)}, {sku}</p>
        </div>
        {expiresAt && <TimeRing from={Date.parse(createdAt)} until={Date.parse(expiresAt)} now={now} />}
      </div>
      <div className={styles.foot}>
        <p>{expiresAt ? `Held until ${formatClock(expiresAt)}` : `Reserved ${formatTime(createdAt)}`}</p>
        <Button
          look="secondary"
          waiting={release.isPending}
          disabled={isDown}
          aria-label={`${label} ${quantity} ${name}`}
          onClick={() => release.mutate(reservation)}
        >
          {label}
        </Button>
      </div>
      {release.isError && <p role="alert" className={styles.problem}>That did not work. Try again.</p>}
    </li>
  );
}
