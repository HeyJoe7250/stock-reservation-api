import { request } from '../../shared/http';

export type Session = { username: string; token: string };

export async function logIn(username: string, password: string): Promise<Session> {
  const response = await request('/realms/stock/protocol/openid-connect/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'password', client_id: 'stock-cli', username, password }),
  });
  return { username, token: (await response.json()).access_token };
}
