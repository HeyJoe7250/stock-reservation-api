import { loginWebShop } from '../shared/login.js'
import { API } from '../shared/servers.js'

/** The order that the questions are about. Placing it again changes nothing. */
export async function placeOrder() {
  const order = {
    externalOrderId: 'EVAL-1',
    items: [
      { sku: 'SKU-002', quantity: 1 },
      { sku: 'SKU-250', quantity: 3 },
    ],
  }
  await call('/fulfillment/orders', await loginWebShop(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order),
  })
}

export async function reservationIds(token) {
  return (await call('/reservations', token)).map((reservation) => reservation.id)
}

async function call(path, token, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    headers: { ...options.headers, Authorization: `Bearer ${token}` },
  })
  if (!response.ok) {
    throw new Error(`${path} failed: ${response.status} ${await response.text()}`)
  }
  return response.json()
}
