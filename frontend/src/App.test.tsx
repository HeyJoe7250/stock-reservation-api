import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw/http';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { App } from './App';
import { FakeApi } from './test/fakeApi';

// These tests use the app like a person does: by its labels and buttons, not by how it looks.

// Mock Service Worker answers the requests. A request the fake API does not know fails the test.
const server = setupServer();
let api: FakeApi;

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));

beforeEach(() => {
  api = new FakeApi();
  server.use(...api.handlers);
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.useRealTimers();
  server.resetHandlers();
});

afterAll(() => server.close());

async function logIn(username = 'alice', password = username) {
  await userEvent.clear(screen.getByLabelText('Username'));
  await userEvent.type(screen.getByLabelText('Username'), username);
  await userEvent.clear(screen.getByLabelText('Password'));
  await userEvent.type(screen.getByLabelText('Password'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
}

async function openStock(username?: string) {
  render(<App />);
  await logIn(username);
  await screen.findByText('Wireless mouse');
}

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const stockOf = (text: string) => screen.findByRole('img', { name: text });
const announced = (text: string) => waitFor(() => expect(screen.getByRole('status').textContent).toBe(text));
const products = () => within(screen.getByRole('list', { name: 'Products' }));
// `hidden`: the test browser cannot open this panel, so it stays closed like on a phone.
const myReservations = () => within(screen.getByRole('complementary', { hidden: true }));
const releaseButton = (name: string) => myReservations().getByRole('button', { name: `Release ${name}`, hidden: true });

test('a wrong password shows a message and stays on the login screen', async () => {
  render(<App />);
  await logIn('alice', 'wrong');

  await screen.findByText('Wrong username or password.');
  expect(screen.queryByText('Wireless mouse')).toBeNull();
});

test('reserves the chosen amount', async () => {
  await openStock();
  await press('More: Wireless mouse');
  await press('Reserve 2 Wireless mouse');

  await announced('Reserved 2 × Wireless mouse');
  await stockOf('23 available, 2 yours, 0 taken');
  await stockOf('5 available, 0 yours, 0 taken');
  releaseButton('2 Wireless mouse');
  screen.getByRole('button', { name: 'Reserved 2 × Wireless mouse' });
});

test('cannot choose more than there is', async () => {
  await openStock();

  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'More: Limited edition monitor' }).disabled).toBe(true);
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Fewer: Wireless mouse' }).disabled).toBe(true);
});

test('the button says it is reserved, until you choose a new amount', async () => {
  await openStock();
  await press('Reserve 1 Wireless mouse');
  await screen.findByRole('button', { name: 'Reserved 1 Wireless mouse' });

  await press('More: Wireless mouse');
  screen.getByRole('button', { name: 'Reserve 2 Wireless mouse' });
});

test('an amount can be typed, but not more than there is', async () => {
  await openStock();
  const amount = screen.getByRole('textbox', { name: 'Units: Wireless mouse' });
  await userEvent.clear(amount);
  await userEvent.type(amount, '26');
  screen.getByText('Only 25 left. Choose a smaller amount.');
  await press('Reserve 26 Wireless mouse');
  // Nothing is sent: otherwise the button would say "Reserving".
  screen.getByRole('button', { name: 'Reserve 26 Wireless mouse' });

  await userEvent.clear(amount);
  await userEvent.type(amount, '20');
  expect(screen.queryByText(/Choose a smaller amount/)).toBeNull();
  await press('Reserve 20 Wireless mouse');
  await stockOf('5 available, 20 yours, 0 taken');
});

test('a product without stock cannot be reserved and is not low', async () => {
  api.reserveAs('bob', 'SKU-003', 1);
  await openStock();

  screen.getByText('None left');
  expect(screen.queryByRole('button', { name: /Reserve .* Limited edition monitor/ })).toBeNull();

  await press('Low stock 0');
  screen.getByText('No product is low on stock.');
});

