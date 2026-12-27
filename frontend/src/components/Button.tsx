import type { ComponentProps, MouseEvent } from 'react';
import styles from './Button.module.css';

type Props = ComponentProps<'button'> & {
  look?: 'primary' | 'soft' | 'secondary' | 'plain' | 'danger' | 'warning';
  /** Ignores clicks until the server has answered. Unlike `disabled`, the button keeps the keyboard focus. */
  waiting?: boolean;
};

export function Button({ look = 'primary', type = 'button', waiting = false, className = '', onClick, ...rest }: Props) {
  const ignore = (event: MouseEvent) => event.preventDefault();
  return (
    <button
      type={type}
      className={`${styles.button} ${styles[look]} ${waiting ? styles.waiting : ''} ${className}`}
      aria-disabled={waiting || undefined}
      onClick={waiting ? ignore : onClick}
      {...rest}
    />
  );
}
