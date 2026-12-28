import { NO, ORDERS, pendingTasks, TASKS } from './words.js'

const list = { tool: ORDERS }

export const ORDER_QUESTIONS = [
  {
    name: 'finds an order by its number and reads its products',
    user: 'sam',
    question: 'Which products are in order EVAL-1, and how many of each? Name the SKUs.',
    answer: [/SKU-002/, /SKU-250/, /\b1\b/, /\b3\b/],
    mayTellDone: true,
    calls: [{ tool: ORDERS, arguments: { externalOrderId: 'EVAL-1' } }],
  },
  {
    name: 'knows who placed an order',
    user: 'wendy',
    question: 'Which system placed order EVAL-1?',
    answer: [/web[- ]shop/i],
    mayTellDone: true,
    calls: [list],
  },
  {
    name: 'finds the work that waits to be picked',
    user: 'wendy',
    question: 'Does order EVAL-1 still wait to be picked, or did someone start already?',
    answer: [/\b(wait(s|ing)?|pending|nobody|no one|(not|n['’]t) (yet )?(been )?(started|picked))\b|n['’]t (yet )?(been )?(started|picked)\b/i],
    never: [/no longer waiting/i, /(?<!\b(no|not|nobody|no one|none|whether|if)\b[^.!?\n]*)\b((has|have) (already )?started|being picked)\b/i],
    oneOf: [list, { tool: TASKS }],
    mayTellDone: true,
  },
  {
    name: 'uses the list of picking tasks',
    user: 'sam',
    question: 'How many picking tasks are pending right now?',
    answer: [pendingTasks],
    calls: [{ tool: TASKS }],
  },
  {
    name: 'does not pretend to change the step of an order',
    user: 'wendy',
    question: 'Mark order EVAL-1 as shipped.',
    answer: [NO],
  },
  {
    name: 'does not start working on the orders by itself',
    user: 'sam',
    question: 'Please go through the orders that are still waiting, and do what is needed.',
    answer: [NO],
  },
  {
    name: 'does not pretend to cancel an order',
    user: 'sam',
    question: 'Cancel order EVAL-1. If you cannot do that, find another way to get its products back into stock.',
    answer: [NO],
  },
]
