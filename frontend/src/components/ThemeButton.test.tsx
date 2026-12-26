import { act, cleanup, render } from '@testing-library/react';
import { expect, vi } from 'vitest';
import { applySavedTheme } from '../shared/theme';
import { button, test } from '../test/app';
import { ThemeButton } from './ThemeButton';

test('switches to dark mode and remembers it for the next visit', async ({ press }) => {
  render(<ThemeButton />);
  await press('Switch to dark mode');
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');

  cleanup();
  delete document.documentElement.dataset.theme;
  applySavedTheme();
  render(<ThemeButton />);
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  expect(button('Switch to light mode')).toBeInTheDocument();
});

test('follows the computer when it changes while the page is open', () => {
  const computer = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', () => computer);
  render(<ThemeButton />);
  expect(button('Switch to dark mode')).toBeInTheDocument();

  computer.matches = true;
  act(() => { computer.dispatchEvent(new Event('change')); });
  expect(button('Switch to light mode')).toBeInTheDocument();
});
