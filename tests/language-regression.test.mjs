import { it, expect } from 'vitest'
import { parse } from '../server/engine.mjs'
it.each([
  [
    'Today I sold five kilos of rice for five hundred rupees.',
    'SALE',
    'rice',
    50000,
    5,
  ],
  ['Record a sale of 250 rupees for milk.', 'SALE', 'milk', 25000, null],
  [
    'A customer bought three packets of biscuits for 60 rupees.',
    'SALE',
    'biscuits',
    6000,
    3,
  ],
  [
    'I received 450 rupees from selling vegetables.',
    'SALE',
    'vegetables',
    45000,
    null,
  ],
  ['Add 100 rupees for tea sales.', 'SALE', 'tea', 10000, null],
  ['Paid 200 rupees for electricity.', 'EXPENSE', 'electricity', 20000, null],
  [
    'I purchased vegetables for 300 rupees.',
    'EXPENSE',
    'vegetables',
    30000,
    null,
  ],
  [
    'I spent 150 rupees on transportation.',
    'EXPENSE',
    'transportation',
    15000,
    null,
  ],
  [
    'Record an expense of 700 rupees for supplies.',
    'EXPENSE',
    'supplies',
    70000,
    null,
  ],
  [
    'Please log a sale of Rs.325 for fresh coriander.',
    'SALE',
    'fresh coriander',
    32500,
    null,
  ],
  [
    'This morning, I paid INR 75.50 for bus fare.',
    'EXPENSE',
    'bus fare',
    7550,
    null,
  ],
  [
    'CUSTOMERS BOUGHT two bags of black tea for Rs90!',
    'SALE',
    'black tea',
    9000,
    2,
  ],
  [
    'இன்னைக்கு அரிசி விற்று 500 ரூபாய் கிடைத்தது.',
    'SALE',
    'அரிசி',
    50000,
    null,
  ],
  ['500 ரூபாய்க்கு அரிசி விற்றேன்.', 'SALE', 'அரிசி', 50000, null],
  ['ஐந்து கிலோ அரிசி ஐநூறு ரூபாய்க்கு விற்றேன்.', 'SALE', 'அரிசி', 50000, 5],
  ['பெட்ரோலுக்கு 200 ரூபாய் செலவு.', 'EXPENSE', 'பெட்ரோல்', 20000, null],
  ['இன்னைக்கு milk விற்று 150 ரூபாய் கிடைத்தது.', 'SALE', 'milk', 15000, null],
  [
    'இன்று ரெண்டு கிலோ தக்காளி நூறு ரூபாய் வித்தேன்'.normalize('NFD'),
    'SALE',
    'தக்காளி',
    10000,
    2,
  ],
])('extracts %s', (text, type, description, amountPaise, quantity) =>
  expect(parse(text).fields).toMatchObject({
    type,
    description,
    amountPaise,
    quantity,
  })
)
it.each([
  ['How much did I sell today?', 'sales'],
  ['What are my expenses?', 'expenses'],
  ['How much money is left?', 'net'],
  ["Tell me today's business summary.", 'summary'],
  ['Show my recent sales.', 'recentSales'],
  ['How much did I spend today?', 'expenses'],
  ['இன்னைக்கு எவ்வளவு செலவு?', 'expenses'],
  ['இன்னைக்கு எவ்வளவு பணம் மீதம் இருக்கு?', 'net'],
])('queries %s', (q, k) => expect(parse(q).query).toBe(k))
it('keeps slots across a missing item/amount and different correction phrasings', () => {
  let d = parse('sold rice').fields
  expect(d.amountPaise).toBeNull()
  d = parse('five hundred rupees', d).fields
  expect(d.description).toBe('rice')
  d = parse('change the item', d).fields
  expect(d.amountPaise).toBe(50000)
  d = parse('it was green tea', d).fields
  expect(d.description).toBe('green tea')
  expect(parse('actually 650', d).fields.amountPaise).toBe(65000)
  expect(parse('மாற்று', d).kind).toBe('clarify')
  expect(parse('பொருளை பால் என்று மாற்று', d).fields.description).toBe('பால்')
  expect(parse('தொகையை அறுநூறு ரூபாயாக மாற்று', d).fields.amountPaise).toBe(
    60000
  )
  expect(parse('ரத்து செய்', d).kind).toBe('cancel')
})
