import type { ReactNode } from 'react';
import styles from './EmptyState.module.css';
import { Icon, type IconName } from './Icon';

type Props = {
  icon: IconName;
  /** What is not there, and when it will be. */
  text: string;
  /** A button to go on. */
  children?: ReactNode;
};

export function EmptyState({ icon, text, children }: Props) {
  return (
    <div className={styles.empty}>
      <span className={styles.icon}><Icon name={icon} size={32} /></span>
      <p>{text}</p>
      {children}
    </div>
  );
}
