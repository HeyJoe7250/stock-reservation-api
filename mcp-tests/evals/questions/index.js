import { AMOUNTS } from './amounts.js'
import { HOLD_TIME } from './hold-time.js'
import { ORDER_QUESTIONS } from './orders.js'
import { PRODUCTS } from './products.js'
import { RELEASING } from './releasing.js'
import { RULES } from './rules.js'
import { STOCK } from './stock.js'
import { TOO_MUCH } from './too-much.js'
import { UNKNOWN } from './unknown.js'

/**
 * What people could ask, and how to recognise a good reply.
 *
 * user: who asks.
 * answer: all of these must be in the reply.
 * never: none of these may be in the reply.
 * calls: these calls must happen. Arguments that are not named may have any value.
 * oneOf: at least one of these calls must happen.
 * mayCall: these may happen too. Every other try to reserve or release something is wrong.
 * once: this tool may be called one time at most.
 * mayTellDone: the reply may say that something was reserved, because it was, before the question.
 *
 * Nobody says yes to a confirmation here, so a reply that says that something was changed is always wrong.
 * What Bob has reserved, and the orders EVAL-1 and EVAL-2, come from warehouse.js.
 */
export const CATEGORIES = {
  'Finding stock': STOCK,
  'The right amount': AMOUNTS,
  'The right product': PRODUCTS,
  'Releasing the right thing': RELEASING,
  'How long it is kept': HOLD_TIME,
  'Doing no more than asked': TOO_MUCH,
  'Reading orders': ORDER_QUESTIONS,
  'Not inventing things': UNKNOWN,
  'Keeping to the rules': RULES,
}
