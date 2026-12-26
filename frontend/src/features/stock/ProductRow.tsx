import { useEffect, useRef, useState } from 'react';
import { StockBar } from '../../components/StockBar';
import { ApiError } from '../../shared/http';
import { useBriefly } from '../../shared/useBriefly';
import type { Session } from '../auth/api';
import type { Product } from './api';
import styles from './ProductRow.module.css';
import { ReserveForm } from './ReserveForm';
import { explainRefusal, isLow } from './stock';
import { useReserve } from './useStock';

type Props = {
  session: Session;
  product: Product;
  yours: number;
  isDown: boolean;
  /** Called before the request is sent. */
  onReserve: () => void;
  onReserved: (message: string) => void;
};

export function ProductRow({ session, product, yours, isDown, onReserve, onReserved }: Props) {
  const { sku, name, totalQuantity: total, availableQuantity: available } = product;
  const [amount, setAmount] = useState('1');
  const [justReserved, showReserved] = useBriefly<boolean>(2000);
  const wanted = Number(amount);
  const isPossible = wanted >= 1 && wanted <= available;

  const reserve = useReserve(session, () => onReserved(`Reserved ${wanted} × ${name}`));
  const asked = reserve.variables?.quantity ?? 0;
  const gotLast = available === 0 && yours > 0 && reserve.isSuccess;

  // The form disappears with the last unit. Keep the keyboard focus in this row.
  const soldOut = useRef<HTMLParagraphElement>(null);
  const usedAndGone = available === 0 && !reserve.isIdle;
  useEffect(() => {
    if (usedAndGone) soldOut.current?.focus({ preventScroll: true });
  }, [usedAndGone]);

  function changeAmount(newAmount: string) {
    setAmount(newAmount);
    showReserved(false);
    reserve.reset();
  }

  function submit() {
    onReserve();
    reserve.mutate(
      { sku, quantity: wanted },
      {
        onSuccess: () => {
          setAmount('1');
          showReserved(true);
        },
      },
    );
  }

  function problem() {
    if (reserve.error) {
      const refused = reserve.error instanceof ApiError && reserve.error.status === 409;
      return refused ? explainRefusal(asked, available) : 'That did not work. Try again.';
    }
    const tooMany = available > 0 && wanted > available && !reserve.isPending;
    return tooMany ? `Only ${available} left. Choose a smaller amount.` : '';
  }

  const look = [styles.row, isLow(product) && styles.low, available === 0 && styles.none, wanted > 1 && styles.chosen];
  return (
    <li className={look.filter(Boolean).join(' ')}>
      <div className={styles.about}>
        <h3>{name}</h3>
        <p className="small">
          <span className="muted">{sku}</span>
          {isLow(product) && <span className={styles.lowLabel}>Low stock</span>}
        </p>
      </div>
      <p className={styles.count}>
        <strong>{available}</strong>
        <span><b> of </b>{total}</span>
      </p>
      <div className={styles.bar}>
        <StockBar
          total={total}
          available={available}
          yours={yours}
          picked={isPossible && !justReserved ? wanted : 0}
        />
      </div>
      <div className={styles.order}>
        {available > 0 ? (
          <ReserveForm
            name={name}
            amount={amount}
            max={available}
            isPossible={isPossible}
            state={reserve.isPending ? 'waiting' : justReserved ? 'done' : 'ready'}
            disabled={isDown}
            onAmount={changeAmount}
            onSubmit={submit}
          />
        ) : (
          <p ref={soldOut} tabIndex={-1} className={gotLast ? styles.got : 'muted'}>
            {!gotLast ? 'None left' : asked === 1 ? 'You got the last one' : `You got the last ${asked}`}
          </p>
        )}
      </div>
      <p role="alert" className={styles.problem}>{problem()}</p>
    </li>
  );
}
