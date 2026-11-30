/** Smoke-test a running disposable ledger. This creates two explicitly confirmed QA rows. */
import assert from 'node:assert/strict'
const origin = process.argv[2] || 'http://127.0.0.1:3000'
async function json(path, body) {
  const response = await fetch(
    origin + '/api/' + path,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : undefined
  )
  assert.ok(response.ok, path + ' HTTP ' + response.status)
  return response.json()
}
const page = await fetch(origin)
assert.equal(page.status, 200)
const html = await page.text()
assert.ok(html.includes('VyaparVoice AI'))
const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(
  (match) => match[1]
)
assert.ok(assets.length >= 2, 'Expected the built JavaScript and CSS')
for (const asset of assets)
  assert.equal((await fetch(origin + asset)).status, 200)
assert.equal((await json('health')).ok, true)
assert.equal((await json('providers')).groq, 'disabled')
const before = await json('summary')
for (const [text, language, reply] of [
  ['இன்னைக்கு 5 கிலோ அரிசி 500 ரூபாய்க்கு விற்றேன்.', 'ta-IN', 'சரி'],
  ['Bought vegetables for 300 rupees.', 'en-IN', 'Yes, confirm.'],
]) {
  const { draft, complete } = await json('intent', { text, language })
  assert.ok(complete)
  assert.equal(
    (await json('intent', { text: reply, language, draftId: draft.id })).kind,
    'confirm'
  )
  assert.equal(
    (await json('transactions', { draftId: draft.id, confirmed: true }))
      .duplicate,
    false
  )
  assert.equal(
    (await json('transactions', { draftId: draft.id, confirmed: true }))
      .duplicate,
    true
  )
}
const after = await json('summary')
assert.equal(after.sales - before.sales, 50000)
assert.equal(after.expenses - before.expenses, 30000)
assert.equal(after.net - before.net, 20000)
assert.equal(after.count - before.count, 2)
assert.ok(
  (await json('query', { query: 'net' })).answer.includes('net cash flow')
)
console.log(
  'Built assets, key-free API, Tamil sale, English expense, idempotent saves and net cash flow passed.'
)
