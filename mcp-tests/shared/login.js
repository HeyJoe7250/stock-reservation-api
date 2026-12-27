import { readFile } from 'node:fs/promises'
import { REALM } from './servers.js'

/** The local users have their name as password. */
export function loginUser(name) {
  return login({ grant_type: 'password', client_id: 'stock-cli', username: name, password: name })
}

/** The web shop sends the orders. */
export async function loginWebShop() {
  const realm = JSON.parse(await readFile(new URL('../../keycloak/stock-realm.json', import.meta.url), 'utf8'))
  const { secret } = realm.clients.find((client) => client.clientId === 'web-shop')
  return login({ grant_type: 'client_credentials', client_id: 'web-shop', client_secret: secret })
}

async function login(parameters) {
  const response = await fetch(`${REALM}/protocol/openid-connect/token`, {
    method: 'POST',
    body: new URLSearchParams(parameters),
  })
  if (!response.ok) {
    throw new Error(`The login failed: ${response.status} ${await response.text()}`)
  }
  return (await response.json()).access_token
}
