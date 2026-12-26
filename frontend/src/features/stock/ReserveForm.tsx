import type { FormEvent } from 'react';
import { AmountField } from '../../components/AmountField';
import { Button } from '../../components/Button';
import styles from './ReserveForm.module.css';

const LABELS = { ready: 'Reserve', waiting: 'Reserving', done: 'Reserved' };

type Props = {
  name: string;
  amount: string;
  max: number;
  isPossible: boolean;
  state: keyof typeof LABELS;
  disabled: boolean;
  onAmount: (amount: string) => void;
  onSubmit: () => void;
};

export function ReserveForm({ name, amount, max, isPossible, state, disabled, onAmount, onSubmit }: Props) {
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
      <AmountField label={name} value={amount} max={max} disabled={disabled || waiting} onChange={onAmount} />
      <Button type="submit" waiting={waiting} disabled={disabled} aria-label={`${LABELS[state]} ${amount} ${name}`}>
        {LABELS[state]}
      </Button>
    </form>
  );
}
