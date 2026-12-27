import { chooseTheme, useTheme } from '@/shared/theme';
import { IconButton } from './IconButton';

/** Switches between light and dark colours. */
export function ThemeButton() {
  const other = useTheme() === 'dark' ? 'light' : 'dark';
  return (
    <IconButton
      icon={other === 'dark' ? 'moon' : 'sun'}
      label={`Switch to ${other} mode`}
      onClick={() => chooseTheme(other)}
    />
  );
}
