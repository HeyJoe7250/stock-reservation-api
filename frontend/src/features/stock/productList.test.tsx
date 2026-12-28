import { render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, onTestFinished, vi } from 'vitest';
import { App } from '@/App';
import { button, expectAnnounced, expectStock, expectText, products, server, test } from '@/test/app';

const expectProducts = (...names: string[]) =>
  waitFor(() => expect(products().getAllByRole('heading').map((title) => title.textContent)).toEqual(names));

describe('the product list', () => {
  test('search and the low stock filter narrow it', async ({ openStock, press, user }) => {
    await openStock();
    await user.type(screen.getByRole('searchbox'), 'mouse');
    await expectProducts('Wireless mouse');

    await press('Low stock 1');
    await expectText('No low stock product matches “mouse”.');

    await user.clear(screen.getByRole('searchbox'));
    await expectProducts('Limited edition monitor');
  });

  test('finds words in any order', async ({ openStock, user }) => {
    await openStock();
    await user.type(screen.getByRole('searchbox'), 'mouse wire');

    await expectProducts('Wireless mouse');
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

  test('keeps the old products when you search while the server is down', async ({ api, openStock, user }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openStock();
    api.isDown = true;
    await vi.advanceTimersByTimeAsync(5000);
    await expectText(/The server is not answering/);
    await user.type(screen.getByRole('searchbox'), 'mouse');

    const counts: number[] = [];
    const notices: boolean[] = [];
    for (let second = 0; second < 6; second++) {
      await vi.advanceTimersByTimeAsync(1000);
      counts.push(products().queryAllByRole('listitem').length);
      notices.push(screen.queryByText(/The server is not answering/) !== null);
    }
    expect(counts).toEqual([3, 3, 3, 3, 3, 3]);
    expect(notices).not.toContain(false);
    expect(screen.getByText(/This page was loaded/)).toBeInTheDocument();

    api.isDown = false;
    await vi.advanceTimersByTimeAsync(5000);
    await expectProducts('Wireless mouse');
  });

  test('searches after a short pause, not for every letter', async ({ openStock, user }) => {
    await openStock();
    await user.type(screen.getByRole('searchbox'), 'mouse');
    expect(location.search).toBe('');

    await expectProducts('Wireless mouse');
    expect(location.search).toBe('?search=mouse');
    expect(screen.getByRole('searchbox')).toHaveValue('mouse');
  });

  test('choosing low stock while you are still typing keeps both', async ({ openStock, press, user }) => {
    await openStock();
    await user.type(screen.getByRole('searchbox'), 'limited');
    await press('Low stock 1');

    expect(location.search).toBe('?search=limited&show=low');
    await expectProducts('Limited edition monitor');
  });

  test('the server is still down while a new search has no answer', async ({ api, openStock, user }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openStock();
    api.isDown = true;
    await vi.advanceTimersByTimeAsync(5000);
    await expectText(/The server is not answering/);
    const noAnswer = () => new Promise<void>(() => {});
    server.use(http.get('/inventory', noAnswer), http.get('/reservations', noAnswer));
    await user.type(screen.getByRole('searchbox'), 'mouse');
    await vi.advanceTimersByTimeAsync(1000);

    expect(location.search).toBe('?search=mouse');
    expect(screen.getByText(/The server is not answering/)).toBeInTheDocument();
    expect(button('Reserve 1 Wireless mouse')).toBeDisabled();
  });

  test('“Show all products” also empties what you are still typing', async ({ openStock, press, user }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openStock();
    await user.type(screen.getByRole('searchbox'), 'mousx');
    await expectText('No product matches “mousx”.');
    await user.type(screen.getByRole('searchbox'), 'y');
    await press('Show all products');
    await vi.advanceTimersByTimeAsync(1000);

    expect(screen.getByRole('searchbox')).toHaveValue('');
    await expectText('Wireless mouse');
  });

  test('“Show all products” does so while you type, also without an earlier search', async ({
    api,
    openStock,
    press,
    user,
  }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.reserveAs('bob', 'SKU-003', 1);
    await openStock();
    await press('Low stock 0');
    await expectText('No product is low on stock.');
    await user.type(screen.getByRole('searchbox'), 'mo');
    await press('Show all products');
    await vi.advanceTimersByTimeAsync(1000);

    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(location.search).toBe('');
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

describe('the pages', () => {
  /** Together with the three products of every test, this makes 50. */
  test.beforeEach(({ api }) => {
    for (let number = 4; number <= 50; number++) {
      const sku = `SKU-${String(number).padStart(3, '0')}`;
      api.products.push({ sku, name: `Box ${number}`, totalQuantity: 9, availableQuantity: 9 });
    }
  });

  test('show 24 products at a time', async ({ openStock, press }) => {
    await openStock();
    expect(products().getAllByRole('listitem')).toHaveLength(24);
    await expectText('1 to 24 of 50');
    expect(button('Previous')).toBeDisabled();

    await press('Next');
    await expectText('25 to 48 of 50');
    await press('Next');
    await expectProducts('Box 49', 'Box 50');
    expect(button('Next')).toBeDisabled();

    await press('Previous');
    await expectText('25 to 48 of 50');
  });

  test('pressing Next twice does not count from the old page', async ({ openStock, press }) => {
    await openStock();
    let answer = () => {};
    const slow = new Promise<void>((resolve) => { answer = resolve; });
    server.use(http.get('/inventory', () => slow));
    await press('Next');
    expect(button('Next')).toHaveAttribute('aria-disabled', 'true');
    expect(button('Previous')).toBeDisabled();

    answer();
    await expectText('25 to 48 of 50');
    expect(button('Next')).not.toHaveAttribute('aria-disabled');
  });

  test('says that a reservation was refused, also when it was made while the next page was loading', async ({
    api,
    openStock,
    press,
  }) => {
    await openStock();
    let answer = () => {};
    const slow = new Promise<void>((resolve) => { answer = resolve; });
    let refuse = () => {};
    const slowRefusal = new Promise<void>((resolve) => { refuse = resolve; });
    server.use(http.get('/reservations', () => slow), http.post('/reservations', () => slowRefusal));
    const loaded = new Promise<void>((resolve) => {
      const listen = ({ request }: { request: Request }) => {
        if (new URL(request.url).searchParams.get('page') === '1') resolve();
      };
      server.events.on('response:mocked', listen);
      onTestFinished(() => server.events.removeListener('response:mocked', listen));
    });
    await press('Next');
    await loaded;
    api.reserveAs('bob', 'SKU-003', 1);
    await press('Reserve 1 Limited edition monitor');
    answer();
    await expectText('25 to 48 of 50');
    refuse();

    await expectText('Someone else reserved the last one just before you. You did not get it.');
  });

  test('a refusal waits for the new stock, also when you open the next page', async ({ api, openStock, press }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openStock();
    let answer = () => {};
    const slow = new Promise<void>((resolve) => { answer = resolve; });
    api.reserveAs('bob', 'SKU-003', 1);
    const isCount = (request: Request) => new URL(request.url).searchParams.get('size') === '1';
    server.use(http.get('/inventory', ({ request }) => (isCount(request) ? undefined : slow)));
    await press('Reserve 1 Limited edition monitor');
    await vi.advanceTimersByTimeAsync(500);
    await press('Next');
    await vi.advanceTimersByTimeAsync(500);
    expect(button('Reserving 1 Limited edition monitor')).toBeInTheDocument();

    answer();
    await expectText('Someone else reserved the last one just before you. You did not get it.');
  });

  test('a page that was already loading does not hide what you reserve meanwhile', async ({ api, openStock, press }) => {
    await openStock();
    let answer = () => {};
    const slow = new Promise<void>((resolve) => { answer = resolve; });
    server.use(
      http.get(
        '/reservations',
        async () => {
          const before = HttpResponse.json(api.reservationsOf('alice'));
          await slow;
          return before;
        },
        { once: true },
      ),
    );
    await press('Next');
    await press('Reserve 1 Wireless mouse');
    await waitFor(() => expect(api.reservationsOf('alice')).toHaveLength(1));
    answer();

    await expectText('25 to 48 of 50');
    await expectStock('24 available, 1 yours, 0 taken');
  });

  test('typing a letter and removing it does not open the first page', async ({ openStock, press, user }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openStock();
    await press('Next');
    await expectText('25 to 48 of 50');
    await user.type(screen.getByRole('searchbox'), 'a{Backspace}');
    await vi.advanceTimersByTimeAsync(1000);

    expect(location.search).toBe('?page=2');
  });

  test('reserving the only product on the last page does not open another page', async ({ api, logIn, press }) => {
    api.products = api.products.slice(0, 25).map((product) => ({ ...product, totalQuantity: 1, availableQuantity: 1 }));
    history.replaceState(null, '', '/?show=low&page=2');
    render(<App />);
    await logIn();
    await expectText('25 to 25 of 25');
    await press('Reserve 1 Box 25');

    await expectText('You got the last one');
    await expectProducts('Box 25');
    await expectText('24 products');
    await press('Previous');
    await waitFor(() => expect(products().getAllByRole('listitem')).toHaveLength(24));
  });

  test('a page you saw before does not show the old stock first', async ({ api, openStock, press }) => {
    await openStock();
    await press('Next');
    await expectText('25 to 48 of 50');
    await press('Previous');
    await expectText('1 to 24 of 50');
    api.reserveAs('bob', 'SKU-030', 1);
    const seen: string[] = [];
    const watcher = new MutationObserver(() => {
      const bar = screen.queryByText('Box 30')?.closest('li')?.querySelector('[role="img"]');
      if (bar) seen.push(bar.getAttribute('aria-label')!);
    });
    watcher.observe(document.body, { childList: true, subtree: true });
    onTestFinished(() => watcher.disconnect());
    await press('Next');
    await expectText('25 to 48 of 50');

    expect(new Set(seen)).toEqual(new Set(['8 available, 0 yours, 1 taken']));
  });

  test('a product with a lost answer is still there after opening another page', async ({
    api,
    goTo,
    openStock,
    press,
  }) => {
    await openStock();
    await press('Next');
    await expectText('25 to 48 of 50');
    api.losesAnswers = true;
    await press('Reserve 1 Box 30');
    await expectText('The server did not answer. Try again, it will not reserve twice.');
    await goTo('Reservations');
    await goTo('Stock');

    await expectText('1 to 24 of 50');
    await expectText('The server did not answer. Try again, it will not reserve twice.');
    expect(button('Reserve 1 Box 30')).toBeEnabled();
  });

  test('a page you saw before also shows the product with a lost answer', async ({ api, openStock, press }) => {
    await openStock();
    await press('Next');
    await expectText('25 to 48 of 50');
    await press('Previous');
    await expectText('1 to 24 of 50');
    api.losesAnswers = true;
    await press('Reserve 1 Wireless mouse');
    await expectText('The server did not answer. Try again, it will not reserve twice.');
    const seen: boolean[] = [];
    const watcher = new MutationObserver(() => seen.push(screen.queryByText('Wireless mouse') !== null));
    watcher.observe(document.body, { childList: true, subtree: true });
    onTestFinished(() => watcher.disconnect());
    await press('Next');
    await expectText('25 to 48 of 50');

    expect(seen).not.toContain(false);
  });

  test('a new search starts at the first page', async ({ openStock, press, user }) => {
    await openStock();
    await press('Next');
    await expectText('25 to 48 of 50');
    await user.type(screen.getByRole('searchbox'), 'mouse');

    await expectProducts('Wireless mouse');
    await expectText('1 product');
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
  });

  test('a link opens the same search and page', async ({ logIn }) => {
    history.replaceState(null, '', '/?search=box&page=2');
    render(<App />);
    await logIn();

    await expectText('25 to 47 of 47');
    expect(screen.getByRole('searchbox')).toHaveValue('box');
  });

  test('an old link to a page that is gone shows the last one, also after reserving', async ({ logIn, press }) => {
    history.replaceState(null, '', '/?page=9');
    render(<App />);
    await logIn();
    await expectProducts('Box 49', 'Box 50');
    await press('Reserve 1 Box 49');

    await expectAnnounced('Reserved 1 × Box 49');
    await expectStock('8 available, 1 yours, 0 taken');
    await expectProducts('Box 49', 'Box 50');
  });

  test('a page that was gone opens when it is there again', async ({ api, logIn }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const [last] = api.products.splice(48);
    history.replaceState(null, '', '/?page=3');
    render(<App />);
    await logIn();
    await expectText('25 to 48 of 48');
    api.products.push(last);
    await vi.advanceTimersByTimeAsync(5000);

    await expectProducts('Box 49');
  });

  test('a product with a lost answer comes along to the next page, until there is an answer', async ({
    api,
    openStock,
    press,
  }) => {
    await openStock();
    api.losesAnswers = true;
    await press('Reserve 1 Wireless mouse');
    await expectText('The server did not answer. Try again, it will not reserve twice.');
    await press('Next');
    await expectText('25 to 48 of 50');
    expect(products().getAllByRole('listitem')).toHaveLength(25);

    await press('Reserve 1 Wireless mouse');
    await expectAnnounced('Reserved 1 × Wireless mouse');
    await press('Next');
    await expectProducts('Box 49', 'Box 50');
  });
});
