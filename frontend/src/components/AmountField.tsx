import styles from './AmountField.module.css';

type Props = {
  label: string;
  /** What is in the field. It can be empty while someone is typing. */
  value: string;
  max: number;
  disabled?: boolean;
  onChange: (value: string) => void;
};

/** A whole number from 1 to max, typed or picked with − and +. */
export function AmountField({ label, value, max, disabled = false, onChange }: Props) {
  const amount = Number(value);
  const step = (change: number) => onChange(String(Math.max(1, Math.min(amount + change, max))));

  return (
    <div className={styles.amount}>
      <button type="button" aria-label={`Fewer: ${label}`} disabled={disabled || amount <= 1} onClick={() => step(-1)}>
        <svg width="12" height="12" stroke="currentColor" strokeWidth="1.75"><path d="M1 6h10" /></svg>
      </button>
      <input
        name="quantity"
        inputMode="numeric"
        autoComplete="off"
        aria-label={`Units: ${label}`}
        aria-invalid={amount > max}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, ''))}
        onBlur={() => amount < 1 && onChange('1')}
      />
      <button type="button" aria-label={`More: ${label}`} disabled={disabled || amount >= max} onClick={() => step(1)}>
        <svg width="12" height="12" stroke="currentColor" strokeWidth="1.75"><path d="M1 6h10M6 1v10" /></svg>
      </button>
    </div>
  );
}
