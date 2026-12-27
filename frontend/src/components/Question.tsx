import { type ReactNode, useEffect, useId, useRef } from 'react';
import styles from './Question.module.css';

type Props = {
  title: string;
  /** What will happen. */
  children: ReactNode;
  /** No first, yes second. */
  buttons: ReactNode;
};

/** Asked in the place of the button that was pressed, before something that cannot be undone. */
export function Question({ title, children, buttons }: Props) {
  const id = useId();
  const question = useRef<HTMLDivElement>(null);

  // Never to a button: a second press of Enter would answer the question.
  useEffect(() => question.current!.focus(), []);

  return (
    <div ref={question} tabIndex={-1} role="group" aria-labelledby={id} className={styles.question}>
      <h3 id={id}>{title}</h3>
      <div className={styles.text}>{children}</div>
      <div className={styles.buttons}>{buttons}</div>
    </div>
  );
}
