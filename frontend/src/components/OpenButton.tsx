import styles from './OpenButton.module.css';

type Props = { text: string; isOpen: boolean; onOpen: () => void };

/** The name of a row. Pressing anywhere in the row opens its details, so the row needs `position: relative`. */
export function OpenButton({ text, isOpen, onOpen }: Props) {
  return (
    <button type="button" className={styles.open} aria-current={isOpen || undefined} onClick={onOpen}>{text}</button>
  );
}
