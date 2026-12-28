import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, vi } from 'vitest';
import {
  button, expectAnnounced, expectStock, expectText, products, server, test,
} from '@/test/app';

const NO_ANSWER = 'The server did not answer. Try again, it will not reserve twice.';

describe('reserving', () => {
  test('reserves the chosen amount', async ({ openStock, press }) => {
    await openStock();
    await press('More: Wireless mouse');
    await press('Reserve 2 Wireless mouse');

    await expectAnnounced('Reserved 2 × Wireless mouse');
    await expectStock('23 available, 2 yours, 0 taken');
    await expectStock('5 available, 0 yours, 0 taken');
    expect(screen.getByRole('link', { name: 'Reservations 1 held' })).toBeInTheDocument();
  });

  test('the button says it is reserved, until you choose a new amount', async ({ openStock, press }) => {
    await openStock();
    await press('Reserve 1 Wireless mouse');
    expect(await screen.findByRole('button', { name: 'Reserved 1 Wireless mouse' })).toBeInTheDocument();

    await press('More: Wireless mouse');
    expect(button('Reserve 2 Wireless mouse')).toBeEnabled();
  });

  test('the buttons cannot choose less than one or more than there is', async ({ openStock }) => {
    await openStock();

    expect(button('More: Limited edition monitor')).toBeDisabled();
    expect(button('Fewer: Wireless mouse')).toBeDisabled();
  });

  test('an amount can be typed, but not more than there is', async ({ openStock, press, user }) => {
    await openStock();
    const amount = screen.getByRole('textbox', { name: 'Units: Wireless mouse' });
    await user.clear(amount);
    await user.type(amount, '26');
    await expectText('Only 25 left. Choose a smaller amount.');
    await press('Reserve 26 Wireless mouse');
    // Nothing is sent: otherwise the button would say "Reserving".
    expect(button('Reserve 26 Wireless mouse')).toBeInTheDocument();

    await user.clear(amount);
    await user.type(amount, '20');
    expect(screen.queryByText(/Choose a smaller amount/)).not.toBeInTheDocument();
    await press('Reserve 20 Wireless mouse');
    await expectStock('5 available, 20 yours, 0 taken');
  });

  test('taking the last unit keeps the product in view, also with the low stock filter', async ({
    openStock,
    press,
  }) => {
    await openStock();
    await press('Low stock 1');
    await press('Reserve 1 Limited edition monitor');

    await expectText('You got the last one');
    await expectAnnounced('Reserved 1 × Limited edition monitor');
  });

  test('your units and the stock change at the same moment', async ({ openStock, press }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openStock();
    let answer = () => {};
    const slow = new Promise<void>((resolve) => { answer = resolve; });
    server.use(http.get('/reservations', () => slow));
    await press('Reserve 1 Limited edition monitor');
    // The products are not slow, so they are there long before this.
    await vi.advanceTimersByTimeAsync(1000);
    await expectStock('1 available, 0 yours, 0 taken');

    answer();
    await expectStock('0 available, 1 yours, 0 taken');
  });

  test('two reservations close together both wait for the new stock', async ({ api, openStock, press }) => {
    await openStock();
    let first = () => {};
    let second = () => {};
    const slow = [
      new Promise<void>((resolve) => { first = resolve; }),
      new Promise<void>((resolve) => { second = resolve; }),
    ];
    server.use(http.post('/reservations', () => slow[0], { once: true }));
    await press('Reserve 1 Limited edition monitor');
    server.use(http.post('/reservations', () => slow[1], { once: true }));
    await press('Reserve 1 Wireless mouse');
    api.reserveAs('bob', 'SKU-003', 1);
    let stock = () => {};
    const slowStock = new Promise<void>((resolve) => { stock = resolve; });
    server.use(http.get('/inventory', () => slowStock));
    first();
    second();
    // Both are answered, but the new stock is not there yet.
    await waitFor(() => expect(api.reservationsOf('alice')).toHaveLength(1));
    expect(button('Reserving 1 Limited edition monitor')).toBeInTheDocument();
    expect(button('Reserving 1 Wireless mouse')).toBeInTheDocument();

    stock();
    await expectText('Someone else reserved the last one just before you. You did not get it.');
    await expectStock('24 available, 1 yours, 0 taken');
  });

  test('losing the race for the last unit shows a message and the new stock', async ({ api, openStock, press }) => {
    await openStock();
    api.reserveAs('bob', 'SKU-003', 1);
    await press('Reserve 1 Limited edition monitor');

    await expectText('Someone else reserved the last one just before you. You did not get it.');
    await expectStock('0 available, 0 yours, 1 taken');
  });

  test('asking for more than is left by now says how many there are', async ({ api, openStock, press }) => {
    await openStock();
    await press('More: Mechanical keyboard');
    await press('More: Mechanical keyboard');
    api.reserveAs('bob', 'SKU-001', 4);
    await press('Reserve 3 Mechanical keyboard');

    await expectText('Only 1 left now. You asked for 3, so nothing was reserved.');
    await expectStock('1 available, 0 yours, 4 taken');
  });

  test('trying again after a lost answer does not reserve twice', async ({ api, openStock, press }) => {
    await openStock();
    api.losesAnswers = true;
    await press('Reserve 1 Wireless mouse');
    await expectText(NO_ANSWER);

    api.losesAnswers = false;
    await press('Reserve 1 Wireless mouse');
    await expectAnnounced('Reserved 1 × Wireless mouse');
    await expectStock('24 available, 1 yours, 0 taken');
    expect(screen.queryByText(NO_ANSWER)).not.toBeInTheDocument();
  });

  test('can try again after a lost answer, also when that request took the last unit', async ({
    api,
    openStock,
    press,
  }) => {
    await openStock();
    api.losesAnswers = true;
    await press('Reserve 1 Limited edition monitor');
    await expectStock('0 available, 1 yours, 0 taken');
    await expectText(NO_ANSWER);
    expect(screen.getByRole('textbox', { name: 'Units: Limited edition monitor' })).toBeDisabled();

    api.losesAnswers = false;
    await press('Reserve 1 Limited edition monitor');
    await expectText('You got the last one');
  });

  test('can try again after a lost answer, also when less is left than you asked for', async ({
    api,
    openStock,
    press,
    user,
  }) => {
    await openStock();
    const amount = screen.getByRole('textbox', { name: 'Units: Wireless mouse' });
    await user.clear(amount);
    await user.type(amount, '20');
    api.losesAnswers = true;
    await press('Reserve 20 Wireless mouse');
    await expectText(NO_ANSWER);

    api.losesAnswers = false;
    await press('Reserve 20 Wireless mouse');
    await expectAnnounced('Reserved 20 × Wireless mouse');
    await expectStock('5 available, 20 yours, 0 taken');
  });

  test('after a lost answer, the amount and the product stay until there is an answer', async ({
    api,
    openStock,
    press,
    user,
  }) => {
    await openStock();
    api.losesAnswers = true;
    await press('Reserve 1 Wireless mouse');
    await expectText(NO_ANSWER);
    expect(button('More: Wireless mouse')).toBeDisabled();
    await user.type(screen.getByRole('searchbox'), 'keyboard');
    await waitFor(() => expect(products().getAllByRole('listitem')).toHaveLength(2));

    await press('Reserve 1 Wireless mouse');
    await expectAnnounced('Reserved 1 × Wireless mouse');
    await expectStock('24 available, 1 yours, 0 taken');
    await user.type(screen.getByRole('searchbox'), 's');
    await waitFor(() => expect(products().queryByText('Wireless mouse')).not.toBeInTheDocument());
  });

  test('a search does not hide that a request on its way was refused', async ({ api, openStock, press, user }) => {
    await openStock();
    let answer = () => {};
    const slow = new Promise<void>((resolve) => { answer = resolve; });
    server.use(http.post('/reservations', () => slow));
    await press('Reserve 1 Limited edition monitor');
    await user.type(screen.getByRole('searchbox'), 'keyboard');
    await waitFor(() => expect(products().queryByText('Wireless mouse')).not.toBeInTheDocument());
    expect(button('Reserving 1 Limited edition monitor')).toHaveAttribute('aria-disabled', 'true');

    api.reserveAs('bob', 'SKU-003', 1);
    answer();
    await expectText('Someone else reserved the last one just before you. You did not get it.');
  });

  test('losing several answers in a row still reserves once', async ({ api, openStock, press }) => {
    await openStock();
    api.losesAnswers = true;
    await press('Reserve 1 Wireless mouse');
    await expectText(NO_ANSWER);
    api.releaseAllOf('alice');
    await press('Reserve 1 Wireless mouse');
    await expectText(NO_ANSWER);
    await expectStock('24 available, 1 yours, 0 taken');

    await press('Reserve 1 Wireless mouse');
    await expectAnnounced('Reserved 1 × Wireless mouse');
    await expectStock('24 available, 1 yours, 0 taken');
  });

  test('reserves again when the lost reservation was released in between', async ({ api, openStock, press }) => {
    await openStock();
    api.losesAnswers = true;
    await press('Reserve 1 Wireless mouse');
    await expectText(NO_ANSWER);
    api.releaseAllOf('alice');

    api.losesAnswers = false;
    await press('Reserve 1 Wireless mouse');
    await expectAnnounced('Reserved 1 × Wireless mouse');
    await expectStock('24 available, 1 yours, 0 taken');
  });

  test('reserving the same amount again on purpose reserves more', async ({ openStock, press }) => {
    await openStock();
    await press('Reserve 1 Wireless mouse');
    await expectStock('24 available, 1 yours, 0 taken');

    await press('Reserved 1 Wireless mouse');
    await expectStock('23 available, 2 yours, 0 taken');
  });
});

