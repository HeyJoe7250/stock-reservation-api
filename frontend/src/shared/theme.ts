import { useSyncExternalStore } from 'react';

type Theme = 'light' | 'dark';

const STORAGE_KEY = 'theme';
const CHOSEN = 'theme-chosen';

const darkComputer = () => matchMedia('(prefers-color-scheme: dark)');

/** Uses the choice from an earlier visit. Without one, base.css follows the computer. */
export function applySavedTheme() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    document.documentElement.dataset.theme = saved;
  }
}

/** What the page shows now, also when the computer changes it. */
export const useTheme = () => useSyncExternalStore(onThemeChange, currentTheme);

function onThemeChange(listener: () => void) {
  const computer = darkComputer();
  computer.addEventListener('change', listener);
  window.addEventListener(CHOSEN, listener);
  return () => {
    computer.removeEventListener('change', listener);
    window.removeEventListener(CHOSEN, listener);
  };
}

function currentTheme(): Theme {
  const chosen = document.documentElement.dataset.theme;
  const isDark = chosen ? chosen === 'dark' : darkComputer().matches;
  return isDark ? 'dark' : 'light';
}

export function chooseTheme(theme: Theme) {
  localStorage.setItem(STORAGE_KEY, theme);
  document.documentElement.dataset.theme = theme;
  window.dispatchEvent(new Event(CHOSEN));
}
