import type { ReactNode } from 'react';
import { Brand } from '@/components/Brand';
import { useMedia, WIDE } from '@/shared/useMedia';
import styles from './AppLayout.module.css';

type Props = {
  menu: ReactNode;
  /** Who is logged in. */
  person: ReactNode;
  /** A PageLayout. */
  children: ReactNode;
};

/** The frame of every page after logging in. It stays while the page inside it changes. */
export function AppLayout({ menu, person, children }: Props) {
  const isWide = useMedia(WIDE);
  return (
    <div className={styles.app}>
      <a href="#main" className={styles.skip}>Skip the menu</a>
      <div className={styles.menu}>
        <p className={styles.brand}><Brand iconOnly={!isWide} /></p>
        {menu}
      </div>
      <div className={styles.person}>{person}</div>
      {children}
    </div>
  );
}
