import { type ComponentProps, type ReactNode, useId } from 'react';
import styles from './TextField.module.css';

type Props = Omit<ComponentProps<'input'>, 'id' | 'onChange'> & {
  label: string;
  onChange: (value: string) => void;
  /** Shown inside the field, on the right. */
  action?: ReactNode;
};

export function TextField({ label, onChange, action, ...rest }: Props) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.control}>
        <input id={id} onChange={(event) => onChange(event.target.value)} {...rest} />
        {action}
      </div>
    </div>
  );
}
