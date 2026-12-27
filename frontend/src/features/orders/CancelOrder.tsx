import { useState } from 'react';
import { Button } from '@/components/Button';
import { Problem } from '@/components/Problem';
import { Question } from '@/components/Question';
import type { Session } from '@/features/auth/api';
import { isConflict } from '@/shared/http';
import { useKeepFocus } from '@/shared/useKeepFocus';
import type { Order } from './api';
import styles from './CancelOrder.module.css';
import { countUnits, explainChange } from './orders';
import { useCancelOrder } from './useOrders';

type Props = { session: Session; order: Order; isDown: boolean; onMessage: (message: string) => void };

/** Asks first, because cancelling cannot be undone. */
export function CancelOrder({ session, order, isDown, onMessage }: Props) {
  const { id, externalOrderId, status } = order;
  const [isAsking, setAsking] = useState(false);
  const keepFocus = useKeepFocus<HTMLDivElement>();
  const cancel = useCancelOrder(session);

  function ask() {
    cancel.reset();
    setAsking(true);
  }

  function afterCancelling({ history }: Order) {
    // Someone else can have cancelled it just before. Then the question makes place for who that was.
    if (history.at(-1)?.by === session.username) {
      setAsking(false);
      onMessage(`${externalOrderId} is cancelled`);
    }
  }

  const units = countUnits(order);
  const hasNoAnswer = cancel.isError && !isConflict(cancel.error);
  const isOpen = status === 'RESERVED';
  // Someone was faster than the answer to the question.
  const isTooLate = !isOpen && isAsking && !cancel.isPending;

  return (
    <div {...keepFocus} className={styles.ending}>
      {isTooLate && <Problem>{explainChange(order)}</Problem>}
      {isOpen && !isAsking && <Button look="secondary" disabled={isDown} onClick={ask}>Cancel order</Button>}
      {isOpen && isAsking && (
        <Question
          title={`Cancel ${externalOrderId}?`}
          buttons={
            <>
              <Button look="secondary" disabled={cancel.isPending} onClick={() => setAsking(false)}>Keep order</Button>
              <Button
                look="danger"
                waiting={cancel.isPending}
                onClick={() => cancel.mutate(id, { onSuccess: afterCancelling })}
              >
                {cancel.isPending ? 'Cancelling' : 'Cancel order'}
              </Button>
            </>
          }
        >
          {hasNoAnswer ? (
            <p role="alert" className={styles.problem}>The server did not answer. Try again, it will not cancel twice.</p>
          ) : (
            <p>{units === 1 ? '1 unit goes' : `All ${units} units go`} back into stock. You cannot undo this.</p>
          )}
        </Question>
      )}
    </div>
  );
}
