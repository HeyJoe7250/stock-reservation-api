import { type ReactNode, useEffect, useId, useRef } from 'react';
import { WIDE, useMedia } from '@/shared/useMedia';
import { Button } from './Button';
import styles from './Sheet.module.css';

type Props = {
  /** Without it, there is nothing to show the details of. */
  title?: string;
  subtitle?: ReactNode;
  /** Only matters on a small screen. On a wide one it is always there, beside the list. */
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
};

/** Details of something in a list. On a small screen they cover the list. */
export function Sheet({ title, subtitle, isOpen, onClose, children }: Props) {
  const id = useId();
  const sheet = useRef<HTMLElement>(null);
  const opener = useRef<Element>(null);
  const isWide = useMedia(WIDE);
  const covers = isOpen && !isWide;

  useEffect(() => {
    const element = sheet.current!;
    if (covers) {
      opener.current = document.activeElement;
      element.showPopover();
      element.scrollTop = 0;
      element.focus();
    } else {
      element.hidePopover();
      if (opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true });
      opener.current = null;
    }
  }, [covers]);

  useEffect(() => {
    if (!covers) return undefined;
    const closeWithEscape = ({ key }: KeyboardEvent) => {
      if (key === 'Escape') onClose();
    };
    document.addEventListener('keydown', closeWithEscape);
    return () => document.removeEventListener('keydown', closeWithEscape);
  }, [covers, onClose]);

  return (
    <>
      {/* `manual`, because a popover that closes by itself lets the tap through to the page behind it. */}
      {covers && <button type="button" tabIndex={-1} aria-hidden="true" className={styles.cover} onClick={onClose} />}
      <section ref={sheet} popover="manual" tabIndex={-1} className={styles.sheet} aria-labelledby={title && id}>
        {title && (
          <div className={styles.top}>
            <div>
              <h2 id={id}>{title}</h2>
              {subtitle}
            </div>
            {isOpen && <Button look="plain" className={styles.close} onClick={onClose}>Close</Button>}
          </div>
        )}
        {children}
      </section>
    </>
  );
}
