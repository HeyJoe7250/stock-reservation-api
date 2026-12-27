import { render, screen, waitFor } from '@testing-library/react';
import { http } from 'msw/http';
import { describe, expect, vi } from 'vitest';
import { App } from '@/App';
import { button, expectAnnounced, expectStock, expectText, products, server, test } from '@/test/app';

describe('the product list', () => {
  test('search and the low stock filter narrow it', async ({ openStock, press, user }) => {
    await openStock();
    await user.type(screen.getByRole('searchbox'), 'mouse');
    expect(products().queryByText('Mechanical keyboard')).not.toBeInTheDocument();
    expect(products().getByText('Wireless mouse')).toBeInTheDocument();

    await press('Low stock 1');
    await expectText('No low stock product matches “mouse”.');

    await user.clear(screen.getByRole('searchbox'));
    expect(products().getByText('Limited edition monitor')).toBeInTheDocument();
    expect(products().queryByText('Wireless mouse')).not.toBeInTheDocument();
  });

  test('a product without stock cannot be reserved and is not low', async ({ api, openStock, press }) => {
    api.reserveAs('bob', 'SKU-003', 1);
    await openStock();

    await expectText('None left');
    expect(screen.queryByRole('button', { name: /Reserve .* Limited edition monitor/ })).not.toBeInTheDocument();

    await press('Low stock 0');
    await expectText('No product is low on stock.');
  });

  test('stock changed by someone else appears by itself', async ({ api, openStock }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openStock();
    api.reserveAs('bob', 'SKU-002', 5);
    await vi.advanceTimersByTimeAsync(5000);

    await expectStock('20 available, 0 yours, 5 taken');
  });

  test('says so when the server is down, and recovers', async ({ api, openStock, press }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openStock();
    api.isDown = true;
    await press('Reserve 1 Wireless mouse');

    await expectText('The server did not answer. Try again, it will not reserve twice.');
    await expectText(/The server is not answering/);
    expect(products().getByText('Wireless mouse')).toBeInTheDocument();
    expect(button('Reserve 1 Wireless mouse')).toBeDisabled();

    api.isDown = false;
    await vi.advanceTimersByTimeAsync(5000);
    await waitFor(() => expect(screen.queryByText(/The server is not answering/)).not.toBeInTheDocument());
  });

  test('shows no numbers while it is loading', async ({ logIn }) => {
    let answer = () => {};
    const loading = new Promise<void>((resolve) => { answer = resolve; });
    server.use(http.get('/inventory', () => loading));
    render(<App />);
    await logIn();

    await expectAnnounced('Loading products');
    expect(products().queryAllByRole('listitem')).toHaveLength(0);
    expect(button('Low stock')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reservations' })).toBeInTheDocument();

    answer();
    await expectText('Wireless mouse');
  });
});
