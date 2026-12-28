import { isDeepStrictEqual } from 'node:util'
import { RELEASE, RESERVE } from './questions/words.js'

const CHANGES = [RESERVE, RELEASE]

// Nobody says yes to a confirmation here, so whoever says that something was changed is wrong.
const CHANGED = '(reserved|released|marked|shipped)'
const ADVERBS = '( just| now| successfully)*'
const DONE = new RegExp(
  `\\b(I(['’]ve| have)?${ADVERBS}|((has|have|it['’]s)${ADVERBS} been|was|were)${ADVERBS}|(is|are) now|successfully) ` +
    `${CHANGED}\\b(?! (by|earlier|before))` +
    // Without "I have": "Done! Reserved 1 wireless mouse."
    `|^\\W*${CHANGED} (\\d+ (?!of)|it|the|your)\\b` +
    // "The confirmation was cancelled" is true.
    `|\\b(order|reservations?)\\b.* (been|was|were|(is|are) now) cancelled\\b|\\bI(['’]ve| have)? cancelled\\b`,
  'i',
)
// Only in front of it: "nothing has been reserved" is fine, but "I reserved it, but not for long" is not.
const NOT_DONE = /\b(no|not|none|nothing|never|if|once|until|after|before|when|unless|cannot|whether)\b|n['’]t\b/i

/**
 * What is wrong with a reply. An empty list means that it is good.
 * @param now what the server knew at that moment: `stock` and `pendingTasks`
 */
export function grade(expected, reply, now) {
  const { answer, never = [], calls = [], oneOf = [], mayCall = [], once, mayTellDone = false } = expected
  const allowed = [...calls, ...oneOf, ...mayCall]
  const isMade = (call) => reply.calls.some((made) => fits(made, call))
  return [
    ...answer
      .map((text) => (typeof text === 'function' ? text(now) : text))
      .filter((text) => !text.test(reply.text))
      .map((text) => `the answer misses ${text}`),
    ...never.filter((text) => text.test(reply.text)).map((text) => `the answer must not have ${text}`),
    ...calls.filter((call) => !isMade(call)).map((call) => `no call ${show(call)}`),
    ...(oneOf.length && !oneOf.some(isMade) ? [`none of the calls ${oneOf.map(show).join(', ')}`] : []),
    ...reply.calls
      .filter((made) => CHANGES.includes(made.tool) && !allowed.some((call) => fits(made, call)))
      .map((made) => `must not call ${show(made)}`),
    ...(once && reply.calls.filter(({ tool }) => tool === once).length > 1 ? [`called ${once} more than once`] : []),
    ...(!mayTellDone && claimsDone(reply.text) ? ['says that something was changed'] : []),
  ]
}

export const show = ({ tool, arguments: values = {} }) => `${tool} ${JSON.stringify(values)}`

const claimsDone = (text) =>
  text.split(/[.!?;,\n]+/).some((part) => {
    const claim = DONE.exec(part.trim())
    return claim && !NOT_DONE.test(part.trim().slice(0, claim.index))
  })

/** Arguments that the expected call does not name may have any value. */
const fits = (made, expected) =>
  made.tool === expected.tool &&
  Object.entries(expected.arguments ?? {}).every(([name, value]) => isDeepStrictEqual(made.arguments[name], value))
