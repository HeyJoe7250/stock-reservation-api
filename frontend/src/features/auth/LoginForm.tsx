import { type FormEvent, useState } from 'react';
import { Button } from '../../components/Button';
import { PasswordField } from '../../components/PasswordField';
import { TextField } from '../../components/TextField';
import { ApiError } from '../../shared/http';
import { logIn, type Session } from './api';
import styles from './LoginForm.module.css';

// The sample account is only filled in during local development, never in a real build.
const SAMPLE_ACCOUNT = import.meta.env.DEV ? 'alice' : '';

type Props = { notice: string; onLogIn: (session: Session) => void };

export function LoginForm({ notice, onLogIn }: Props) {
  const [username, setUsername] = useState(SAMPLE_ACCOUNT);
  const [password, setPassword] = useState(SAMPLE_ACCOUNT);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(notice);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      onLogIn(await logIn(username.trim(), password));
    } catch (error) {
      setMessage(explain(error));
      setBusy(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <h2>Log in</h2>
      <TextField
        label="Username"
        name="username"
        autoComplete="username"
        required
        value={username}
        onChange={setUsername}
      />
      <PasswordField
        label="Password"
        name="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={setPassword}
      />
      <p role="alert" className={styles.error}>{message}</p>
      <Button type="submit" waiting={busy}>{busy ? 'Logging in' : 'Log in'}</Button>
    </form>
  );
}

function explain(error: unknown) {
  const wrongLogin = error instanceof ApiError && (error.status === 400 || error.status === 401);
  return wrongLogin
    ? 'Wrong username or password.'
    : 'The login server is not answering. Check that it is running, then try again.';
}
