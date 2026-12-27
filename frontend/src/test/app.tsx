import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, expect, onTestFinished, test as base, vi } from 'vitest';
import { App } from '@/App';
import { FakeApi } from './fakeApi';

// The tests use the whole app like a person does: by its labels and buttons, not by how it looks.

// Mock Service Worker answers the requests. A request the fake API does not know fails the test.
export const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));

// The test browser has no layout and no popovers, so these do the least that the app needs.
Object.assign(HTMLElement.prototype, {
  scrollTo() {},
  showPopover(this: HTMLElement) { this.style.display = 'block'; },
  hidePopover(this: HTMLElement) { this.style.display = ''; },
});
window.scrollTo = () => {};

/** Without this, the pages behave like on a phone. On a wide screen the details are always there. */
export function useWideScreen() {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  const style = document.createElement('style');
  style.textContent = '[popover] { display: block; }';
  document.head.append(style);
  onTestFinished(() => style.remove());
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  localStorage.clear();
  history.replaceState(null, '', '/');
  delete document.documentElement.dataset.theme;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  server.resetHandlers();
});

afterAll(() => server.close());

type Tools = {
  /** What the server has. Change it to play another user or a problem. */
  api: FakeApi;
  user: UserEvent;
  press: (button: string | RegExp) => Promise<void>;
  logIn: (username?: string, password?: string) => Promise<void>;
  /** Opens the app, logs in and waits until the products are there. */
  openStock: (username?: string) => Promise<void>;
  /** Uses the menu. */
  goTo: (page: string) => Promise<void>;
  /** Opens this address and logs in. Wendy picks, packs and ships; Sam is the supervisor. */
  openWarehouse: (username: 'wendy' | 'sam', address?: string) => Promise<void>;
};

/** Every test asks for the tools it needs and gets new ones, so tests cannot affect each other. */
export const test = base.extend<Tools>({
  api: [
    async ({}, provide) => {
      const api = new FakeApi();
      server.use(...api.handlers);
      await provide(api);
    },
    { auto: true },
  ],
  user: ({}, provide) => provide(userEvent.setup()),
  press: ({ user }, provide) => provide((name) => user.click(screen.getByRole('button', { name }))),
  logIn: ({ user, press }, provide) =>
    provide(async (username = 'alice', password = username) => {
      await user.clear(screen.getByLabelText('Username'));
      await user.type(screen.getByLabelText('Username'), username);
      await user.clear(screen.getByLabelText('Password'));
      await user.type(screen.getByLabelText('Password'), password);
      await press('Log in');
    }),
  openStock: ({ logIn }, provide) =>
    provide(async (username) => {
      render(<App />);
      await logIn(username);
      await screen.findByText('Wireless mouse');
    }),
  goTo: ({ user }, provide) =>
    provide((page) => user.click(within(screen.getByRole('navigation')).getByRole('link', { name: new RegExp(`^${page}`) }))),
  openWarehouse: ({ logIn }, provide) =>
    provide(async (username, address = '/') => {
      history.replaceState(null, '', address);
      render(<App />);
      await logIn(username);
      await screen.findByRole('button', { name: 'Log out' });
    }),
});

export const button = (name: string | RegExp) => screen.getByRole('button', { name });

export const products = () => within(screen.getByRole('list', { name: 'Products' }));

export const reservations = () => within(screen.getByRole('list', { name: 'Reservations' }));

export const releaseButton = (name: string) => reservations().getByRole('button', { name: `Release ${name}` });

/** Waits until the bar of a product says this. */
export const expectStock = async (text: string) =>
  expect(await screen.findByRole('img', { name: text })).toBeInTheDocument();

export const expectText = async (text: string | RegExp) =>
  expect(await screen.findByText(text)).toBeInTheDocument();

/** Waits until a screen reader would say this. */
export const expectAnnounced = (text: string) =>
  waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(text));
