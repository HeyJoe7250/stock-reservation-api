import { useEffect, useRef, useState } from 'react';
import { ColumnHeads } from '../../components/ColumnHeads';
import { GhostRows } from '../../components/GhostRows';
import { SidePanel } from '../../components/SidePanel';
import type { Session } from '../auth/api';
import type { Stock } from './api';
import styles from './ReservationPanel.module.css';
import { ReservationRow } from './ReservationRow';
import { totalUnits, units } from './stock';

type Props = {
  session: Session;
  /** Undefined while it is loading. */
  stock?: Stock;
  /** No releasing while the server is down. */
  isDown: boolean;
  /** Shown for a moment on a small screen, where the panel is closed. */
  message: string | null;
  onReleased: (message: string) => void;
};

export function ReservationPanel({ stock, message, ...rest }: Props) {
  const summary = stock && <span className={styles.units}>{units(totalUnits(stock.reservations))}</span>;
  return (
    <SidePanel title="Your reservations" bar={message ?? <>Your reservations {summary}</>}>
      {stock ? <Reservations stock={stock} {...rest} /> : <ul><GhostRows count={1} /></ul>}
    </SidePanel>
  );
}

type ListProps = Omit<Props, 'stock' | 'message'> & { stock: Stock };

function Reservations({ session, stock, isDown, onReleased }: ListProps) {
  const { products, reservations } = stock;
  // Only reservations made after the page opened light up.
  const [oldIds] = useState(() => reservations.map(({ id }) => id));

  // The pressed button disappears. Move the keyboard focus to the next one.
  const list = useRef<HTMLDivElement>(null);
  const releasedPosition = useRef<number>(null);
  useEffect(() => {
    if (releasedPosition.current === null) return;
    const buttons = list.current!.querySelectorAll('button');
    const next = buttons[Math.min(releasedPosition.current, buttons.length - 1)] ?? list.current;
    next.focus({ preventScroll: true });
    releasedPosition.current = null;
  }, [reservations]);

  return (
    <div ref={list} tabIndex={-1}>
      {reservations.length === 0 ? (
        <p className={styles.empty}>You have nothing reserved. Reserve a product to see it here.</p>
      ) : (
        <ColumnHeads className={styles.columns}>
          <span>Units</span>
          <span>Product</span>
        </ColumnHeads>
      )}
      <ul>
        {reservations.map((reservation, position) => (
          <ReservationRow
            key={reservation.id}
            session={session}
            reservation={reservation}
            name={products.find(({ sku }) => sku === reservation.sku)?.name ?? reservation.sku}
            isNew={!oldIds.includes(reservation.id)}
            isDown={isDown}
            onReleased={(text) => {
              releasedPosition.current = position;
              onReleased(text);
            }}
          />
        ))}
      </ul>
    </div>
  );
}