describe('expiring', () => {
  test('an expired reservation disappears and its units are available again', async ({ api, openStock }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.reserveAs('alice', 'SKU-001', 2);
    await openStock();
    await expectStock('3 available, 2 yours, 0 taken');
    api.expireAll();
    await vi.advanceTimersByTimeAsync(5000);

    await expectStock('5 available, 0 yours, 0 taken');
    expect(screen.getByRole('link', { name: 'Reservations 0 held' })).toBeInTheDocument();
  });

  test('a request that is still on its way is not sent twice after opening another page', async ({
    openStock,
    goTo,
    press,
  }) => {
    await openStock();
    let answer = () => {};
    const slow = new Promise<void>((resolve) => { answer = resolve; });
    server.use(http.post('/reservations', () => slow, { once: true }));
    await press('Reserve 1 Wireless mouse');
    await goTo('Reservations');
    await goTo('Stock');
    await press('Reserving 1 Wireless mouse');
    answer();

    await expectStock('24 available, 1 yours, 0 taken');
    expect(button('Reserve 1 Wireless mouse')).toBeEnabled();
  });

  test('a lost answer is not forgotten on another page', async ({ api, openStock, goTo, press }) => {
    await openStock();
    api.losesAnswers = true;
    await press('More: Wireless mouse');
    await press('Reserve 2 Wireless mouse');
    await expectText(NO_ANSWER);
    api.losesAnswers = false;
    await goTo('Reservations');
    await goTo('Stock');
    await expectText(NO_ANSWER);
    await press('Reserve 2 Wireless mouse');

    await expectAnnounced('Reserved 2 × Wireless mouse');
    await expectStock('23 available, 2 yours, 0 taken');
  });

  test('reserves again when the reservation of a lost answer has expired', async ({ api, openStock, press }) => {
    await openStock();
    api.losesAnswers = true;
    await press('Reserve 1 Wireless mouse');
    await expectText(NO_ANSWER);
    api.expireAll();

    api.losesAnswers = false;
    await press('Reserve 1 Wireless mouse');
    await expectAnnounced('Reserved 1 × Wireless mouse');
    await expectStock('24 available, 1 yours, 0 taken');
  });

  test('never shows more units than there are when one expires while the page is loading', async ({
    api,
    openStock,
  }) => {
    const before = [{ ...api.reserveAs('alice', 'SKU-001', 2) }];
    api.expireAll();
    server.use(http.get('/reservations', () => HttpResponse.json(before)));
    await openStock();

    await expectStock('5 available, 0 yours, 0 taken');
  });
});

