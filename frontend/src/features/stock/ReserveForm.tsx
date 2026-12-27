import type { FormEvent } from 'react';
import { AmountField } from '@/components/AmountField';
import { Button } from '@/components/Button';
import styles from './ReserveForm.module.css';

const LABELS = { ready: 'Reserve', waiting: 'Reserving', done: 'Reserved' };

type Props = {
  name: string;
  amount: string;
  max: number;
  isPossible: boolean;
  /** When you can only send the same request again. */
  isAmountFixed: boolean;
  state: keyof typeof LABELS;
  disabled: boolean;
  onAmount: (amount: string) => void;
  onSubmit: () => void;
};

export function ReserveForm(props: Props) {
  const { name, amount, max, isPossible, isAmountFixed, state, disabled, onAmount, onSubmit } = props;
  const waiting = state === 'waiting';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (waiting) return;
    if (isPossible) {
      onSubmit();
    } else {
      event.currentTarget.querySelector('input')?.select();
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <AmountField
        label={name}
        value={amount}
        max={max}
        disabled={disabled || waiting || isAmountFixed}
        onChange={onAmount}
      />
      <Button
        type="submit"
        look={state === 'ready' ? 'soft' : 'primary'}
        waiting={waiting}
        disabled={disabled}
        aria-label={`${LABELS[state]} ${amount} ${name}`}
      >
        {LABELS[state]}
      </Button>
    </form>
  );
}
