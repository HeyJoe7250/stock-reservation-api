import type { ReactNode } from 'react';
import { Button } from '../components/Button';
import { ThemeButton } from '../components/ThemeButton';
import styles from './AppLayout.module.css';

type Props = {
  username: string;
  onLogOut: () => void;
  /** Higher rows, for a page with only a few of them. */
  roomy?: boolean;
  /** A problem that affects the whole page. */
  notice?: ReactNode;
  side: ReactNode;
  children: ReactNode;
};

/** The frame of every page after logging in: one white sheet with a main part and a side part. */
export function AppLayout({ username, onLogOut, roomy = false, notice, side, children }: Props) {
  return (
    <div className={roomy ? styles.roomy : styles.compact}>
      <header className={styles.top}>
        <h1>Stock Reservation</h1>
        <span className={styles.username}>{username}</span>
        <ThemeButton />
        <Button look="plain" onClick={onLogOut}>Log out</Button>
      </header>
      <div className={`${styles.sheet} ${notice ? styles.withNotice : ''}`}>
        {notice && <div className={styles.notice}>{notice}</div>}
        <main className={styles.main}>{children}</main>
        <div className={styles.side}>{side}</div>
      </div>
    </div>
  );
}
