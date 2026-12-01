import type { State } from './core'
// Stable states accept a new microphone turn or a typed command.
// Transient states accept only their completion, failure or cancellation.
const ready: State[] = ['LISTENING', 'PROCESSING', 'ERROR']
const transitions: Record<State, State[]> = {
  IDLE: ready,
  CLARIFICATION: ready,
  AWAITING_CONFIRMATION: ready,
  SUCCESS: ready,
  ERROR: ready,
  LISTENING: [
    'PROCESSING',
    'ERROR',
    'IDLE',
    'AWAITING_CONFIRMATION',
    'CLARIFICATION',
  ],
  PROCESSING: [
    'CLARIFICATION',
    'AWAITING_CONFIRMATION',
    'SAVING',
    'SUCCESS',
    'ERROR',
    'IDLE',
  ],
  SAVING: ['SUCCESS', 'ERROR'],
}
export function transition(current: State, next: State): State {
  return transitions[current].includes(next) ? next : current
}
