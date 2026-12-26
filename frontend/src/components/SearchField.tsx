import type { Ref } from 'react';
import styles from './SearchField.module.css';

type Props = {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  ref?: Ref<HTMLInputElement>;
};

export function SearchField({ label, onChange, ...rest }: Props) {
  return (
    <div className={styles.search}>
      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <circle cx="7" cy="7" r="4.75" />
        <path d="m10.5 10.5 3.5 3.5" />
      </svg>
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