describe('the keyboard focus', () => {
  test('stays in the row when you take the last unit', async ({ openStock, press }) => {
    await openStock();
    await press('Reserve 1 Limited edition monitor');

    await expectText('You got the last one');
    expect(screen.getByText('You got the last one').parentElement).toHaveFocus();
  });

  test('stays where you are typing when someone else takes the last unit', async ({ api, openStock, press, user }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openStock();
    await press('Reserve 1 Limited edition monitor');
    await expectText('You got the last one');
    api.expireAll();
    await vi.advanceTimersByTimeAsync(5000);
    await expectStock('1 available, 0 yours, 0 taken');

    await user.click(screen.getByRole('searchbox'));
    api.reserveAs('bob', 'SKU-003', 1);
    await vi.advanceTimersByTimeAsync(5000);
    await expectStock('0 available, 0 yours, 1 taken');
    expect(screen.getByRole('searchbox')).toHaveFocus();
  });

  test('does not come back to a product you left', async ({ api, openStock, press, user }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openStock();
    await press('More: Wireless mouse');
    await press('Fewer: Wireless mouse');
    await user.click(screen.getByRole('heading', { name: 'Stock' }));

    api.reserveAs('bob', 'SKU-002', 25);
    await vi.advanceTimersByTimeAsync(5000);
    await expectStock('0 available, 0 yours, 25 taken');
    expect(screen.getByRole('main')).toHaveFocus();
  });
});
