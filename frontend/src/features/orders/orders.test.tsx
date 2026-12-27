import { act, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, vi } from 'vitest';
import { button, expectAnnounced, expectText, test, useWideScreen } from '@/test/app';

const list = () => within(screen.getByRole('list', { name: 'Orders' }));
const numbers = () => list().getAllByRole('heading').map((title) => title.textContent);
/** Waits until the details beside the list have this step under the number of the order. */
const inDetails = async (step: string) =>
  waitFor(() => expect(screen.getByRole('region', { name: 'WEB-1' }).querySelector('h2 + p')).toHaveTextContent(step));
const nextRefresh = () => act(() => vi.advanceTimersByTimeAsync(5000));

describe('the orders page', () => {
  test('shows the newest order first, with its products and history', async ({ api, openWarehouse }) => {
    useWideScreen();
    api.warehouse.add('WEB-1', 'SHIPPED');
    api.warehouse.add('WEB-2', 'PICKING', { worker: 'ines' });
    await openWarehouse('sam', '/orders');

    expect(await screen.findByRole('heading', { name: 'WEB-2', level: 2 })).toBeInTheDocument();
    expect(numbers()).toEqual(['WEB-2', 'WEB-1']);
    expect(within(screen.getByRole('list', { name: 'Products' })).getByText('Wireless mouse')).toBeInTheDocument();
    expect(screen.getByText('Web shop')).toBeInTheDocument();
    expect(screen.getByText('Packed', { selector: 'li p' })).toHaveTextContent('Packed, not yet');
  });

  test('shows the orders of one step, oldest first', async ({ api, openWarehouse, press }) => {
    api.warehouse.add('WEB-1');
    api.warehouse.add('WEB-2', 'PICKED');
    api.warehouse.add('WEB-3');
    await openWarehouse('sam', '/orders');
    await screen.findByRole('button', { name: 'WEB-1' });
    await press(/^2 Reserved/);

    await expectText('Oldest first');
    await screen.findByRole('button', { name: 'WEB-3' });
    expect(numbers()).toEqual(['WEB-1', 'WEB-3']);
    expect(location.search).toBe('?step=RESERVED');
  });

  test('new orders wait behind a button, so the list does not move', async ({ api, openWarehouse, press }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.warehouse.add('WEB-1');
    await openWarehouse('sam', '/orders');
    await screen.findByRole('button', { name: 'WEB-1' });
    api.warehouse.add('WEB-2');
    await nextRefresh();
    expect(await screen.findByRole('button', { name: 'Show new orders' })).toBeInTheDocument();
    expect(numbers()).toEqual(['WEB-1']);

    await press('Show new orders');
    await screen.findByRole('button', { name: 'WEB-2' });
    expect(numbers()).toEqual(['WEB-2', 'WEB-1']);
  });

  test('goes through the pages', async ({ api, openWarehouse, press }) => {
    for (let i = 1; i <= 21; i++) api.warehouse.add(`WEB-${i}`);
    await openWarehouse('sam', '/orders');
    await screen.findByRole('button', { name: 'WEB-21' });
    expect(numbers()).toHaveLength(20);

    await press('Next');
    await screen.findByRole('button', { name: 'WEB-1' });
    expect(numbers()).toEqual(['WEB-1']);
  });

  test('says when no order is in a step', async ({ api, openWarehouse, press }) => {
    api.warehouse.add('WEB-1');
    await openWarehouse('sam', '/orders?step=PACKED');
    await expectText('No order is in this step.');

    await press('Show all orders');
    expect(await screen.findByRole('button', { name: 'WEB-1' })).toBeInTheDocument();
  });

  test('a link opens an order that is not in the list', async ({ api, openWarehouse }) => {
    useWideScreen();
    api.warehouse.add('WEB-1', 'SHIPPED');
    api.warehouse.add('WEB-2');
    await openWarehouse('sam', '/orders?step=RESERVED&order=order-WEB-1');

    expect(await screen.findByRole('heading', { name: 'WEB-1', level: 2 })).toBeInTheDocument();
  });
});

