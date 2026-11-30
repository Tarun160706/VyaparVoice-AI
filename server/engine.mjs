const values = new Map()
function words(list, numbers) {
  list.split(' ').forEach((word, i) => values.set(word, numbers[i]))
}
words(
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen',
  Array.from({ length: 20 }, (_, i) => i)
)
words(
  'twenty thirty forty fifty sixty seventy eighty ninety',
  [20, 30, 40, 50, 60, 70, 80, 90]
)
words(
  'பூஜ்யம் ஒன்று இரண்டு மூன்று நான்கு ஐந்து ஆறு ஏழு எட்டு ஒன்பது பத்து',
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
)
words(
  'இருபது முப்பது நாற்பது ஐம்பது அறுபது எழுபது எண்பது தொண்ணூறு',
  [20, 30, 40, 50, 60, 70, 80, 90]
)
words(
  'இருநூறு முந்நூறு முன்னூறு நானூறு ஐந்நூறு ஐநூறு அறுநூறு எழுநூறு எண்ணூறு',
  [200, 300, 300, 400, 500, 500, 600, 700, 800]
)
const scales = new Map(
  Object.entries({
    hundred: 100,
    நூறு: 100,
    thousand: 1000,
    ஆயிரம்: 1000,
    lakh: 100000,
  })
)
function normalize(input) {
  let text = input
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/(?<=\d),(?=\d)/g, '')
    .replace(/([a-z])-([a-z])/g, '$1 $2')
    .replace(/[!?;,]/g, ' ')
    .replace(/\.(?!\d)/g, ' ')
    .trim()
  const tokens = text.split(/\s+/),
    output = []
  for (let i = 0; i < tokens.length; i++) {
    if (!values.has(tokens[i]) && !scales.has(tokens[i])) {
      output.push(tokens[i])
      continue
    }
    let total = 0,
      group = 0
    for (; i < tokens.length; i++) {
      const word = tokens[i]
      if (values.has(word)) group += values.get(word)
      else if (scales.get(word) === 100) group = (group || 1) * 100
      else if (scales.has(word)) {
        total += (group || 1) * scales.get(word)
        group = 0
      } else if (word === 'and' && values.has(tokens[i + 1])) continue
      else break
    }
    output.push(String(total + group))
    i--
  }
  return output.join(' ')
}
const money =
  /(?:₹\s*|(?:rs|inr|rupees)\s+)(-?\d+(?:\.\d+)?)|(-?\d+(?:\.\d+)?)\s*(?:rupees?|rs\b|inr\b|ரூபாய்க்கு|ரூபாய்கள்|ரூபாய்|ரூபா|ரூ)/gi
const currencyFree =
  /(?:\bfor|\bamount to|\bamount is)\s+(-?\d+(?:\.\d+)?)\s*$/i
const quantity =
  /(\d+(?:\.\d+)?)\s*(kilograms?|kilos?|kgs?|grams?|litres?|liters?|pieces?|packets?|bags?|bottles?|dozen|கிலோ|லிட்டர்|கிராம்|பாக்கெட்)(?![a-z])/i
const sale = /\b(?:sold|sale|sales|vitten|vithen)\b|விற்றேன்|வித்தேன்|விற்பனை/i
const expense =
  /\b(?:bought|purchased|paid|spent|expense|vaanginen|vanginen)\b|வாங்கினேன்|வாங்க|செலவு/i
const filler =
  /\b(?:i|we|today|for|of|the|a|on|made|some|worth|an|sold|sale|sales|vitten|vithen|bought|purchased|paid|spent|expense|vaanginen|vanginen|innaiku|ku)\b|இன்னைக்கு|இன்று|இன்றைக்கு|விற்றேன்|வித்தேன்|விற்பனை|வாங்கினேன்|வாங்க|செலவு|செய்தேன்/gi
