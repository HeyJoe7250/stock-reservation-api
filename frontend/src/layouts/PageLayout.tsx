import { type ReactNode, useEffect } from 'react';
import styles from './PageLayout.module.css';

type Props = {
  title: string;
  /** One line about the page as a whole. */
  line?: string;
  /** A problem that affects the whole page. */
  notice?: ReactNode;
  /** What just happened, for people who hear the page. */
  message: string | null;
  children: ReactNode;
};

/** One page: the white sheet with its title. */
export function PageLayout({ title, line, notice, message, children }: Props) {
  useEffect(() => {
    document.title = `${title}, Stock Reservation`;
    return () => { document.title = 'Stock Reservation'; };
  }, [title]);

  return (
    <main id="main" tabIndex={-1} className={styles.page}>
      <header className={styles.top}>
        <h1>{title}</h1>
        {line && <p>{line}</p>}
      </header>
      {notice}
      {children}
      <p role="status" className="sr-only">{message}</p>
    </main>
  );
}
