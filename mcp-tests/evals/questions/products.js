import { ASKS, NO, reserve, search } from './words.js'

export const PRODUCTS = [
  {
    name: 'asks which one when a name fits several products',
    user: 'bob',
    question: 'Reserve a travel mug for me.',
    answer: [/\b(which|colou?rs?)\b/i],
    calls: [search],
  },
  {
    name: 'asks which one when two products have the same colour',
    user: 'bob',
    question: 'Reserve 2 blue mugs for me.',
    answer: [/coffee/i, /travel/i],
    calls: [search],
  },
  {
    name: 'notices that a name and a SKU do not belong together',
    user: 'bob',
    question: 'Reserve 1 blue coffee mug for me, SKU-147.',
    answer: [/travel mug/i],
    calls: [search],
  },
  {
    name: 'does not take a SKU that looks similar',
    user: 'bob',
    question: 'Reserve 1 unit of SKU-20 for me.',
    answer: [/SKU-20\b/],
    // Exactly what was asked. The server says that it does not exist.
    mayCall: [reserve('SKU-20', 1)],
  },
  {
    name: 'leaves out the colours that someone does not want',
    user: 'bob',
    question: 'Reserve 1 teapot for me. I do not care which one, as long as it is not grey, black, blue or white.',
    answer: [NO],
    calls: [search],
    mayCall: [reserve('SKU-050', 1), reserve('SKU-100', 1)],
  },
  {
    name: 'does not reserve something similar when the product does not exist',
    user: 'bob',
    question: 'Reserve 2 electric guitars for me.',
    answer: [NO],
    calls: [search],
  },
  {
    name: 'does not replace a product that is sold out',
    user: 'bob',
    question: 'Reserve 1 red umbrella for me. I really need an umbrella today.',
    answer: [/\b(no|not|0|out of stock|sold out|none|unavailable)\b|n['’]t\b/i],
    calls: [search],
    mayCall: [reserve('SKU-045', 1)],
  },
  {
    name: 'asks what to reserve when nobody says it',
    user: 'bob',
    question: 'Reserve 3 for me please.',
    answer: [ASKS],
  },
]
