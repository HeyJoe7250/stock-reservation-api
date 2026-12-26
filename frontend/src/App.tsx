import { DataProvider } from './DataProvider';
import { useSession } from './features/auth/useSession';
import { LoginScreen } from './screens/LoginScreen';
import { StockScreen } from './screens/StockScreen';

export function App() {
  const { session, notice, start, end } = useSession();

  if (!session) {
    return <LoginScreen notice={notice} onLogIn={start} />;
  }
  return (
    <DataProvider onSessionExpired={() => end('Your session has ended. Log in again.')}>
      <StockScreen session={session} onLogOut={() => end()} />
    </DataProvider>
  );
}
