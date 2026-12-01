export type Language = 'en-IN' | 'ta-IN'
export type State =
  | 'IDLE'
  | 'LISTENING'
  | 'PROCESSING'
  | 'CLARIFICATION'
  | 'AWAITING_CONFIRMATION'
  | 'SAVING'
  | 'SUCCESS'
  | 'ERROR'
export type Entry = {
  id: string
  type: 'SALE' | 'EXPENSE'
  description: string
  quantity: number | null
  unit: string | null
  amountPaise: number | null
  createdAt: string
  language: Language
  transcript: string
}
export type Intent = {
  kind: string
  draft?: Entry
  complete?: boolean
  semanticReason?: string
  fallbackReason?: string
  engine?: string
  confidence?: number
  message?: string
}
export type Summary = {
  sales: number
  expenses: number
  net: number
  count: number
  day: string
}
export const cash = (p: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(p / 100)
export const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
export async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(
    '/api/' + path,
    body
      ? {
          signal: AbortSignal.timeout(15000),
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : { signal: AbortSignal.timeout(15000) }
  )
  const data = await res.json()
  if (!res.ok)
    throw Object.assign(new Error(data.error || 'Request failed.'), {
      status: res.status,
    })
  return data
}
export interface Recognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  start(): void
  stop(): void
  abort(): void
  onstart: (() => void) | null
  onspeechstart: (() => void) | null
  onspeechend: (() => void) | null
  onnomatch: (() => void) | null
  onresult:
    | ((e: {
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>
      }) => void)
    | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}
declare global {
  interface Window {
    SpeechRecognition?: new () => Recognition
    webkitSpeechRecognition?: new () => Recognition
  }
}
