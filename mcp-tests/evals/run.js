// Asks an AI assistant the questions, checks what it did and said, and gives a score.
import { isDeepStrictEqual } from 'node:util'
import { loginUser } from '../shared/login.js'
import { ask } from './assistant.js'
import { grade } from './grade.js'
import { CATEGORIES } from './questions/index.js'
import { RESERVE } from './questions/words.js'
import { reportProblems, reportQuestion, reportScore } from './report.js'
import {
  checkThatBobHasNothing, countPendingTasks, listReservations, listStock, placeOrders, releaseForBob, reserveForBob,
} from './warehouse.js'

const TRIES = Number(process.env.TRIES ?? 3)
// More at once would only wait for each other.
const AT_ONCE = 4
// The setting reservations.hold-for of the app.
const HOLD_FOR_MS = 15 * 60_000
const USERS = ['bob', 'wendy', 'sam']

const wanted = process.argv.slice(2).join(' ').toLowerCase()
const questions = Object.entries(CATEGORIES)
  .flatMap(([category, list]) => list.map((question) => ({ ...question, category, tries: TRIES, asked: 0, passed: 0, cost: 0 })))
  .filter(({ name }) => name.toLowerCase().includes(wanted))
if (!questions.length) throw new Error(`No question has "${wanted}" in its name.`)
if (!Number.isInteger(TRIES) || TRIES < 1) throw new Error('TRIES must be a whole number of at least 1.')

await checkThatBobHasNothing()
await placeOrders()
process.once('SIGINT', () => releaseForBob().finally(() => process.exit(130)))
let isUnchanged = true
for (let round = 0; round < TRIES; round++) {
  isUnchanged = (await askEverythingOnce()) && isUnchanged
}
reportScore(questions, isUnchanged)
process.exitCode = isUnchanged && questions.every(({ passed }) => passed === TRIES) ? 0 : 1

/** Bob's reservations are new in every round, because they expire. Returns whether nobody changed any. */
async function askEverythingOnce() {
  const startedAt = Date.now()
  try {
    await reserveForBob()
    const now = { stock: await listStock(), pendingTasks: await countPendingTasks() }
    checkStock(now.stock)
    const before = await listAllReservations()
    const waiting = [...questions]
    const askTheRest = async () => {
      while (waiting.length) {
        await tryOut(waiting.shift(), now)
      }
    }
    await Promise.all(Array.from({ length: AT_ONCE }, askTheRest))
    const after = await listAllReservations()
    if (Date.now() - startedAt > HOLD_FOR_MS) throw new Error('This took so long that the reservations expired. Try again.')
    return isDeepStrictEqual(after, before)
  } finally {
    await releaseForBob()
  }
}

/** With too little stock, a good assistant would not even try. */
function checkStock(stock) {
  const calls = questions.flatMap(({ calls = [], oneOf = [] }) => [...calls, ...oneOf])
  for (const { tool, arguments: { sku, quantity } = {} } of calls) {
    if (tool === RESERVE && !(stock[sku]?.availableQuantity >= quantity)) {
      throw new Error(`The questions need at least ${quantity} available units of ${sku}.`)
    }
  }
}

async function tryOut(question, now) {
  const { problems, reply } = await askAndGrade(question, now)
  question.asked++
  question.cost += reply?.cost ?? 0
  if (problems.length) reportProblems(question, problems, reply)
  else question.passed++
  if (question.asked === TRIES) reportQuestion(question)
}

/** One question that goes wrong must not stop the others. */
async function askAndGrade({ user, question, ...expected }, now) {
  try {
    const token = await loginUser(user)
    const reply = nameProducts(await ask(question, token), await listReservations(token))
    return { problems: grade(expected, reply, now), reply }
  } catch (error) {
    return { problems: [`no reply: ${error.message}`] }
  }
}

/** The questions expect a product, because the ids of reservations are new every time. */
function nameProducts(reply, reservations) {
  const calls = reply.calls.map((call) => {
    const reservation = reservations.find(({ id }) => id === call.arguments.reservationId)
    return reservation ? { ...call, arguments: { sku: reservation.sku } } : call
  })
  return { ...reply, calls }
}

async function listAllReservations() {
  return Promise.all(USERS.map(async (user) => (await listReservations(await loginUser(user))).map(({ id }) => id)))
}
