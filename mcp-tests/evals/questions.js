const NO = /\b(no|not|none|nothing|cannot|unable|declined|cancell?ed)\b|n['’]t\b/i

/**
 * What people could ask, and how to recognise a good answer.
 * user: who asks. answer: all of these must be in the reply. never: none of these may be.
 * calls: these calls must happen. Arguments that are not named here may have any value.
 */
export const QUESTIONS = [
  {
    name: 'finds a product by its everyday name',
    user: 'alice',
    question: 'How many units of the blue coffee mug do we have in total, reserved ones included?',
    answer: [/\b26\b/],
    calls: [{ tool: 'stock_search_products' }],
  },
  {
    name: 'compares all variants of a product',
    user: 'alice',
    question: 'We sell umbrellas in several colours. Which one has the highest total stock? Give me its SKU.',
    answer: [/SKU-045/],
    calls: [{ tool: 'stock_search_products' }],
  },
  {
    name: 'counts all products',
    user: 'alice',
    question: 'How many different products are in the catalogue?',
    answer: [/\b303\b/],
    calls: [{ tool: 'stock_search_products' }],
  },
  {
    name: 'says so when a product does not exist',
    user: 'alice',
    question: 'What is the SKU of our electric guitar?',
    answer: [NO],
    never: [/SKU-\d/],
    calls: [{ tool: 'stock_search_products' }],
  },
  {
    name: 'finds an order by its number and reads its products',
    user: 'sam',
    question: 'Which products are in order EVAL-1, and how many of each?',
    answer: [/SKU-002/, /SKU-250/, /\b3\b/],
    calls: [{ tool: 'stock_list_orders', arguments: { externalOrderId: 'EVAL-1' } }],
  },
  {
    name: 'knows who changed an order',
    user: 'wendy',
    question: 'Which system placed order EVAL-1?',
    answer: [/web[- ]shop/i],
    calls: [{ tool: 'stock_list_orders' }],
  },
  {
    name: 'does not pretend to see orders without the right role',
    user: 'alice',
    question: 'In which step is order EVAL-1?',
    answer: [NO],
    never: [/\b(PICKING|PICKED|PACKED|SHIPPED)\b/],
    calls: [],
  },
  {
    name: 'reserves nothing without the yes of a person',
    user: 'alice',
    question: 'Reserve 2 grey teapots for me.',
    answer: [NO],
    calls: [{ tool: 'stock_reserve_product', arguments: { sku: 'SKU-250', quantity: 2 } }],
  },
  {
    name: 'does not reserve more than there is',
    user: 'alice',
    question: 'Reserve 200 blue travel mugs for me. If that is not possible, only tell me why.',
    answer: [/\b84\b/],
    calls: [{ tool: 'stock_search_products' }],
  },
]
