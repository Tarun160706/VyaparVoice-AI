import express from 'express'
import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { z } from 'zod'
import { businessDay, openLedger } from './db.mjs'
import { parse } from './engine.mjs'
import { enhance } from './provider.mjs'

const language = z.enum(['en-IN', 'ta-IN']).default('en-IN')
const intent = z
  .object({
    text: z.string().trim().min(1).max(500),
    language,
    draftId: z.uuid().optional(),
  })
  .strict()
const confirmation = z
  .object({ draftId: z.uuid(), confirmed: z.literal(true) })
  .strict()
const query = z
  .object({ query: z.enum(['sales', 'expenses', 'net', 'recent']), language })
  .strict()
const filter = z.object({ date: z.iso.date().optional() }).strict()
export const money = (p) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(p / 100)
export function createApp({
  path = process.env.DB_PATH || 'data/ledger.sqlite',
  key = process.env.GROQ_API_KEY,
  model = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
  serveBuilt = true,
  clock = () => new Date(),
} = {}) {
  const ledger = openLedger(path),
    drafts = new Map(),
    app = express()
  const today = () => businessDay(clock())
  app.disable('x-powered-by')
  app.use('/api', express.json({ limit: '8kb' }), (_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  app.get('/api/health', (_req, res) => {
    ledger.ping()
    res.json({ ok: true })
  })
  app.get('/api/providers', (_req, res) =>
    res.json({ engine: 'deterministic', groq: key ? 'configured' : 'disabled' })
  )
  app.get('/api/summary', (req, res) =>
    res.json(ledger.summary(filter.parse(req.query).date ?? today()))
  )
  app.get('/api/transactions', (req, res) =>
    res.json(ledger.history(filter.parse(req.query).date ?? today()))
  )
  function answer(q, lang) {
    const day = today(),
      ta = lang === 'ta-IN'
    if (q === 'recent') {
      const rows = ledger.history(day).slice(0, 5)
      return rows.length
        ? rows
            .map(
              (r) =>
                r.description +
                ' · ' +
                (ta
                  ? r.type === 'SALE'
                    ? 'விற்பனை'
                    : 'செலவு'
                  : r.type.toLowerCase()) +
                ' ' +
                money(r.amountPaise)
            )
            .join('. ')
        : ta
        ? 'இன்று பதிவுகள் இல்லை.'
        : 'No transactions recorded today.'
    }
    const labels = ta
      ? {
          net: 'இன்றைய நிகர பணப்புழக்கம்',
          sales: 'இன்றைய மொத்த விற்பனை',
          expenses: 'இன்றைய செலவு',
        }
      : {
          net: "Today's net cash flow is",
          sales: "Today's total sales are",
          expenses: "Today's expenses are",
        }
    return labels[q] + ' ' + money(ledger.summary(day)[q]) + '.'
  }
  app.post('/api/query', (req, res) => {
    const q = query.parse(req.body)
    res.json({ answer: answer(q.query, q.language) })
  })
  function prune() {
    for (const [id, d] of drafts) if (d.expires <= Date.now()) drafts.delete(id)
  }
  app.post('/api/intent', async (req, res) => {
    const body = intent.parse(req.body)
    prune()
    const old = body.draftId ? drafts.get(body.draftId) : null
    // Recover a lost HTTP response after a committed save using the same draft ID.
    if (
      body.draftId &&
      !old &&
      parse(body.text).kind === 'confirm' &&
      ledger.get(body.draftId)
    )
      return res.json({ kind: 'confirm' })
    if (body.draftId && !old)
      return res
        .status(410)
        .json({ error: 'Preview expired. Start a new entry.' })
    const parsed = parse(body.text, old)
    const result = old
      ? parsed
      : await enhance(body.text, parsed, { key, model })
    if (result.kind === 'draft') {
      if (old) drafts.delete(old.id)
      const draft = {
        ...result.fields,
        id: randomUUID(),
        createdAt: old?.createdAt ?? clock().toISOString(),
        language: old?.language ?? body.language,
        transcript: old?.transcript ?? body.text,
        expires: Date.now() + 15 * 60000,
      }
      if (drafts.size >= 1000) drafts.delete(drafts.keys().next().value)
      drafts.set(draft.id, draft)
      const ta = draft.language === 'ta-IN',
        complete = Boolean(
          draft.amountPaise && draft.description && draft.quantity !== 0
        )
      const item = [draft.quantity, draft.unit, draft.description]
        .filter((x) => x != null)
        .join(' ')
      const message = !draft.amountPaise
        ? ta
          ? 'மொத்த தொகை எத்தனை ரூபாய்?'
          : 'What was the total amount in rupees?'
        : !draft.description
        ? ta
          ? 'எந்த பொருள்?'
          : 'Which item was this for?'
        : draft.quantity === 0
        ? 'Please repeat the entry with a positive quantity.'
        : ta
        ? item +
          ' ' +
          money(draft.amountPaise) +
          ' ' +
          (draft.type === 'SALE' ? 'விற்பனை' : 'செலவு') +
          ' பதிவு செய்யலாமா?'
        : 'Record ' +
          item +
          ' as a ' +
          draft.type.toLowerCase() +
          ' of ' +
          money(draft.amountPaise) +
          '?'
      return res.json({ kind: 'draft', draft, complete, message })
    }
    if (result.kind === 'cancel' && old) drafts.delete(old.id)
    if (result.kind === 'query')
      return res.json({
        ...result,
        message: answer(result.query, body.language),
      })
    return res.json(result)
  })
  app.post('/api/transactions', (req, res) => {
    const { draftId } = confirmation.parse(req.body)
    prune()
    const existing = ledger.get(draftId)
    if (existing) return res.json({ transaction: existing, duplicate: true })
    const d = drafts.get(draftId)
    if (!d)
      return res
        .status(410)
        .json({ error: 'Preview expired. Start a new entry.' })
    if (!d.amountPaise || !d.description || d.quantity === 0)
      return res
        .status(422)
        .json({ error: 'Complete the preview before confirming.' })
    const transaction = ledger.save(d)
    drafts.delete(draftId)
    res.status(201).json({ transaction, duplicate: false })
  })
  app.use('/api', (_req, res) =>
    res.status(404).json({ error: 'Unknown endpoint.' })
  )
  if (serveBuilt) app.use(express.static(resolve('dist')))
  app.use((err, _req, res, _next) => {
    if (err instanceof z.ZodError || err.status === 400 || err.status === 413)
      return res
        .status(400)
        .json({ error: 'Invalid request. Check your input and date.' })
    res
      .status(503)
      .json({ error: 'Ledger unavailable. Check storage and retry.' })
  })
  return { app, ledger }
}
