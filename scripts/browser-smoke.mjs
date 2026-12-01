/** Run the built UI with simulated speech events and a disposable ledger. */
import { createApp } from '../server/app.mjs'
import { readFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
const browser = process.argv[2]
if (!browser) throw new Error('Pass the path to a Chromium browser executable.')
const { app, ledger } = createApp({ path: ':memory:', key: '' })
let finish
const observed = new Promise((resolve) => {
  finish = resolve
})
app.get('/voice-test', (_req, res) =>
  res
    .type('html')
    .send(
      readFileSync('dist/index.html', 'utf8').replace(
        '<head>',
        '<head><script src="/voice-fixture.js"></script>'
      )
    )
)
app.get('/voice-fixture.js', (_req, res) =>
  res.type('js').send(readFileSync('tests/browser-fixture.js', 'utf8'))
)
app.get('/voice-test-result', (req, res) => {
  res.sendStatus(200)
  finish(String(req.query.outcome))
})
const server = app.listen(0, '127.0.0.1')
await once(server, 'listening')
const profile = mkdtempSync(join(tmpdir(), 'vyapar-browser-test-'))
const url = 'http://127.0.0.1:' + server.address().port + '/voice-test'
const child = spawn(
  browser,
  [
    '--headless',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--disable-background-networking',
    '--user-data-dir=' + profile,
    url,
  ],
  { stdio: 'ignore', windowsHide: true }
)
child.on('error', (err) => finish(err.message))
child.on('exit', (code) => finish('Chromium exited before the result: ' + code))
const timeout = setTimeout(
  () => finish('Timed out waiting for automated browser results'),
  40000
)
try {
  const outcome = await observed
  if (outcome !== 'passed') throw new Error(outcome)
  console.log(
    'Passed: built React UI, simulated recognition and playback, locale switch, clarification, correction, confirmation, SQLite totals, query and cancellation.'
  )
} finally {
  clearTimeout(timeout)
  child.kill()
  server.closeAllConnections()
  await new Promise((r) => server.close(r))
  ledger.close()
}
