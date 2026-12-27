import { memo, useEffect, useState } from 'react';
import { StockBar } from '@/components/StockBar';
import type { Session } from '@/features/auth/api';
import { ApiError } from '@/shared/http';
import { newUuid } from '@/shared/newUuid';
import { useBriefly } from '@/shared/useBriefly';
import { useKeepFocus } from '@/shared/useKeepFocus';
import type { Product } from './api';
import styles from './ProductCard.module.css';
import { ReserveForm } from './ReserveForm';
import { explainRefusal, isLow } from './stock';
import { useReserve } from './useStock';

type Props = {
  session: Session;
  product: Product;
  yours: number;
  isDown: boolean;
  /** Tells whether a request is on its way or was never answered. */
  onBusy: (sku: string, isBusy: boolean) => void;
  /** Called before the request is sent. */
  onReserve: (sku: string) => void;
  onReserved: (message: string) => void;
};

// Memo: with hundreds of products, only the cards that changed are drawn again.
export const ProductCard = memo(function ProductCard(props: Props) {
  const { session, product, yours, isDown, onBusy, onReserve, onReserved } = props;
  const { sku, name, totalQuantity: total, availableQuantity: available } = product;
  const { reserving, request, isWaiting } = useReserve(session, sku, ({ quantity }) =>
    onReserved(`Reserved ${quantity} × ${name}`),
  );
  const [chosenAmount, setAmount] = useState('1');
  const [justReserved, showReserved] = useBriefly<boolean>(2000);
  const amount = request ? String(request.asked.quantity) : chosenAmount;
  const wanted = Number(amount);
  const isInStock = wanted >= 1 && wanted <= available;

  const asked = reserving.variables?.quantity ?? 0;
  const gotLast = available === 0 && yours > 0 && reserving.isSuccess;

  // The form disappears with the last unit. Keep the keyboard focus in this card.
  const keepFocus = useKeepFocus<HTMLDivElement>();

  const isBusy = request !== null;
  useEffect(() => onBusy(sku, isBusy), [onBusy, sku, isBusy]);

  function changeAmount(newAmount: string) {
    setAmount(newAmount);
    showReserved(false);
    reserving.reset();
  }

  function submit() {
    onReserve(sku);
    reserving.mutate(request?.asked ?? { sku, quantity: wanted, key: newUuid() }, {
      onSuccess: () => {
        setAmount('1');
        showReserved(true);
      },
    });
  }

  function problem() {
    if (isWaiting) {
      return '';
    }
    if (request) {
      return 'The server did not answer. Try again, it will not reserve twice.';
    }
    if (reserving.error) {
      const refused = reserving.error instanceof ApiError && reserving.error.status === 409;
      return refused ? explainRefusal(asked, available) : 'That did not work. Try again.';
    }
    const tooMany = available > 0 && wanted > available;
    return tooMany ? `Only ${available} left. Choose a smaller amount.` : '';
  }

  return (
    <li className={styles.card}>
      <h3 title={name}>{name}</h3>
      <div className={styles.facts}>
        <p className="small muted">{sku}</p>
        <p className={styles.tags}>
          {isLow(product) && <span className={styles.low}>Low stock</span>}
          {yours > 0 && <span className={styles.yours}>{yours} yours</span>}
        </p>
      </div>
      <p className={styles.count}><strong>{available} available</strong> of {total}</p>
      <StockBar
        total={total}
        available={available}
        yours={yours}
        // Only after changing the amount. Otherwise every bar would show a unit that nobody asked for.
        picked={isInStock && wanted > 1 && !justReserved ? wanted : 0}
      />
      <div {...keepFocus} className={styles.order}>
        {available > 0 || request ? (
          <ReserveForm
            name={name}
            amount={amount}
            max={request ? Math.max(available, wanted) : available}
            isPossible={isInStock || request !== null}
            isAmountFixed={request !== null}
            state={isWaiting ? 'waiting' : justReserved ? 'done' : 'ready'}
            disabled={isDown}
            onAmount={changeAmount}
            onSubmit={submit}
          />
        ) : (
          <p className={gotLast ? styles.got : styles.gone}>
            {!gotLast ? 'None left' : asked === 1 ? 'You got the last one' : `You got the last ${asked}`}
          </p>
        )}
      </div>
      <p role="alert" className={styles.problem}>{problem()}</p>
    </li>
  );
});
