import { type ReactNode, useEffect, useId, useRef } from 'react';
import { Button } from './Button';
import styles from './SidePanel.module.css';

type Props = {
  title: string;
  /** What the bar at the bottom of a small screen says. Pressing it opens the panel. */
  bar: ReactNode;
  children: ReactNode;
};

/** Beside the page on a wide screen. On a small one it opens from the bottom. */
export function SidePanel({ title, bar, children }: Props) {
  const id = useId();
  const panel = useRef<HTMLElement>(null);

  // An open panel would float over the page when the window becomes wide.
  useEffect(() => {
    const wide = matchMedia('(min-width: 1240px)');
    const close = () => panel.current?.hidePopover();
    wide.addEventListener('change', close);
    return () => wide.removeEventListener('change', close);
  }, []);

  return (
    <>
      <aside ref={panel} id={id} popover="auto" className={styles.panel} aria-labelledby={`${id}-title`}>
        <div className={styles.top}>
          <h2 id={`${id}-title`}>{title}</h2>
          <Button look="plain" className={styles.close} popoverTarget={id} popoverTargetAction="hide">Close</Button>
        </div>
        {children}
      </aside>
      <button type="button" className={styles.bar} popoverTarget={id}>{bar}</button>
    </>
  );
}
