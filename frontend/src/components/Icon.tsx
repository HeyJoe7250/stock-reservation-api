import box from '@/icons/box.svg';
import cart from '@/icons/cart.svg';
import check from '@/icons/check.svg';
import clock from '@/icons/clock.svg';
import cross from '@/icons/cross.svg';
import leave from '@/icons/leave.svg';
import logo from '@/icons/logo.svg';
import minus from '@/icons/minus.svg';
import moon from '@/icons/moon.svg';
import next from '@/icons/next.svg';
import plus from '@/icons/plus.svg';
import receipt from '@/icons/receipt.svg';
import search from '@/icons/search.svg';
import stock from '@/icons/stock.svg';
import sun from '@/icons/sun.svg';
import truck from '@/icons/truck.svg';
import styles from './Icon.module.css';

// A new icon is a file in the icons folder and its name here.
const FILES = {
  box, cart, check, clock, cross, leave, logo, minus,
  moon, next, plus, receipt, search, stock, sun, truck,
};

export type IconName = keyof typeof FILES;

type Props = { name: IconName; size?: number; className?: string };

/**
 * In the colour of the text around it. Only decoration: that text, or the name of the button around it, says the same.
 */
export function Icon({ name, size = 20, className = '' }: Props) {
  return (
    <span
      className={`${styles.icon} ${className}`}
      style={{ width: size, height: size, maskImage: `url("${FILES[name]}")` }}
      aria-hidden="true"
    />
  );
}
