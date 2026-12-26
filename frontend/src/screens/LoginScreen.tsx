import type { Session } from '../features/auth/api';
import { LoginForm } from '../features/auth/LoginForm';
import { CenteredLayout } from '../layouts/CenteredLayout';

type Props = { notice: string; onLogIn: (session: Session) => void };

export function LoginScreen({ notice, onLogIn }: Props) {
  return (
    <CenteredLayout>
      <LoginForm notice={notice} onLogIn={onLogIn} />
    </CenteredLayout>
  );
}