export function amountIn(text, bare = false) {
  const grouped = String(text).match(/\d[\d,]*,\d[\d,]*/g) ?? []
  if (
    grouped.some(
      (n) => !/^\d{1,3}(?:,\d{3})+$|^\d{1,2}(?:,\d{2})*,\d{3}$/.test(n)
    )
  )
    return null
  const s = normalize(text)
  const hits = [...s.matchAll(money)]
  if (
    /-\s*(?:₹|rs|inr)|\d\.\d+\.\d|(?:₹|rs|inr)\s*\.\d|(?:^|\s)\.\d+\s*(?:rupees?|ரூ)/i.test(
      s
    )
  )
    return null
  if (
    hits.length > 1 ||
    /\b(?:minus|negative|per|each)\b|\/\s*(?:kg|litre)/.test(s)
  )
    return null
  const raw =
    hits[0]?.[1] ??
    hits[0]?.[2] ??
    s.match(currencyFree)?.[1] ??
    (bare ? s.match(/^-?\d+(?:\.\d+)?$/)?.[0] : null)
  if (!raw || !/^\d+(?:\.\d{1,2})?$/.test(raw)) return null
  const [whole, fraction = ''] = raw.split('.')
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return Number.isSafeInteger(paise) && paise > 0 && paise <= 1e11
    ? paise
    : null
}
export function parse(input, pending = null) {
  const s = normalize(input)
  if (!s) return { kind: 'unknown' }
  if (/^(?:cancel|no(?: cancel)?|stop|வேண்டாம்|ரத்து|இல்லை)$/.test(s))
    return { kind: 'cancel' }
  if (
    /^(?:yes(?: confirm)?|confirm|yes please|ஆம்|ஆமாம்|சரி|பதிவு செய்)$/.test(s)
  )
    return { kind: 'confirm' }
  if (pending) {
    const item = s.match(
      /^(?:change (?:the )?(?:product|item|description) to|பொருள்) (.+)$/
    )
    if (item)
      return { kind: 'draft', fields: { ...pending, description: item[1] } }
    const q = s
      .match(/^(?:change (?:the )?quantity to|அளவு) (.+)$/)?.[1]
      ?.match(quantity)
    if (q)
      return {
        kind: 'draft',
        fields: { ...pending, quantity: Number(q[1]), unit: q[2] },
      }
    const type = s.match(/^change (?:the )?type to (sale|expense)$/)
    if (type)
      return {
        kind: 'draft',
        fields: { ...pending, type: type[1].toUpperCase() },
      }
  }
  if (
    pending &&
    (/(?:amount|தொகை|மாற்று)/.test(s) ||
      (!pending.amountPaise &&
        !/what|how much|show|recent|எவ்வளவு|மொத்த/.test(s)))
  ) {
    const amountPaise = amountIn(input, true)
    if (amountPaise || (!sale.test(s) && !expense.test(s)))
      return { kind: 'draft', fields: { ...pending, amountPaise } }
  }
  if (/recent transactions|last transactions|சமீபத்திய பதிவுகள்/.test(s))
    return { kind: 'query', query: 'recent' }
  if (/what|how much|show|total|எவ்வளவு|மொத்த/.test(s)) {
    const query = /remaining|cash flow|balance|மீதி|இருப்பு/.test(s)
      ? 'net'
      : /sales?|விற்பனை/.test(s)
      ? 'sales'
      : /expenses?|செலவு/.test(s)
      ? 'expenses'
      : null
    if (query) return { kind: 'query', query }
  }
  const type = sale.test(s) ? 'SALE' : expense.test(s) ? 'EXPENSE' : null
  if (!type) {
    if (pending && !pending.description && !/\d/.test(s))
      return {
        kind: 'draft',
        fields: { ...pending, description: input.trim() },
      }
    return { kind: 'unknown' }
  }
  if (sale.test(s) && expense.test(s)) return { kind: 'unknown' }
  const q = s.match(quantity)
  let description = s
    .replace(money, ' ')
    .replace(currencyFree, ' ')
    .replace(quantity, ' ')
    .replace(filler, ' ')
    .replace(/[-₹]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const count = !q && description.match(/^(\d+(?:\.\d+)?)\s+([^\d].*)$/)
  if (count) description = count[2]
  return {
    kind: 'draft',
    fields: {
      type,
      description,
      quantity: q ? Number(q[1]) : count ? Number(count[1]) : null,
      unit: q?.[2] ?? null,
      amountPaise: amountIn(input),
    },
  }
}
