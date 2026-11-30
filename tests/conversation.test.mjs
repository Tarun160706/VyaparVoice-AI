import { it, expect } from 'vitest'
import { transition } from '../src/machine.ts'
import { parse } from '../server/engine.mjs'
it('walks a microphone clarification and correction through a confirmed save', () => {
  const sequence = [
    'LISTENING',
    'PROCESSING',
    'CLARIFICATION',
    'LISTENING',
    'PROCESSING',
    'AWAITING_CONFIRMATION',
    'LISTENING',
    'PROCESSING',
    'AWAITING_CONFIRMATION',
    'LISTENING',
    'PROCESSING',
    'SAVING',
    'SUCCESS',
  ]
  let state = 'IDLE'
  for (const next of sequence) {
    state = transition(state, next)
    expect(state).toBe(next)
  }
})
it.each([
  ['IDLE', 'SAVING'],
  ['LISTENING', 'SUCCESS'],
  ['SAVING', 'LISTENING'],
  ['ERROR', 'SUCCESS'],
])('blocks transition %s to %s', (current, next) =>
  expect(transition(current, next)).toBe(current)
)
it.each([
  ['change the product to red rice', { description: 'red rice' }],
  ['change quantity to four kilograms', { quantity: 4, unit: 'kilograms' }],
  ['change type to expense', { type: 'EXPENSE' }],
])('corrects %s', (cmd, change) => {
  const d = parse('sold rice for 50').fields
  expect(parse(cmd, d).fields).toEqual({ ...d, ...change })
})
