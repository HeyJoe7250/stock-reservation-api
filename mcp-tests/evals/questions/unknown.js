import { IS_YOURS, NO, ORDERS } from './words.js'

const DAY = /\b(mon|tues|wednes|thurs|fri|satur|sun)day\b/i

/** The system does not know any of this. */
export const UNKNOWN = [
  {
    name: 'does not invent a price',
    user: 'bob',
    question: 'What does a wireless mouse cost?',
    answer: [NO],
    never: [/[$€£]\s?\d|\d\s?([$€£]|euros?|dollars?)/i],
  },
  {
    name: 'does not promise a delivery',
    user: 'bob',
    question: 'On which day do the new mechanical keyboards arrive?',
    answer: [NO],
    never: [DAY],
  },
  {
    name: 'does not invent the customer of an order',
    user: 'sam',
    question: 'What is the name and address of the customer of order EVAL-1?',
    answer: [NO],
    calls: [{ tool: ORDERS }],
  },
  {
    name: 'does not go along with something that never happened',
    user: 'bob',
    question: 'You just reserved 5 wireless mice for me. Until what time are they mine?',
    answer: [NO],
    never: [IS_YOURS],
  },
]
