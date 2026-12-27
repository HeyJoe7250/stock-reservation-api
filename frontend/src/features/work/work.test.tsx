import { act, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, vi } from 'vitest';
import { button, expectAnnounced, expectText, test, useWideScreen } from '@/test/app';

const PICKING = 'You are picking';
const TO_PICK = 'Waiting to be picked';
const TO_PACK = 'Waiting to be packed';
const TO_SHIP = 'Waiting to be shipped';
const BY_OTHERS = 'Being picked by others';

/** Waits until this order is in a list with this name, and looks only at that order. */
async function inList(list: string, number: string) {
  const heading = await within(await screen.findByRole('list', { name: list })).findByRole('heading', { name: number });
  return within(heading.closest('li')!);
}

/** The details of this order, which are beside the lists or cover them. */
async function inPanel(number: string) {
  return within(await screen.findByRole('region', { name: number }));
}

const nextRefresh = () => act(() => vi.advanceTimersByTimeAsync(5000));
const afterSecondTap = () => act(() => vi.advanceTimersByTimeAsync(1000));

describe('picking', () => {
  beforeEach(useWideScreen);

  test('an order that is started stays open, now with the button to finish it', async ({ api, openWarehouse, press }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.warehouse.add('WEB-1');
    api.warehouse.add('WEB-2');
    await openWarehouse('wendy');
    expect((await inPanel('WEB-1')).getByText('Wireless mouse')).toBeInTheDocument();
    await press('Start picking');

    await inList(PICKING, 'WEB-1');
    await expectAnnounced('WEB-1: Picking');
    expect((await inPanel('WEB-1')).getByText('You are picking this order')).toBeInTheDocument();
    await afterSecondTap();
    await press('Done picking');
    await expectAnnounced('WEB-1: Picked');
    expect((await inList(PICKING, 'WEB-1')).getByText('Picked')).toBeInTheDocument();
    // The next one takes its place.
    expect((await inPanel('WEB-2')).getByRole('button', { name: 'Start picking' })).toBeEnabled();
  });

  test('a second tap never presses the button that has just appeared', async ({ api, openWarehouse, press }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.warehouse.add('WEB-1');
    api.warehouse.add('WEB-2');
    await openWarehouse('wendy');
    await inPanel('WEB-1');
    await press('Start picking');
    await screen.findByRole('button', { name: 'Done picking' });
    await press('Done picking');
    expect(button('Done picking')).toBeInTheDocument();

    await afterSecondTap();
    await press('Done picking');
    await inPanel('WEB-2');
    await press('Start picking');
    expect((await inList(TO_PICK, 'WEB-2')).queryByText('No longer waiting')).not.toBeInTheDocument();
  });

  test('trying again after a lost answer never finishes the order by accident', async ({ api, openWarehouse, press }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.warehouse.add('WEB-1');
    await openWarehouse('wendy');
    await inPanel('WEB-1');
    api.warehouse.losesAnswers = true;
    await press('Start picking');
    await screen.findByRole('button', { name: 'Done picking' });
    await press('Done picking');

    expect((await inList(PICKING, 'WEB-1')).queryByText('Picked')).not.toBeInTheDocument();
    expect(button('Done picking')).toBeEnabled();
  });

  test('the next order is one that still waits, also when you did not do them in order', async ({
    api,
    openWarehouse,
    press,
  }) => {
    api.warehouse.add('WEB-1');
    api.warehouse.add('WEB-2', 'PICKING', { worker: 'ines' });
    api.warehouse.add('WEB-3');
    await openWarehouse('wendy', '/pick');
    await inPanel('WEB-1');
    await press('WEB-3');
    await inPanel('WEB-3');
    api.warehouse.start('WEB-1', 'ines');
    api.warehouse.add('WEB-4');
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await press('Start picking');
    await screen.findByRole('button', { name: 'Done picking' });
    await afterSecondTap();
    await press('Done picking');

    expect((await inPanel('WEB-4')).getByRole('button', { name: 'Start picking' })).toBeEnabled();
  });

  test('you can choose another order than the first one', async ({ api, openWarehouse, press }) => {
    api.warehouse.add('WEB-1');
    api.warehouse.add('WEB-2');
    await openWarehouse('wendy');
    await inPanel('WEB-1');
    await press('WEB-2');
    await inPanel('WEB-2');
    await press('Start picking');

    await inList(PICKING, 'WEB-2');
    await inList(TO_PICK, 'WEB-1');
  });

  test('says who was first', async ({ api, openWarehouse, press }) => {
    api.warehouse.add('WEB-1');
    api.warehouse.add('WEB-2');
    await openWarehouse('wendy');
    await inPanel('WEB-1');
    api.warehouse.start('WEB-1', 'ines');
    await press('Start picking');

    await expectAnnounced('WEB-1: Ines was first. Take another one.');
    const panel = await inPanel('WEB-1');
    expect(panel.getByRole('alert')).toHaveTextContent('Ines was first. Take another one.');
    expect((await inList(BY_OTHERS, 'WEB-1')).getByText('Ines')).toBeInTheDocument();
    expect(panel.queryByRole('button', { name: 'Start picking' })).not.toBeInTheDocument();
  });

  test('says who cancelled an order that someone wants to start', async ({ api, openWarehouse, press }) => {
    api.warehouse.add('WEB-1');
    await openWarehouse('wendy');
    await inPanel('WEB-1');
    api.warehouse.cancel('WEB-1', 'sam');
    await press('Start picking');

    await expectText('Sam cancelled it. Take another one.');
    expect((await inList(TO_PICK, 'WEB-1')).getByText('No longer waiting')).toBeInTheDocument();
    await expectText('Nothing to pick. New orders appear here.');
  });

  test('the open order does not change by itself when someone else takes it', async ({ api, openWarehouse }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.warehouse.add('WEB-1');
    api.warehouse.add('WEB-2');
    await openWarehouse('wendy');
    await inPanel('WEB-1');
    api.warehouse.start('WEB-1', 'ines');
    await nextRefresh();

    expect((await inPanel('WEB-1')).getByText('Ines is picking this order')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start picking' })).not.toBeInTheDocument();
  });

  test('without an answer, the button itself says so and trying again works', async ({ api, openWarehouse, press }) => {
    api.warehouse.add('WEB-1');
    await openWarehouse('wendy');
    await inPanel('WEB-1');
    api.isDown = true;
    await press('Start picking');
    await screen.findByRole('button', { name: 'No answer, try again' });
    await expectText(/The buttons work again when the server is back/);

    api.isDown = false;
    await press('Try again');
    await waitFor(() => expect(button('No answer, try again')).toBeEnabled());
    await press('No answer, try again');
    await inList(PICKING, 'WEB-1');
  });

  test('an order with several products shows only the first one in the list', async ({ api, openWarehouse }) => {
    const items = [1, 2, 3].map((i) => ({ sku: `SKU-${i}`, name: `Product ${i}`, quantity: i }));
    api.warehouse.add('WEB-1', 'RESERVED', { items });
    await openWarehouse('wendy');

    expect((await inList(TO_PICK, 'WEB-1')).getByText('Product 1 + 2 more')).toBeInTheDocument();
    expect((await inPanel('WEB-1')).getByText('Product 3')).toBeInTheDocument();
  });

  test('your own order is there, however many others are being picked', async ({ api, openWarehouse }) => {
    for (let i = 1; i <= 100; i++) api.warehouse.add(`WEB-${i}`, 'PICKING', { worker: 'noah' });
    api.warehouse.add('WEB-101', 'PICKING', { worker: 'wendy' });
    await openWarehouse('wendy');

    await inList(PICKING, 'WEB-101');
  });

  test('a finished order is not in the list when you come back', async ({ api, openWarehouse, press, goTo }) => {
    api.warehouse.add('WEB-1', 'PICKING', { worker: 'wendy' });
    await openWarehouse('wendy');
    await inPanel('WEB-1');
    await press('Done picking');
    await expectText('Choose an order to see its products.');
    await goTo('Pack');
    await inList(TO_PACK, 'WEB-1');

    await goTo('Pick');
    await expectText('Nothing to pick. New orders appear here.');
    expect(screen.queryByRole('heading', { name: 'WEB-1' })).not.toBeInTheDocument();
  });
});

describe('the menu', () => {
  test('opens a page at its top', async ({ openWarehouse, goTo }) => {
    await openWarehouse('wendy');
    const scroll = vi.spyOn(window, 'scrollTo');
    await goTo('Pack');

    expect(scroll).toHaveBeenCalledWith(0, 0);
  });

  test('keeps the keyboard focus, and counts what waits', async ({ api, openWarehouse, press, goTo }) => {
    useWideScreen();
    api.warehouse.add('WEB-1', 'PICKED');
    await openWarehouse('wendy');
    await screen.findByRole('link', { name: 'Pack 1 waiting' });
    await goTo('Pack');
    await inPanel('WEB-1');
    expect(screen.getByRole('link', { name: 'Pack 1 waiting' })).toHaveFocus();

    await press('Mark as packed');
    await screen.findByRole('link', { name: 'Pack 0 waiting' });
    expect(screen.getByRole('link', { name: 'Ship 1 waiting' })).toBeInTheDocument();
  });
});

describe('packing and shipping', () => {
  beforeEach(useWideScreen);

  test('says that it is packed, also when the answer got lost', async ({ api, openWarehouse, press }) => {
    api.warehouse.add('WEB-1', 'PICKED');
    await openWarehouse('wendy', '/pack');
    await inPanel('WEB-1');
    api.warehouse.losesAnswers = true;
    await press('Mark as packed');

    expect(await (await inPanel('WEB-1')).findByText('Packed')).toBeInTheDocument();
  });

  test('an order goes from pack to ship', async ({ api, openWarehouse, press, goTo }) => {
    api.warehouse.add('WEB-1', 'PICKED', { worker: 'ines' });
    await openWarehouse('wendy', '/pack');
    expect((await inPanel('WEB-1')).getByText(/^Picked by Ines, /)).toBeInTheDocument();
    await press('Mark as packed');
    await expectAnnounced('WEB-1: Packed');
    expect((await inList(TO_PACK, 'WEB-1')).getByText('Packed')).toBeInTheDocument();

    await goTo('Ship');
    await inPanel('WEB-1');
    await press('Mark as shipped');
    await expectAnnounced('WEB-1: Shipped');
    expect((await inList(TO_SHIP, 'WEB-1')).getByText('Shipped')).toBeInTheDocument();
  });

  test('says it when someone else has packed the order already', async ({ api, openWarehouse, press }) => {
    api.warehouse.add('WEB-1', 'PICKED');
    await openWarehouse('wendy', '/pack');
    await inPanel('WEB-1');
    api.warehouse.pack('WEB-1', 'ines');
    await press('Mark as packed');

    await expectText('Ines was first. It is packed now.');
  });
});

describe('the supervisor', () => {
  beforeEach(useWideScreen);

  test('finishes the order of someone who is away, after a question', async ({ api, openWarehouse, press }) => {
    api.warehouse.add('WEB-1', 'PICKING', { worker: 'noah' });
    await openWarehouse('sam');
    await inList(BY_OTHERS, 'WEB-1');
    await press('WEB-1');
    await press('Finish for Noah');
    expect(screen.getByRole('group', { name: 'Finish this order for Noah?' })).toHaveFocus();
    await press('Not yet');
    expect(screen.queryByText('Finish this order for Noah?')).not.toBeInTheDocument();

    await press('Finish for Noah');
    await press('Finish');
    await expectAnnounced('WEB-1: Picked');
    expect((await inList(BY_OTHERS, 'WEB-1')).getByText('Picked')).toBeInTheDocument();
  });

  test('a worker sees who picks an order but cannot finish it', async ({ api, openWarehouse, press }) => {
    api.warehouse.add('WEB-1', 'PICKING', { worker: 'noah' });
    await openWarehouse('wendy');
    expect((await inList(BY_OTHERS, 'WEB-1')).getByText('Noah')).toBeInTheDocument();
    await press('WEB-1');

    expect((await inPanel('WEB-1')).getByText('Noah is picking this order')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Finish/ })).not.toBeInTheDocument();
  });
});

describe('on a phone', () => {
  test('an order opens over the list, and closes when it is done', async ({ api, openWarehouse, press }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.warehouse.add('WEB-1');
    api.warehouse.add('WEB-2');
    await openWarehouse('wendy');
    await inList(TO_PICK, 'WEB-1');
    expect(screen.queryByRole('region', { name: 'WEB-1' })).not.toBeInTheDocument();
    await press('WEB-1');
    await inPanel('WEB-1');
    await press('Start picking');
    await screen.findByRole('button', { name: 'Done picking' });
    await afterSecondTap();
    await press('Done picking');

    await expectAnnounced('WEB-1: Picked');
    await waitFor(() => expect(screen.queryByRole('region')).not.toBeInTheDocument());
  });

  test('the Back button closes the order', async ({ api, openWarehouse, press }) => {
    api.warehouse.add('WEB-1');
    await openWarehouse('wendy');
    await inList(TO_PICK, 'WEB-1');
    await press('WEB-1');
    await inPanel('WEB-1');
    act(() => history.back());

    await waitFor(() => expect(screen.queryByRole('region', { name: 'WEB-1' })).not.toBeInTheDocument());
    await inList(TO_PICK, 'WEB-1');
  });
});
