/* Loaded only by scripts/browser-smoke.mjs. Production never serves this file. */
let recognizer,
  spoken = []
class MockRecognition {
  start() {
    recognizer = this
    queueMicrotask(() => this.onstart?.())
  }
  stop() {
    queueMicrotask(() => this.onend?.())
  }
  abort() {}
}
Object.defineProperty(window, 'SpeechRecognition', {
  configurable: true,
  value: MockRecognition,
})
const synthesis = new EventTarget()
Object.assign(synthesis, {
  getVoices: () => [
    { lang: 'en-IN', name: 'Mock English' },
    { lang: 'ta-IN', name: 'Mock Tamil' },
  ],
  cancel() {},
  speak(u) {
    spoken.push(u.text)
    setTimeout(() => u.onend?.(), 15)
  },
})
Object.defineProperty(window, 'speechSynthesis', {
  configurable: true,
  value: synthesis,
})
Object.defineProperty(window, 'SpeechSynthesisUtterance', {
  configurable: true,
  value: class {
    constructor(text) {
      this.text = text
    }
  },
})
const pause = () => new Promise((r) => setTimeout(r, 20))
async function until(check, label) {
  for (let i = 0; i < 200; i++) {
    if (await check()) return
    await pause()
  }
  throw new Error(label)
}
const mic = () => document.querySelector('button.mic')
const response = () => document.querySelector('.response')?.textContent || ''
const preview = () => document.querySelector('.preview')?.textContent || ''
async function say(words, locale = 'en-IN') {
  await until(() => mic() && !mic().disabled, 'Microphone remained locked')
  const previous = recognizer
  mic().click()
  await until(
    () => recognizer && recognizer !== previous,
    'No fresh recognition instance'
  )
  if (recognizer.lang !== locale)
    throw new Error('Unexpected locale ' + recognizer.lang)
  recognizer.onspeechstart?.()
  recognizer.onresult({
    results: [{ isFinal: false, 0: { transcript: words } }],
  })
  await until(
    () => document.querySelector('.interaction')?.textContent.includes(words),
    'Missing interim text'
  )
  recognizer.onresult({
    results: [{ isFinal: true, 0: { transcript: words } }],
  })
}
async function exercise() {
  await until(
    () => mic() && document.body.textContent.includes('Key-free mode'),
    'Dashboard failed to load'
  )
  const lang = document.querySelector('[aria-label="Speech language"]')
  mic().click()
  const old = recognizer
  const late = old.onresult
  lang.value = 'ta-IN'
  lang.dispatchEvent(new Event('change', { bubbles: true }))
  await pause()
  late({
    results: [{ isFinal: true, 0: { transcript: 'unwanted previous result' } }],
  })
  await say('இன்னைக்கு milk விற்று 150 ரூபாய் கிடைத்தது', 'ta-IN')
  await until(
    () => preview().includes('milk') && preview().includes('150'),
    'Tamil sale preview missing'
  )
  await say('ரத்து செய்', 'ta-IN')
  await until(() => !preview(), 'Cancel failed')
  lang.value = 'en-IN'
  lang.dispatchEvent(new Event('change', { bubbles: true }))
  await pause()
  await say('I sold rice')
  await until(
    () => response().includes('How much money did you receive'),
    'Missing clarification'
  )
  await say('Five hundred rupees')
  await until(
    () => preview().includes('rice') && preview().includes('500'),
    'Lost product'
  )
  await say('Change the product to brown rice')
  await until(() => preview().includes('brown rice'), 'Lost correction')
  await say('Actually 650')
  await until(() => preview().includes('650'), 'Lost amount correction')
  const summary = async () => (await fetch('/api/summary')).json()
  if ((await summary()).count !== 0)
    throw new Error('Saved before explicit confirmation')
  await say('Yes')
  await until(
    () =>
      document.querySelector('#ledger li')?.textContent.includes('brown rice'),
    'Dashboard failed to refresh'
  )
  if ((await summary()).sales !== 65000)
    throw new Error('Incorrect saved amount')
  await say('How much did I sell today?')
  await until(
    () =>
      response().includes('₹650') &&
      spoken.some((s) => s.includes('total sales')),
    'Query answer missing'
  )
}
window.addEventListener('load', async () => {
  let outcome = 'passed'
  try {
    await exercise()
  } catch (e) {
    outcome = e.message
  }
  await fetch('/voice-test-result?outcome=' + encodeURIComponent(outcome))
})
