import { it, expect, vi, afterEach } from 'vitest'
import { once } from 'node:events'
import { createApp } from '../server/app.mjs'
let server, ledger, url
async function start(key = '', request = vi.fn(), speechKey='') {
  const instance = createApp({ path: ':memory:', key, request, speechKey })
  ledger = instance.ledger
  server = instance.app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  url = 'http://127.0.0.1:' + server.address().port + '/api/'
}
afterEach(async () => {
  await new Promise((r) => server.close(r))
  ledger.close()
})
const post = async (path, data) =>
  (
    await fetch(url + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
  ).json()
const reply = (text, draftId, language = 'en-IN') =>
  post('intent', { text, draftId, language })
const model = (value) => ({
  ok: true,
  json: async () => ({
    choices: [{ message: { content: JSON.stringify(value) } }],
  }),
})
it('prefers configured semantics even on a known pattern; passes draft context; restricts model-only confirmation', async () => {
  const mock = vi
    .fn()
    .mockResolvedValueOnce(
      model({ type: 'SALE', description: 'black tea', confidence: 0.96 })
    )
    .mockResolvedValueOnce(
      model({ type: 'CORRECTION', description: 'oolong', confidence: 0.95 })
    )
    .mockResolvedValueOnce(model({ type: 'CONFIRMATION' }))
  await start('unit-test', mock)
  const first = await reply('I sold black tea for 500 rupees')
  expect(first.engine).toBe('groq')
  expect(first.confidence).toBe(0.96)
  const revised = await reply('call that oolong', first.draft.id)
  expect(
    JSON.parse(JSON.parse(mock.mock.calls[1][1].body).messages[1].content)
      .pending.description
  ).toBe('black tea')
  expect(revised.draft).toMatchObject({
    description: 'oolong',
    amountPaise: 50000,
    type: 'SALE',
  })
  expect((await reply('maybe later', revised.draft.id)).kind).not.toBe(
    'confirm'
  )
  expect((await (await fetch(url + 'summary')).json()).count).toBe(0)
})
it('uses grounded model quantities but requests missing money', async () => {
  await start('test', async () =>
    model({ type: 'SALE', description: 'lemons', quantity: 3, unit: 'crates' })
  )
  expect(
    (await reply('three crates of lemons went over the counter')).draft
  ).toMatchObject({ quantity: 3, unit: 'crates', amountPaise: null })
})
it('returns a deterministic preview on provider HTTP failure', async () => {
  await start('test', async () => ({ ok: false, status: 429 }))
  const r = await reply('A customer bought tea for 100 rupees')
  expect(r.engine).toBe('deterministic')
  expect(r.draft.description).toBe('tea')
})
it('handles missing product then switched-locale correction, explicit save, query and cancellation', async () => {
  await start()
  const a = await reply('Record a sale of Rs.500')
  expect(a.complete).toBe(false)
  expect(a.message).toContain('Which item')
  const b = await reply('it was hand soap', a.draft.id)
  expect(b.draft.description).toBe('hand soap')
  const c = await reply('தொகையை அறுநூறு ரூபாயாக மாற்று', b.draft.id, 'ta-IN')
  expect(c.message).toContain('பதிவு')
  expect(c.draft.amountPaise).toBe(60000)
  expect((await reply('சரி', c.draft.id, 'ta-IN')).kind).toBe('confirm')
  await post('transactions', { draftId: c.draft.id, confirmed: true })
  const expense = await reply('Paid 200 rupees for diesel')
  await post('transactions', { draftId: expense.draft.id, confirmed: true })
  const sale = await reply('show my recent sales')
  expect(sale.message).toContain('hand soap')
  expect(sale.message).not.toContain('diesel')
  const total = await reply("Tell me today's business summary")
  for (const amount of ['₹600', '₹200', '₹400'])
    expect(total.message).toContain(amount)
  const unsaved = await reply('I sold rice')
  expect(unsaved.message).toBe('How much money did you receive?')
  const filled = await reply('five hundred rupees', unsaved.draft.id)
  expect(filled.draft.description).toBe('rice')
  await reply('ரத்து செய்', filled.draft.id, 'ta-IN')
  expect((await (await fetch(url + 'summary')).json()).count).toBe(2)
})
const clip = (locale = 'ta-IN', mime = 'audio/webm') =>
  fetch(url + 'transcribe?language=' + locale, {
    method: 'POST',
    headers: { 'Content-Type': mime },
    body: Buffer.from('mock recording'),
  })
it('key-free audio endpoint explains the missing provider', async () => {
  await start()
  expect((await clip()).status).toBe(503)
})
it('forwards audio as a multipart clip with the explicit Tamil language', async () => {
  const mock = vi.fn(async () => ({
    ok: true,
    json: async () => ({
      text: 'அரிசி விற்றேன்',
      segments: [{ no_speech_prob: 0.01, avg_logprob: -0.2 }],
    }),
  }))
  await start('test', mock)
  expect(await (await clip()).json()).toEqual({ text: 'அரிசி விற்றேன்' })
  const outbound = mock.mock.calls[0][1]
  expect(mock.mock.calls[0][0].endsWith('/audio/transcriptions')).toBe(true)
  expect(outbound.body.get('prompt')).toContain('தமிழ்')
  expect(outbound.body.get('file').name).toBe('entry.webm')
  expect(outbound.body.get('file').type).toBe('audio/webm')
  expect(outbound.body.get('language')).toBe('ta')
  expect(outbound.body.get('file').size).toBe(14)
  expect(outbound.body.get('model')).toBe('whisper-large-v3-turbo')
  expect((await clip('hi-IN')).status).toBe(400)
  expect((await clip('en-IN', 'application/octet-stream')).status).toBe(400)
})
it('surfaces upstream audio errors without parsing or saving', async () => {
  await start('test', async () => ({ ok: false, status: 401 }))
  const res = await clip()
  expect(res.status).toBe(502)
  expect((await res.json()).error).toContain('401')
  expect(ledger.history('2026-01-01')).toEqual([])
})
it('rejects a low-speech clip even when the provider emits confirmation text', async () => {
  await start('test', async () => ({
    ok: true,
    json: async () => ({
      text: 'yes',
      segments: [{ avg_logprob: -2, no_speech_prob: 0.99 }],
    }),
  }))
  expect((await clip()).status).toBe(502)
})
it('synthesizes Tamil through the backend with an optional credential',async()=>{
 const request=vi.fn(async()=>({ok:true,json:async()=>({audios:['UklGRg==']})}))
 await start('',request,'test-only')
 const r=await fetch(url+'tamil-speech',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:'சரி'})})
 expect(r.status).toBe(200);expect(await r.text()).toBe('RIFF')
 expect(JSON.parse(request.mock.calls[0][1].body).target_language_code).toBe('ta-IN')
})
it('clarifies a low-confidence interpretation without creating a draft',async()=>{
 await start('test',async()=>model({type:'SALE',description:'milk',confidence:.4}))
 const r=await reply('milk ஐநூறு ரூபாய் விற்றேன்',undefined,'ta-IN')
 expect(r.kind).toBe('clarify');expect(r.draft).toBeUndefined()
})
it('understands colloquial Tamil currency in a mixed sale',async()=>{
 await start()
 const r=await reply('milk ஐநூறு ரூவா வித்துட்டேன்',undefined,'ta-IN')
 expect(r.draft).toMatchObject({description:'milk',amountPaise:50000,type:'SALE'})
})
it('distinguishes configured credentials from a rejected upstream request',async()=>{
  await start('unit-test',async()=>({ok:false,status:401}))
  const providers=async()=>(await fetch(url+'providers')).json()
  expect((await providers()).attempts).toEqual({})
  const result=await reply('Sold tea for 25 rupees')
  expect(result.engine).toBe('deterministic')
  expect(result.fallbackReason).toBe('Upstream HTTP error')
  expect((await providers()).attempts['Groq LLM']).toMatchObject({status:401,outcome:'Credential rejected'})
})
it.each([
 ['Innaikku anju kilo arisi ainuru roobaikku vitten','arisi'],
 ['Inneykki anjugilo carrots aynuru roobai vitten','carrots'],
 ['இன்னைக்கு அஞ்சு கிலோ அரிசி ஐநூறு ரூவாய்க்கு வித்தேன்','அரிசி'],
 ['Today I sold five kilos of rice for five hundred rupees','rice'],
])('grounds item, quantity and money from %s',async(text,item)=>{
 await start()
 const r=await reply(text,undefined,'ta-IN')
 expect(r.draft).toMatchObject({type:'SALE',description:item,quantity:5,amountPaise:50000,transcript:text})
})
it('accepts Romanized item evidence with a supported translation',async()=>{
 await start('test',async()=>model({type:'SALE',sourceItem:'arisi',description:'rice',confidence:.91}))
 const r=await reply('anju kilo arisi ainuru roobaikku vitten',undefined,'ta-IN')
 expect(r.engine).toBe('groq');expect(r.draft).toMatchObject({description:'rice',amountPaise:50000})
})
it.each([
 [{type:'OTHER'},'Schema rejection: type'],
 [{type:'SALE',confidence:'high'},'Schema rejection: confidence'],
 [{type:'SALE',sourceItem:'gold'},'Item absent'],
])('explains rejected provider fields',async(value,reason)=>{
 await start('test',async()=>model(value))
 expect((await reply('some garbled sounds')).fallbackReason).toContain(reason)
})
it('preserves partial details and requires the missing price in the next turn',async()=>{
 const request=vi.fn().mockResolvedValueOnce(model({type:'SALE',uncertainField:'amount',confidence:.55})).mockResolvedValueOnce(model({type:'CLARIFICATION',confidence:.98}))
 await start('test',request)
 const a=await reply('rendu kilo mango vitten',undefined,'ta-IN')
 expect(a.complete).toBe(false);expect(a.draft.amountPaise).toBeNull()
 const b=await reply('ainuru roobai',a.draft.id,'ta-IN')
 expect(b.draft).toMatchObject({quantity:2,description:'mango',amountPaise:50000})
})
it('does not infer money from an unclear currency sound',async()=>{
 await start('test',async()=>model({type:'SALE',description:'Arsi',confidence:.8}))
 const r=await reply('Inneykki, Anjugilo Arsi, aynuru-Baekki-Vetre',undefined,'ta-IN')
 expect(r.complete).toBe(false);expect(r.draft.amountPaise).toBeNull()
})
