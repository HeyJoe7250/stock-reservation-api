import { cleanup, render, screen } from '@testing-library/react';
import { describe, expect } from 'vitest';
import { App } from '@/App';
import { expectStock, expectText, reservations, test } from '@/test/app';

describe('logging in and out', () => {
  test('a wrong password shows a message and stays on the login screen', async ({ logIn }) => {
    render(<App />);
    await logIn('alice', 'wrong');

    await expectText('Wrong username or password.');
    expect(screen.queryByText('Wireless mouse')).not.toBeInTheDocument();
  });

  test('an expired login goes back to the login screen with the reason', async ({ api, openStock, press }) => {
    await openStock();
    api.loginsExpired = true;
    await press('Reserve 1 Wireless mouse');

    await expectText('Your session has ended. Log in again.');
    expect(sessionStorage).toHaveLength(0);
  });

  test('stays logged in after a page refresh', async ({ openStock }) => {
    await openStock();
    cleanup();
    render(<App />);

    await expectText('Wireless mouse');
  });

  test('the next user does not see the reservations of the previous one', async ({ api, openStock, goTo, press, logIn }) => {
    api.reserveAs('alice', 'SKU-001', 2);
    await openStock('alice');
    await goTo('Reservations');
    expect(reservations().getByText('Mechanical keyboard')).toBeInTheDocument();
    await press('Log out');
    await logIn('bob');

    await expectText(/You have nothing reserved/);
    await goTo('Stock');
    await expectStock('3 available, 0 yours, 2 taken');
  });
});