describe('the steps above the list', () => {
  test('wait for the server too, so the old list stays', async ({ api, openWarehouse }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.warehouse.add('WEB-1');
    await openWarehouse('sam', '/orders');
    await screen.findByRole('button', { name: 'WEB-1' });
    api.isDown = true;
    await nextRefresh();

    await expectText(/The server is not answering/);
    expect(button(/Packed/)).toBeDisabled();
    expect(button(/^Cancelled/)).toBeDisabled();
    expect(numbers()).toEqual(['WEB-1']);
  });

  test('say how many orders are in each one, also after one is cancelled', async ({ api, openWarehouse, press }) => {
    useWideScreen();
    api.warehouse.add('WEB-1');
    api.warehouse.add('WEB-2', 'PACKED');
    api.warehouse.add('WEB-3', 'SHIPPED');
    await openWarehouse('sam', '/orders');
    await expectText('2 orders are not shipped yet.');
    expect(button(/^1 Packed oldest /)).toBeInTheDocument();
    expect(button('0 Picking none')).toBeInTheDocument();
    expect(button('All orders 3')).toHaveAttribute('aria-pressed', 'true');

    await press('WEB-1');
    await press('Cancel order');
    await press('Cancel order');
    await expectText('1 order is not shipped yet.');
    await press('Cancelled 1');
    await waitFor(() => expect(numbers()).toEqual(['WEB-1']));
  });
});

describe('the details of an order', () => {
  test('stay up to date when the order leaves the chosen step', async ({ api, openWarehouse }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    useWideScreen();
    api.warehouse.add('WEB-1');
    await openWarehouse('sam', '/orders?step=RESERVED');
    await screen.findByRole('heading', { name: 'WEB-1', level: 2 });
    api.warehouse.start('WEB-1', 'wendy');
    await nextRefresh();
    await inDetails('Picking');

    api.warehouse.finish('WEB-1', 'wendy');
    await nextRefresh();
    await inDetails('Picked');
  });

  test('on a phone, closing them goes back to the order in the list', async ({ api, openWarehouse, user }) => {
    api.warehouse.add('WEB-1');
    await openWarehouse('sam', '/orders');
    await user.click(await screen.findByRole('button', { name: 'WEB-1' }));
    expect(location.search).toBe('?order=order-WEB-1');
    await user.keyboard('{Escape}');

    await waitFor(() => expect(location.search).toBe(''));
    expect(button('WEB-1')).toHaveFocus();
  });
});

describe('cancelling an order', () => {
  test('asks first and then cancels', async ({ api, openWarehouse, press }) => {
    useWideScreen();
    api.warehouse.add('WEB-1');
    await openWarehouse('sam', '/orders');
    await screen.findByRole('heading', { name: 'WEB-1', level: 2 });
    await press('Cancel order');
    await expectText('All 2 units go back into stock. You cannot undo this.');
    await press('Keep order');
    expect(screen.queryByText(/back into stock/)).not.toBeInTheDocument();

    await press('Cancel order');
    await press('Cancel order');
    await expectAnnounced('WEB-1 is cancelled');
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'WEB-1' })).toHaveFocus();
  });

  test('says who started picking just before', async ({ api, openWarehouse, press }) => {
    useWideScreen();
    api.warehouse.add('WEB-1');
    await openWarehouse('sam', '/orders');
    await screen.findByRole('heading', { name: 'WEB-1', level: 2 });
    await press('Cancel order');
    api.warehouse.start('WEB-1', 'wendy');
    await press('Cancel order');

    const reason = await screen.findByText(/^Wendy started picking at .* The order is not cancelled\.$/);
    expect(reason.parentElement).toHaveFocus();
  });

  test('without an answer it says so, and trying again is safe', async ({ api, openWarehouse, press }) => {
    useWideScreen();
    api.warehouse.add('WEB-1');
    await openWarehouse('sam', '/orders');
    await screen.findByRole('heading', { name: 'WEB-1', level: 2 });
    await press('Cancel order');
    api.isDown = true;
    await press('Cancel order');
    await expectText('The server did not answer. Try again, it will not cancel twice.');

    api.isDown = false;
    await press('Cancel order');
    await expectAnnounced('WEB-1 is cancelled');
  });

  test('is not possible once picking has started', async ({ api, openWarehouse }) => {
    useWideScreen();
    api.warehouse.add('WEB-1', 'PICKING');
    await openWarehouse('sam', '/orders');

    await screen.findByRole('heading', { name: 'WEB-1', level: 2 });
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument();
  });
});

describe('who sees which page', () => {
  test('a supervisor goes from work to orders and back', async ({ api, openWarehouse, goTo }) => {
    api.warehouse.add('WEB-1');
    await openWarehouse('sam');
    await goTo('Orders');
    expect(await screen.findByRole('list', { name: 'Orders' })).toBeInTheDocument();

    act(() => history.back());
    expect(await screen.findByRole('list', { name: 'Waiting to be picked' })).toBeInTheDocument();
  });

  test('a worker has no page with all orders, also with the address of another one', async ({ openWarehouse }) => {
    await openWarehouse('wendy', '/orders');

    expect(await screen.findByRole('heading', { name: 'Pick', level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Orders/ })).not.toBeInTheDocument();
  });
});
