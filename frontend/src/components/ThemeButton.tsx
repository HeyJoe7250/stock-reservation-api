import { chooseTheme, useTheme } from '../shared/theme';
import { Button } from './Button';
import styles from './ThemeButton.module.css';

/** Switches between light and dark colours. */
export function ThemeButton() {
  const other = useTheme() === 'dark' ? 'light' : 'dark';

  return (
    <Button look="plain" className={styles.button} aria-label={`Switch to ${other} mode`} title={`Switch to ${other} mode`} onClick={() => chooseTheme(other)}>
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {other === 'dark' ? (
          <path d="M15.2 10.9A6.5 6.5 0 0 1 7.1 2.8a6.5 6.5 0 1 0 8.1 8.1Z" />
        ) : (
          <>
            <circle cx="9" cy="9" r="3.25" />
            <path d="M9 1.5v1.25M9 15.25v1.25M1.5 9h1.25M15.25 9h1.25M3.7 3.7l.9.9M13.4 13.4l.9.9M3.7 14.3l.9-.9M13.4 4.6l.9-.9" />
          </>
        )}
      </svg>
    </Button>
  );
}
