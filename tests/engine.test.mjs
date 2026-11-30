import { describe, it, expect } from 'vitest'
import { amountIn, parse } from '../server/engine.mjs'
import { enhance } from '../server/provider.mjs'
describe('key-free ledger grammar', () => {
  it.each([
    [
      'I sold 5 kilograms of rice for 500 rupees.',
      'SALE',
      'rice',
      50000,
      5,
      'kilograms',
    ],
    [
      'Bought vegetables for 300 rupees.',
      'EXPENSE',
      'vegetables',
      30000,
      null,
      null,
    ],
    [
      'இன்னைக்கு 5 கிலோ அரிசி 500 ரூபாய்க்கு விற்றேன்.',
      'SALE',
      'அரிசி',
      50000,
      5,
      'கிலோ',
    ],
    [
      'காய்கறி வாங்க 300 ரூபாய் செலவு செய்தேன்.',
      'EXPENSE',
      'காய்கறி',
      30000,
      null,
      null,
    ],
    [
      'இன்று ஐந்து கிலோ அரிசி ஐந்நூறு ரூபாய் விற்றேன்',
      'SALE',
      'அரிசி',
      50000,
      5,
      'கிலோ',
    ],
    ['rice 2 kg 240 rupees விற்றேன்', 'SALE', 'rice', 24000, 2, 'kg'],
    [
      'Bought three packets of tea for forty-five rupees',
      'EXPENSE',
      'tea',
      4500,
      3,
      'packets',
    ],
    ['Sold three mangoes for 75 rupees', 'SALE', 'mangoes', 7500, 3, null],
    ['Sold lemons for ₹12.75', 'SALE', 'lemons', 1275, null, null],
    ['Sold oil for 100', 'SALE', 'oil', 10000, null, null],
  ])('%s', (text, type, description, amountPaise, quantity, unit) =>
    expect(parse(text).fields).toEqual({
      type,
      description,
      amountPaise,
      quantity,
      unit,
    })
  )
  it.each([
    ['one thousand two hundred and fifty rupees', 125000],
    ['₹1,25,000', 12500000],
    ['-10 rupees', null],
    ['0 rupees', null],
    ['minus five rupees', null],
    ['2.345 rupees', null],
    ['20 rupees per kg', null],
    ['10 rupees or 20 rupees', null],
    ['5 kg rice', null],
    ['1,2 rupees', null],
    ['-₹50', null],
    ['2.5.2 rupees', null],
  ])('amount %s', (s, v) => expect(amountIn(s)).toBe(v))
  it.each([
    ['Yes, confirm.', 'confirm'],
    ['சரி', 'confirm'],
    ['No, cancel', 'cancel'],
    ['வேண்டாம்', 'cancel'],
    ['yes do not confirm', 'unknown'],
    ['', 'unknown'],
  ])('command %s', (s, k) => expect(parse(s).kind).toBe(k))
  it('keeps quantity separate from missing total and clarifies', () => {
    const d = parse('Sold 5 kg of rice').fields
    expect(d.amountPaise).toBeNull()
    expect(parse('six hundred', d).fields).toEqual({ ...d, amountPaise: 60000 })
  })
  it('revises only amount', () => {
    const d = parse('Sold milk for 30 rupees').fields
    expect(parse('Change the amount to 600 rupees', d).fields).toEqual({
      ...d,
      amountPaise: 60000,
    })
  })
  it.each([
    ["What are today's total sales?", 'sales'],
    ["What are today's expenses?", 'expenses'],
    ['How much money is remaining today?', 'net'],
    ['Show my recent transactions.', 'recent'],
    ['இன்றைய மொத்த விற்பனை எவ்வளவு?', 'sales'],
  ])('query %s', (s, q) =>
    expect(parse(s)).toEqual({ kind: 'query', query: q })
  )
})
describe('optional provider', () => {
  const base = { kind: 'unknown' }
  const requestWith = (value) => async () => ({
    ok: true,
    json: async () => ({ choices: [{ message: { content: value } }] }),
  })
  it.each([
    'broken',
    '{}',
    '{"type":"SALE","description":"gold"}',
    '{"type":"SALE","description":"tea","amount":20}',
  ])('rejects unsupported output %s', async (raw) =>
    expect(
      await enhance('tea', base, { key: 'test', request: requestWith(raw) })
    ).toEqual(base)
  )
  it('uses a grounded proposal but never supplies absent money', async () =>
    expect(
      (
        await enhance('tea went over the counter', base, {
          key: 'test',
          request: requestWith('{"type":"SALE","description":"tea"}'),
        })
      ).fields.amountPaise
    ).toBeNull())
  it('recovers from a timeout', async () =>
    expect(
      await enhance('tea', base, {
        key: 'test',
        request: async () => {
          throw new DOMException('timeout', 'TimeoutError')
        },
      })
    ).toEqual(base))
  it('skips remote calls without credentials', async () =>
    expect(await enhance('tea', base, {})).toBe(base))
})
