import type { Ref } from 'react';
import { Icon } from './Icon';
import styles from './SearchField.module.css';

type Props = {
  label: string;
  placeholder: string;
  value: string;
  maxLength?: number;
  onChange: (value: string) => void;
  ref?: Ref<HTMLInputElement>;
};

export function SearchField({ label, onChange, ...rest }: Props) {
  return (
    <div className={styles.search}>
      <Icon name="search" size={18} className={styles.icon} />
      <input
        type="search"
        name="search"
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
        {...rest}
      />
    </div>
  );
}
