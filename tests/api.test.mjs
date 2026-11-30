import { it, expect, beforeEach, afterEach, vi } from 'vitest'
import { once } from 'node:events'
import { mkdtempSync, unlinkSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { createApp } from '../server/app.mjs'
import { businessDay, openLedger } from '../server/db.mjs'
let server, ledger, url
beforeEach(async () => {
  const a = createApp({
    path: ':memory:',
    key: '',
    clock: () => new Date('2026-01-01T19:00:00Z'),
  })
  ledger = a.ledger
  server = a.app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  url = 'http://127.0.0.1:' + server.address().port + '/api/'
})
afterEach(async () => {
  await new Promise((resolve) => server.close(resolve))
  ledger.close()
})
async function req(p, body) {
  const r = await fetch(
    url + p,
    body === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
  )
  return { status: r.status, data: await r.json() }
}
const say = (text, draftId) => req('intent', { text, draftId })
const save = (draftId) => req('transactions', { draftId, confirmed: true })
it('health and key-free provider status', async () => {
  expect((await req('health')).data.ok).toBe(true)
  expect((await req('providers')).data.groq).toBe('disabled')
})
it('clarification, revision, explicit confirm, idempotent concurrent save and actual daily query', async () => {
  const first = (await say('sold five kg of onions')).data
  expect(first.complete).toBe(false)
  expect((await save(first.draft.id)).status).toBe(422)
  const filled = (await say('500 rupees', first.draft.id)).data
  const revised = (
    await say('Change the amount to 600 rupees', filled.draft.id)
  ).data
  expect((await save(filled.draft.id)).status).toBe(410)
  expect(
    (await req('transactions', { draftId: revised.draft.id, confirmed: false }))
      .status
  ).toBe(400)
  expect((await say('Yes, confirm', revised.draft.id)).data.kind).toBe(
    'confirm'
  )
  expect((await req('summary')).data.count).toBe(0)
  const responses = await Promise.all([
    save(revised.draft.id),
    save(revised.draft.id),
  ])
  expect(responses.map((x) => x.status).sort()).toEqual([200, 201])
  const spent = (await say('Bought tea for 12.50 rupees')).data.draft
  await save(spent.id)
  expect((await req('summary')).data).toEqual({
    sales: 60000,
    expenses: 1250,
    net: 58750,
    count: 2,
    day: '2026-01-02',
  })
  expect((await req('summary?date=2026-01-01')).data.count).toBe(0)
  expect((await req('query', { query: 'net' })).data.answer).toContain('587.5')
  expect((await say('Show my recent transactions')).data.message).toContain(
    'tea'
  )
  expect(
    (await req('transactions')).data.find((r) => r.type === 'SALE').transcript
  ).toBe('sold five kg of onions')
})
it('keeps the preview after storage failure and recovers a lost save response', async () => {
  const { draft } = (await say('Sold tea for 90')).data
  const insert = vi.spyOn(ledger, 'save').mockImplementationOnce(() => { throw new Error('storage full') })
  expect((await save(draft.id)).status).toBe(503)
  insert.mockRestore()
  expect((await save(draft.id)).status).toBe(201)
  expect((await say('yes', draft.id)).data.kind).toBe('confirm')
  expect((await save(draft.id)).data.duplicate).toBe(true)
  expect((await req('summary')).data.count).toBe(1)
})
it('cancelling invalidates the preview', async () => {
  const { draft } = (await say('Sold tea for 50')).data
  await say('cancel', draft.id)
  expect((await save(draft.id)).status).toBe(410)
})
it.each([
  ['intent', { text: ' ' }],
  ['intent', { text: 'sale', language: 'fr' }],
  ['intent', { text: 'x'.repeat(501) }],
  ['query', { query: 'profit' }],
  ['transactions', { confirmed: true, amountPaise: 4 }],
  ['summary?date=2026-02-31', undefined],
])('validates %s', async (p, b) => expect((await req(p, b)).status).toBe(400))
it('assigns the business day at IST midnight', () => {
  expect(businessDay(new Date('2026-01-01T18:29:59Z'))).toBe('2026-01-01')
  expect(businessDay(new Date('2026-01-01T18:30:00Z'))).toBe('2026-01-02')
})
it('persists across independent SQLite connections', async () => {
  const file = join(
    mkdtempSync(join(tmpdir(), 'vyapar-test-')),
    'ledger.sqlite'
  )
  const { draft } = (await say('Sold salt for 10')).data
  const first = openLedger(file)
  first.save(draft)
  first.close()
  const second = openLedger(file)
  try {
    expect(second.get(draft.id).amountPaise).toBe(1000)
  } finally {
    second.close()
    unlinkSync(file)
    rmdirSync(dirname(file))
  }
})
