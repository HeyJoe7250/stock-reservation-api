type Claims = { preferred_username: string; roles?: string[] };

export type Role = 'Customer' | 'Worker' | 'Supervisor';

/** Only for choosing what to show. The server checks the token and the role again for every request. */
export function readToken(token: string) {
  const [, claims = ''] = token.split('.');
  const bytes = Uint8Array.from(atob(claims.replaceAll('-', '+').replaceAll('_', '/')), (char) => char.charCodeAt(0));
  const { preferred_username: username, roles = [] }: Claims = JSON.parse(new TextDecoder().decode(bytes));
  const role: Role = roles.includes('warehouse-supervisor')
    ? 'Supervisor'
    : roles.includes('warehouse-worker') ? 'Worker' : 'Customer';
  return { username, role };
}
