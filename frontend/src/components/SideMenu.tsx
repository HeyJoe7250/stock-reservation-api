import type { MouseEvent } from 'react';
import { goToPage } from '@/shared/address';
import { Icon, type IconName } from './Icon';
import styles from './SideMenu.module.css';

export type MenuItem = {
  path: string;
  name: string;
  icon: IconName;
  /** Undefined while it is loading. */
  count?: number;
  /** What the number counts, for people who hear the page. */
  counted?: string;
  /** The number is about things of this person, so it is blue. */
  isYours?: boolean;
  /** With some room above it, because it is another kind of page. */
  isApart?: boolean;
};

/** The pages. At the left of the screen, or at the bottom of a phone. */
export function SideMenu({ items, current }: { items: MenuItem[]; current: string }) {
  function follow(event: MouseEvent, path: string) {
    // A new tab or window still works like for any other link.
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (path !== current) goToPage(path);
  }

  return (
    <nav className={styles.menu} aria-label="Pages">
      {items.map(({ path, name, icon, count, counted, isYours, isApart }) => (
        <a
          key={path}
          href={path}
          className={isApart ? styles.apart : undefined}
          aria-current={path === current ? 'page' : undefined}
          onClick={(event) => follow(event, path)}
        >
          <Icon name={icon} className={styles.icon} />
          {name}{' '}
          {count !== undefined && (
            <span className={`${styles.count} ${count === 0 ? styles.none : isYours ? styles.yours : ''}`}>
              {count} <span className="sr-only">{counted}</span>
            </span>
          )}
        </a>
      ))}
    </nav>
  );
}