test('taking the last unit keeps the product in view, also with the low stock filter', async () => {
  await openStock();
  await press('Low stock 1');
  await press('Reserve 1 Limited edition monitor');

  await screen.findByText('You got the last one');
  await announced('Reserved 1 × Limited edition monitor');
});

test('losing the race for the last unit shows a message and the new stock', async () => {
  await openStock();
  api.reserveAs('bob', 'SKU-003', 1);
  await press('Reserve 1 Limited edition monitor');

  await screen.findByText('Someone else reserved the last one just before you. You did not get it.');
  await stockOf('0 available, 0 yours, 1 taken');
});

test('asking for more than is left by now says how many there are', async () => {
  await openStock();
  await press('More: Mechanical keyboard');
  await press('More: Mechanical keyboard');
  api.reserveAs('bob', 'SKU-001', 4);
  await press('Reserve 3 Mechanical keyboard');

  await screen.findByText('Only 1 left now. You asked for 3, so nothing was reserved.');
  await stockOf('1 available, 0 yours, 4 taken');
});

test('releasing gives the units back', async () => {
  api.reserveAs('alice', 'SKU-001', 2);
  await openStock();
  await userEvent.click(releaseButton('2 Mechanical keyboard'));

  await announced('Released 2 × Mechanical keyboard');
  await stockOf('5 available, 0 yours, 0 taken');
  myReservations().getByText(/You have nothing reserved/);
});

test('search and the low stock filter narrow the list', async () => {
  await openStock();
  await userEvent.type(screen.getByRole('searchbox'), 'mouse');
  expect(products().queryByText('Mechanical keyboard')).toBeNull();
  products().getByText('Wireless mouse');

  await press('Low stock 1');
  screen.getByText('No low stock product matches “mouse”.');

  await userEvent.clear(screen.getByRole('searchbox'));
  products().getByText('Limited edition monitor');
  expect(products().queryByText('Wireless mouse')).toBeNull();
});

test('stock changed by someone else appears by itself', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  await openStock();
  api.reserveAs('bob', 'SKU-002', 5);
  await vi.advanceTimersByTimeAsync(5000);

  await stockOf('20 available, 0 yours, 5 taken');
});

test('says so when the server is down, and recovers', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  await openStock();
  api.isDown = true;
  await press('Reserve 1 Wireless mouse');

  await screen.findByText('That did not work. Try again.');
  await screen.findByText(/The server is not answering/);
  products().getByText('Wireless mouse');
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Reserve 1 Wireless mouse' }).disabled).toBe(true);

  api.isDown = false;
  await vi.advanceTimersByTimeAsync(5000);
  await waitFor(() => expect(screen.queryByText(/The server is not answering/)).toBeNull());
});

test('shows no numbers while the stock is loading', async () => {
  let answer = () => {};
  const loading = new Promise<void>((resolve) => { answer = resolve; });
  server.use(http.get('/inventory', () => loading));
  render(<App />);
  await logIn();

  await announced('Loading products');
  expect(products().queryAllByRole('listitem')).toHaveLength(0);
  screen.getByRole('button', { name: 'Low stock' });

  answer();
  await screen.findByText('Wireless mouse');
});

test('an expired login goes back to the login screen with the reason', async () => {
  await openStock();
  api.loginsExpired = true;
  await press('Reserve 1 Wireless mouse');

  await screen.findByText('Your session has ended. Log in again.');
  expect(sessionStorage.length).toBe(0);
});

test('stays logged in after a page refresh', async () => {
  await openStock();
  cleanup();
  render(<App />);

  await screen.findByText('Wireless mouse');
});

test('the next user does not see the reservations of the previous one', async () => {
  api.reserveAs('alice', 'SKU-001', 2);
  await openStock('alice');
  myReservations().getByText('Mechanical keyboard');
  await press('Log out');
  await logIn('bob');

  await stockOf('3 available, 0 yours, 2 taken');
  expect(myReservations().queryByText('Mechanical keyboard')).toBeNull();
});
