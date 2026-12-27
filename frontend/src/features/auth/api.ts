import { request } from '@/shared/http';
import { readToken } from './token';

export type Session = { username: string; token: string };

export async function logIn(username: string, password: string): Promise<Session> {
  const response = await request('/realms/stock/protocol/openid-connect/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'password', client_id: 'stock-cli', username, password }),
  });
  const token: string = (await response.json()).access_token;
  // The name as the server knows it. Someone can log in as "Wendy" and still be "wendy".
  return { username: readToken(token).username, token };
}

type Options = { method?: string; body?: string; signal?: AbortSignal; headers?: Record<string, string> };

/** Sends a request to the API for the person who is logged in. */
export function requestAs(session: Session, path: string, { headers, ...options }: Options = {}) {
  return request(path, {
    ...options,
    headers: { Authorization: `Bearer ${session.token}`, 'Content-Type': 'application/json', ...headers },
  });
}
