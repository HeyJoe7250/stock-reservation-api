import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, expect, test as base, vi } from 'vitest';
import { App } from '../App';
import { FakeApi } from './fakeApi';

// The tests use the whole app like a person does: by its labels and buttons, not by how it looks.

// Mock Service Worker answers the requests. A request the fake API does not know fails the test.
export const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  localStorage.clear();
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
  press: (button: string) => Promise<void>;
  logIn: (username?: string, password?: string) => Promise<void>;
  /** Opens the app, logs in and waits until the products are there. */
  openStock: (username?: string) => Promise<void>;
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
});

export const button = (name: string | RegExp) => screen.getByRole('button', { name });

export const products = () => within(screen.getByRole('list', { name: 'Products' }));

// `hidden`: the test browser cannot open this panel, so it stays closed like on a phone.
export const myReservations = () => within(screen.getByRole('complementary', { hidden: true }));

/** Nothing in a closed panel can have the focus. This shows it like on a wide screen. */
export const showMyReservations = () => {
  screen.getByRole('complementary', { hidden: true }).style.display = 'block';
};

export const releaseButton = (name: string) =>
  myReservations().getByRole('button', { name: `Release ${name}`, hidden: true });

/** Waits until the bar of a product says this. */
export const expectStock = async (text: string) =>
  expect(await screen.findByRole('img', { name: text })).toBeInTheDocument();

export const expectText = async (text: string | RegExp) =>
  expect(await screen.findByText(text)).toBeInTheDocument();

/** Waits until a screen reader would say this. */
export const expectAnnounced = (text: string) =>
  waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(text));
