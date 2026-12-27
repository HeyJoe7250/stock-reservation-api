import { act, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, vi } from 'vitest';
import {
  button, expectAnnounced, expectStock, expectText, myReservations, products, releaseButton, server, showMyReservations, test,
} from '../../test/app';

const NO_ANSWER = 'The server did not answer. Try again, it will not reserve twice.';

describe('reserving', () => {
  test('reserves the chosen amount', async ({ openStock, press }) => {
    await openStock();
    await press('More: Wireless mouse');
    await press('Reserve 2 Wireless mouse');

    await expectAnnounced('Reserved 2 × Wireless mouse');
    await expectStock('23 available, 2 yours, 0 taken');
    await expectStock('5 available, 0 yours, 0 taken');
    expect(releaseButton('2 Wireless mouse')).toBeEnabled();
    expect(button('Reserved 2 × Wireless mouse')).toHaveTextContent('Reserved 2 × Wireless mouse');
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
    expect(products().getAllByRole('listitem')).toHaveLength(2);

    await press('Reserve 1 Wireless mouse');
    await expectAnnounced('Reserved 1 × Wireless mouse');
    await expectStock('24 available, 1 yours, 0 taken');
    await user.type(screen.getByRole('searchbox'), 's');
    expect(products().queryByText('Wireless mouse')).not.toBeInTheDocument();
  });

  test('a search does not hide that a request on its way was refused', async ({ api, openStock, press, user }) => {
    await openStock();
    let answer = () => {};
    const slow = new Promise<void>((resolve) => { answer = resolve; });
    server.use(http.post('/reservations', () => slow));
    await press('Reserve 1 Limited edition monitor');
    await user.type(screen.getByRole('searchbox'), 'keyboard');
    expect(button('Reserving 1 Limited edition monitor')).toHaveAttribute('aria-disabled', 'true');

    api.reserveAs('bob', 'SKU-003', 1);
    answer();
    await expectText('Someone else reserved the last one just before you. You did not get it.');
  });

  test('losing several answers in a row still reserves once', async ({ api, openStock, press, user }) => {
    await openStock();
    api.losesAnswers = true;
    await press('Reserve 1 Wireless mouse');
    await expectText(NO_ANSWER);
    await user.click(releaseButton('1 Wireless mouse'));
    await expectAnnounced('Released 1 × Wireless mouse');
    await press('Reserve 1 Wireless mouse');
    await expectText(NO_ANSWER);
    await expectStock('24 available, 1 yours, 0 taken');

    await press('Reserve 1 Wireless mouse');
    await expectAnnounced('Reserved 1 × Wireless mouse');
    await expectStock('24 available, 1 yours, 0 taken');
  });

  test('reserves again when the lost reservation was released in between', async ({
    api,
    openStock,
    press,
    user,
  }) => {
    await openStock();
    api.losesAnswers = true;
    await press('Reserve 1 Wireless mouse');
    await expectText(NO_ANSWER);
    await user.click(releaseButton('1 Wireless mouse'));
    await expectAnnounced('Released 1 × Wireless mouse');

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
  test('shows until when a reservation is held', async ({ openStock, press }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date(2026, 11, 26, 10, 50) });
    await openStock();
    await press('Reserve 1 Wireless mouse');
    await expectAnnounced('Reserved 1 × Wireless mouse');

    expect(myReservations().getByText('Held until 11:05')).toBeInTheDocument();
  });

  test('an expired reservation disappears and its units are available again', async ({ api, openStock }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.reserveAs('alice', 'SKU-001', 2);
    await openStock();
    await expectStock('3 available, 2 yours, 0 taken');
    api.expireAll();
    await vi.advanceTimersByTimeAsync(5000);

    await expectStock('5 available, 0 yours, 0 taken');
    expect(myReservations().getByText(/You have nothing reserved/)).toBeInTheDocument();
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
    await user.click(screen.getByRole('heading', { name: 'Stock Reservation' }));

    api.reserveAs('bob', 'SKU-002', 25);
    await vi.advanceTimersByTimeAsync(5000);
    await expectStock('0 available, 0 yours, 25 taken');
    expect(document.body).toHaveFocus();
  });

  test('goes to the next reservation when the one you are at expires', async ({ api, openStock }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.reserveAs('alice', 'SKU-003', 1);
    api.reserveAs('alice', 'SKU-001', 2);
    await openStock();
    showMyReservations();
    act(() => releaseButton('2 Mechanical keyboard').focus());
    api.expire('SKU-001');
    await vi.advanceTimersByTimeAsync(5000);

    await expectStock('5 available, 0 yours, 0 taken');
    expect(releaseButton('1 Limited edition monitor').closest('li')).toHaveFocus();
  });

  test('does not jump later when a reservation expired while you released it', async ({
    api,
    openStock,
    press,
    user,
  }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.reserveAs('alice', 'SKU-003', 1);
    api.reserveAs('alice', 'SKU-001', 2);
    await openStock();
    showMyReservations();
    let answer = () => {};
    const slow = new Promise<void>((resolve) => { answer = resolve; });
    server.use(http.delete('/reservations/:id', () => slow));
    await user.click(releaseButton('2 Mechanical keyboard'));
    api.expire('SKU-001');
    await vi.advanceTimersByTimeAsync(5000);
    await expectStock('5 available, 0 yours, 0 taken');
    answer();
    await expectAnnounced('Released 2 × Mechanical keyboard');

    await press('Reserve 1 Wireless mouse');
    await expectStock('24 available, 1 yours, 0 taken');
    expect(button('Reserved 1 Wireless mouse')).toHaveFocus();
  });
});

describe('releasing', () => {
  test('gives the units back', async ({ api, openStock, user }) => {
    api.reserveAs('alice', 'SKU-001', 2);
    await openStock();
    await user.click(releaseButton('2 Mechanical keyboard'));

    await expectAnnounced('Released 2 × Mechanical keyboard');
    await expectStock('5 available, 0 yours, 0 taken');
    expect(myReservations().getByText(/You have nothing reserved/)).toBeInTheDocument();
  });
});
