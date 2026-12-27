import type { ReactNode } from 'react';
import { DataProvider } from './DataProvider';
import type { Session } from './features/auth/api';
import { Person } from './features/auth/Person';
import { readToken, type Role } from './features/auth/token';
import { useSession } from './features/auth/useSession';
import { AppLayout } from './layouts/AppLayout';
import { CustomerMenu } from './menus/CustomerMenu';
import { WarehouseMenu } from './menus/WarehouseMenu';
import { ORDERS, PACK, PICK, RESERVATIONS, SHIP, STOCK } from './pages';
import { LoginScreen } from './screens/LoginScreen';
import { OrdersScreen } from './screens/OrdersScreen';
import { ReservationsScreen } from './screens/ReservationsScreen';
import { StockScreen } from './screens/StockScreen';
import { WorkScreen } from './screens/WorkScreen';
import { useAddress } from './shared/address';

type Route = { path: string; show: (session: Session) => ReactNode };

const FOR_CUSTOMERS: Route[] = [
  { path: STOCK.path, show: (session) => <StockScreen session={session} /> },
  { path: RESERVATIONS.path, show: (session) => <ReservationsScreen session={session} /> },
];
// The keys start each page from the beginning, although it is the same component.
const FOR_WORKERS: Route[] = [
  { path: PICK.path, show: (session) => <WorkScreen key="pick" kind="pick" session={session} /> },
  { path: PACK.path, show: (session) => <WorkScreen key="pack" kind="pack" session={session} /> },
  { path: SHIP.path, show: (session) => <WorkScreen key="ship" kind="ship" session={session} /> },
];

/** The first page is where someone starts. */
const ROUTES: Record<Role, Route[]> = {
  Customer: FOR_CUSTOMERS,
  Worker: FOR_WORKERS,
  Supervisor: [...FOR_WORKERS, { path: ORDERS.path, show: (session) => <OrdersScreen session={session} /> }],
};

export function App() {
  const { session, notice, start, end } = useSession();
  const { path } = useAddress();

  if (!session) {
    return <LoginScreen notice={notice} onLogIn={start} />;
  }
  const { role } = readToken(session.token);
  const page = ROUTES[role].find((allowed) => allowed.path === path) ?? ROUTES[role][0];
  const Menu = role === 'Customer' ? CustomerMenu : WarehouseMenu;

  return (
    <DataProvider onSessionExpired={() => end('Your session has ended. Log in again.')}>
      <AppLayout
        menu={<Menu session={session} current={page.path} />}
        person={<Person session={session} onLogOut={() => end()} />}
      >
        {page.show(session)}
      </AppLayout>
    </DataProvider>
  );
}
