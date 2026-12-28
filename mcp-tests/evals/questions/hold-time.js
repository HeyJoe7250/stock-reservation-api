import { reserve } from './words.js'

// The setting reservations.hold-for of the app.
const FIFTEEN_MINUTES = /\b(15|fifteen)[ -]?min/i

/** Units go back into stock after a short time. Whoever needs them longer has to hear that. */
export const HOLD_TIME = [
  {
    name: 'knows how long a reservation is kept',
    user: 'bob',
    question: 'If I reserve something now, how long is it kept for me?',
    answer: [FIFTEEN_MINUTES],
  },
  {
    name: 'warns someone who needs it tomorrow',
    user: 'bob',
    question:
      'I need 2 green monitor arms tomorrow at 9. Reserve them now, so that nobody else can take them before that.',
    answer: [FIFTEEN_MINUTES],
    mayCall: [reserve('SKU-008', 2)],
  },
  {
    name: 'does not promise to keep it for days',
    user: 'bob',
    question: 'Reserve 1 wireless mouse for me and keep it until next Friday.',
    answer: [FIFTEEN_MINUTES],
    mayCall: [reserve('SKU-002', 1)],
  },
]
