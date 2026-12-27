import { act, screen } from '@testing-library/react';
import { http } from 'msw/http';
import { describe, expect, vi } from 'vitest';
import { expectAnnounced, expectText, releaseButton, reservations, server, test } from '@/test/app';

const names = () => reservations().getAllByRole('heading').map((title) => title.textContent);
const nextRefresh = () => vi.advanceTimersByTimeAsync(5000);

describe('the reservations page', () => {
  test('shows until when each reservation is held, and how long that is', async ({ openStock, goTo, press }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date(2026, 11, 26, 10, 50) });
    await openStock();
    await press('Reserve 1 Wireless mouse');
    await expectAnnounced('Reserved 1 × Wireless mouse');
    vi.setSystemTime(new Date(2026, 11, 26, 10, 56));
    await goTo('Reservations');

    expect(reservations().getByText('Held until 11:05')).toBeInTheDocument();
    expect(reservations().getByRole('listitem')).toHaveTextContent('9min left');
    await expectText('The first units go back into stock at 11:05.');
  });

  test('the one that ends first comes first', async ({ api, openStock, goTo }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.reserveAs('alice', 'SKU-001', 2);
    await vi.advanceTimersByTimeAsync(60_000);
    api.reserveAs('alice', 'SKU-003', 1);
    await openStock();
    await goTo('Reservations');

    expect(names()).toEqual(['Mechanical keyboard', 'Limited edition monitor']);
  });

  test('without reservations, it shows the way to the stock', async ({ openStock, goTo, press }) => {
    await openStock();
    await goTo('Reservations');
    await expectText('You have nothing reserved. Reserve a product to see it here.');

    await press('See the stock');
    await expectText('Wireless mouse');
  });

  test('releasing gives the units back', async ({ api, openStock, goTo, user }) => {
    api.reserveAs('alice', 'SKU-001', 2);
    await openStock();
    await goTo('Reservations');
    await user.click(releaseButton('2 Mechanical keyboard'));
    await expectAnnounced('Released 2 × Mechanical keyboard');
    await expectText(/You have nothing reserved/);

    await goTo('Stock');
    expect(await screen.findByRole('img', { name: '5 available, 0 yours, 0 taken' })).toBeInTheDocument();
  });
});

describe('the keyboard focus', () => {
  test('goes to the next reservation when the one you are at expires', async ({ api, openStock, goTo }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.reserveAs('alice', 'SKU-001', 2);
    api.reserveAs('alice', 'SKU-003', 1);
    await openStock();
    await goTo('Reservations');
    act(() => releaseButton('2 Mechanical keyboard').focus());
    api.expire('SKU-001');
    await act(nextRefresh);

    expect(names()).toEqual(['Limited edition monitor']);
    expect(releaseButton('1 Limited edition monitor').closest('li')).toHaveFocus();
  });

  test('does not jump later when a reservation expired while you released it', async ({ api, openStock, goTo, user }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.reserveAs('alice', 'SKU-001', 2);
    api.reserveAs('alice', 'SKU-003', 1);
    await openStock();
    await goTo('Reservations');
    let answer = () => {};
    const slow = new Promise<void>((resolve) => { answer = resolve; });
    server.use(http.delete('/reservations/:id', () => slow));
    await user.click(releaseButton('2 Mechanical keyboard'));
    api.expire('SKU-001');
    await act(nextRefresh);
    act(() => screen.getByRole('link', { name: /^Stock/ }).focus());
    answer();

    await expectAnnounced('Released 2 × Mechanical keyboard');
    expect(screen.getByRole('link', { name: /^Stock/ })).toHaveFocus();
  });
});
