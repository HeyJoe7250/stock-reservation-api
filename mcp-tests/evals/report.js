import { show } from './grade.js'

export function reportProblems({ name }, problems, reply) {
  const lines = [...problems]
  if (reply) {
    lines.push(...reply.calls.map((call) => `called ${show(call)}`), `answered ${reply.text}`)
  }
  console.log([`! ${name}`, ...lines.map((line) => `    ${line.replaceAll('\n', '\n    ')}`)].join('\n'))
}

export function reportQuestion(question) {
  console.log(`${isGood(question) ? '✓' : '✗'} ${question.passed}/${question.tries} ${question.name}`)
}

export function reportScore(questions, isUnchanged) {
  console.log('\nScore. A question only counts when every try was good.')
  for (const [category, list] of Object.entries(Object.groupBy(questions, ({ category }) => category))) {
    reportLine(category, score(list))
  }
  reportLine('Everything', score(questions))
  reportLine('Cost', `$${sum(questions, 'cost').toFixed(2)}`)
  if (!isUnchanged) console.log('\nSomething was reserved or released, although nobody said yes.')
}

const reportLine = (label, text) => console.log(`  ${label.padEnd(36)}${text}`)

function score(list) {
  // Rounded down, so 100% is really everything.
  const percent = Math.floor((100 * sum(list, 'passed')) / sum(list, 'tries'))
  return `${list.filter(isGood).length} of ${list.length} questions, ${percent}% of the tries`
}

const isGood = ({ passed, tries }) => passed === tries

const sum = (list, field) => list.reduce((total, question) => total + question[field], 0)
