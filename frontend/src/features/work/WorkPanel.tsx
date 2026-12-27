import type { HTMLAttributes, ReactNode } from 'react';
import { EmptyState } from '@/components/EmptyState';
import type { IconName } from '@/components/Icon';
import { Problem } from '@/components/Problem';
import { Sheet } from '@/components/Sheet';
import { OrderItems } from '@/features/orders/OrderItems';
import { useKeepFocus } from '@/shared/useKeepFocus';
import { describeOrder, type Found, type Kind } from './work';
import styles from './WorkPanel.module.css';

type Props = {
  kind: Kind;
  icon: IconName;
  /** The order that someone has chosen, or the first one. */
  chosen?: Found;
  isOpen: boolean;
  onClose: () => void;
  /** Someone else was faster. */
  lost?: string;
  /** See useSecondTap. */
  guard: HTMLAttributes<HTMLElement>;
  /** The button of this order. */
  children: ReactNode;
};

/** The products of the chosen order, and the one thing to do with it. */
export function WorkPanel({ kind, icon, chosen, isOpen, onClose, lost, guard, children }: Props) {
  const keepFocus = useKeepFocus<HTMLDivElement>();
  return (
    <Sheet
      title={chosen?.row.item.externalOrderId}
      subtitle={chosen && <p className="muted">{describeOrder(kind, chosen)}</p>}
      isOpen={isOpen}
      onClose={onClose}
    >
      <div {...keepFocus} className={styles.panel}>
        {chosen ? (
          <>
            <OrderItems items={chosen.row.item.items} />
            {lost && <Problem>{lost}</Problem>}
            <div {...guard} className={styles.action}>{children}</div>
          </>
        ) : (
          <EmptyState icon={icon} text="Choose an order to see its products." />
        )}
      </div>
    </Sheet>
  );
}
