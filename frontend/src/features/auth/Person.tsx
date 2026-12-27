import { Face } from '@/components/Face';
import { IconButton } from '@/components/IconButton';
import { ThemeButton } from '@/components/ThemeButton';
import { personName } from '@/shared/personName';
import type { Session } from './api';
import styles from './Person.module.css';
import { readToken } from './token';

/** Who is logged in, with the buttons that are about this person and not about a page. */
export function Person({ session, onLogOut }: { session: Session; onLogOut: () => void }) {
  const name = personName(session.username);
  return (
    <div className={styles.person}>
      <Face name={name} big />
      <p className={styles.who}>
        <strong>{name}</strong>
        <span className="small muted">{readToken(session.token).role}</span>
      </p>
      <ThemeButton />
      <IconButton icon="leave" label="Log out" onClick={onLogOut} />
    </div>
  );
}
