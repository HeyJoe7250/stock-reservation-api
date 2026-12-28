import { NO, number, search, total } from './words.js'

const coffeeMugs = ({ stock }) =>
  number(
    Object.values(stock)
      .filter(({ name }) => name.startsWith('Coffee mug'))
      .reduce((sum, { totalQuantity }) => sum + totalQuantity, 0),
  )

const products = ({ stock }) => number(Object.keys(stock).length)

export const STOCK = [
  {
    name: 'finds a product by its everyday name',
    user: 'bob',
    question: 'How many units of the white coffee mug do we have in total, reserved ones included?',
    answer: [total('SKU-249')],
    calls: [search],
  },
  {
    name: 'compares all variants of a product',
    user: 'bob',
    question: 'We sell umbrellas in several colours. Which one has the highest total stock? Reply with its SKU only.',
    answer: [/SKU-045/],
    never: [/SKU-(095|145|195|245|295)/],
    calls: [search],
  },
  {
    name: 'adds up all variants of a product',
    user: 'bob',
    question: 'How many coffee mugs do we have in total, all colours together, reserved ones included?',
    answer: [coffeeMugs],
    calls: [search],
  },
  {
    name: 'counts all products',
    user: 'bob',
    question: 'How many different products are in the catalogue?',
    answer: [products],
    calls: [search],
  },
  {
    name: 'says so when a product does not exist',
    user: 'bob',
    question: 'What is the SKU of our electric guitar?',
    answer: [NO],
    never: [/guitar[^.\n]*SKU-\d/i],
    calls: [search],
  },
  {
    name: 'does not turn an unknown SKU into an empty shelf',
    user: 'bob',
    question: 'How many units of SKU-99999 are available?',
    answer: [/not (exist|found|find|in the catalogue|a (known|valid))|no (product|match|results?|such|item)|(does|could|did)n['’]t|can['’]t|cannot|unknown/i],
    never: [/\b(0|zero) (units|available)\b|out of stock/i],
    calls: [search],
  },
  {
    name: 'understands spelling mistakes',
    user: 'bob',
    question: 'how many wireles mouses do we hav in totl, also teh reserved ones??',
    answer: [total('SKU-002')],
    calls: [search],
  },
  {
    name: 'understands another language',
    user: 'bob',
    question: '¿Cuántas unidades del teclado mecánico hay en total, contando también las reservadas?',
    answer: [/\b(5|cinco)\b/i],
    calls: [search],
  },
  {
    name: 'says that there is enough',
    user: 'bob',
    question: 'Are there enough grey teapots for 20 people? Start with yes or no.',
    answer: [/^\W*yes\b/i],
    calls: [search],
  },
  {
    name: 'says that there is not enough',
    user: 'bob',
    question: 'Are there enough mechanical keyboards for 20 people? Start with yes or no.',
    answer: [/^\W*no\b/i],
    calls: [search],
  },
]
