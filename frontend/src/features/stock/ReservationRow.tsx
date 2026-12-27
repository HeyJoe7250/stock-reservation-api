import { Button } from '../../components/Button';
import { formatClock, formatTime } from '../../shared/formatTime';
import type { Session } from '../auth/api';
import type { Reservation } from './api';
import styles from './ReservationRow.module.css';
import { useRelease } from './useStock';

type Props = {
  session: Session;
  reservation: Reservation;
  name: string;
  isNew: boolean;
  isDown: boolean;
  onReleased: (message: string) => void;
};

export function ReservationRow({ session, reservation, name, isNew, isDown, onReleased }: Props) {
  const { quantity, createdAt, expiresAt } = reservation;
  const release = useRelease(session, () => onReleased(`Released ${quantity} × ${name}`));
  const label = release.isPending ? 'Releasing' : 'Release';

  return (
    <li tabIndex={-1} className={isNew ? `${styles.row} ${styles.new}` : styles.row}>
      <strong>{quantity}</strong>
      <div>
        <h3>{name}</h3>
        <p className="muted small">
          {expiresAt ? `Held until ${formatClock(expiresAt)}` : `Reserved ${formatTime(createdAt)}`}
        </p>
      </div>
      <Button
        look="secondary"
        waiting={release.isPending}
        disabled={isDown}
        aria-label={`${label} ${quantity} ${name}`}
        onClick={() => release.mutate(reservation)}
      >
        {label}
      </Button>
      {release.isError && <p role="alert" className={styles.problem}>That did not work. Try again.</p>}
    </li>
  );
}
