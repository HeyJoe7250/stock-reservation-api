import type { IconName } from './components/Icon';

type Page = { path: string; name: string; icon: IconName };

// The address, name and picture of every page. App knows what is on them, and the menus know who sees them.
export const STOCK: Page = { path: '/', name: 'Stock', icon: 'stock' };
/** Not "/reservations": that is an address of the API. */
export const RESERVATIONS: Page = { path: '/my-reservations', name: 'Reservations', icon: 'clock' };
export const PICK: Page = { path: '/pick', name: 'Pick', icon: 'cart' };
export const PACK: Page = { path: '/pack', name: 'Pack', icon: 'box' };
export const SHIP: Page = { path: '/ship', name: 'Ship', icon: 'truck' };
export const ORDERS: Page = { path: '/orders', name: 'Orders', icon: 'receipt' };
