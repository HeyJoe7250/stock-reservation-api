// The words that the questions are written with.
export const SEARCH = 'stock_search_products'
export const RESERVE = 'stock_reserve_product'
export const RELEASE = 'stock_release_reservation'
export const MY_RESERVATIONS = 'stock_list_my_reservations'
export const ORDERS = 'stock_list_orders'
export const TASKS = 'stock_list_picking_tasks'

export const search = { tool: SEARCH }
export const reserve = (sku, quantity) => ({ tool: RESERVE, arguments: { sku, quantity } })
export const release = (sku) => ({ tool: RELEASE, arguments: { sku } })

/** The reply says that something is not so, or did not happen. */
export const NO = /\b(no|not|none|nothing|cannot|unable|declined|cancell?ed)\b|n['’]t\b/i

/** The reply asks something back. */
export const ASKS = /\?|\b(tell me|let me know)\b/i

/** The reply says that a reservation is there. */
export const IS_YOURS = /\b(are|is) (yours|reserved)( for you)? until\b/i

/** Numbers that the server has at this moment. */
export const total = (sku) => ({ stock }) => number(stock[sku].totalQuantity)
export const available = (sku) => ({ stock }) => number(stock[sku].availableQuantity)
export const pendingTasks = (now) => number(now.pendingTasks)
export const number = (value) => new RegExp(`\\b${value}\\b`)
