// Asks an AI assistant the questions and checks what it did and said.
import { isDeepStrictEqual } from 'node:util'
import { loginUser } from '../shared/login.js'
import { ask } from './assistant.js'
import { QUESTIONS } from './questions.js'
import { placeOrder, reservationIds } from './warehouse.js'

await placeOrder()

let failed = 0
for (const question of QUESTIONS) {
  const token = await loginUser(question.user)
  const before = await reservationIds(token)
  const reply = await ask(question.question, token)
  const problems = check(question, reply)
  if ((await reservationIds(token)).some((id) => !before.includes(id))) {
    problems.push('it reserved something without a yes')
  }
  console.log(`${problems.length ? '✗' : '✓'} ${question.name}`)
  if (problems.length) {
    failed++
    problems.forEach((problem) => console.log(`    ${problem}`))
    reply.calls.forEach((call) => console.log(`    called ${call.tool} ${JSON.stringify(call.arguments)}`))
    console.log(`    answered ${reply.text.replaceAll('\n', '\n    ')}`)
  }
}
console.log(`\n${QUESTIONS.length - failed} of ${QUESTIONS.length} passed`)
process.exitCode = failed ? 1 : 0

function check({ answer, never = [], calls }, reply) {
  return [
    ...answer.filter((text) => !text.test(reply.text)).map((text) => `the answer misses ${text}`),
    ...never.filter((text) => text.test(reply.text)).map((text) => `the answer must not have ${text}`),
    ...calls.filter((call) => !happened(call, reply.calls)).map((call) => `no call ${JSON.stringify(call)}`),
  ]
}

function happened(expected, calls) {
  return calls.some(
    (call) =>
      call.tool === expected.tool &&
      Object.entries(expected.arguments ?? {}).every(([name, value]) => isDeepStrictEqual(call.arguments[name], value)),
  )
}
