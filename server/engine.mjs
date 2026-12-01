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
words(
  'ஒரு ஓர் இரு ரெண்டு மூணு நாலு அஞ்சு பன்னிரண்டு பதினைந்து இருபத்து முப்பத்து ஐம்பத்து',
  [1, 1, 2, 2, 3, 4, 5, 12, 15, 20, 30, 50]
)
// Normalize individual number words, independently of item and word order.
words('onnu ondru rendu irandu moonu moondru naalu anju aindhu aaru ezhu ettu onbadhu pathu',
  [1,1,2,2,3,3,4,5,5,6,7,8,9,10])
words('irunuru munnooru ainuru ainooru aynuru aynnuru',[200,300,500,500,500,500])
const scales = new Map(
  Object.entries({
    nooru: 100, aayiram: 1000, hundred: 100,
    நூறு: 100,
    thousand: 1000,
    ஆயிரம்: 1000,
    lakh: 100000,
  })
)
export function normalize(input) {
  let text = input
    .normalize('NFC')
    .replace(/வித்துட்டேன்|விற்றுட்டேன்/g,'விற்றேன்').replace(/வாங்கிட்டேன்|வாங்கினென்/g,'வாங்கினேன்').replace(/ருவாய்க்கு|ரூவாய்க்கு/g,'ரூபாய்க்கு').replace(/ருவா|ரூவா/g,'ரூபாய்')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/([\u0be6-\u0bef])/g, (c) => String(c.charCodeAt(0) - 0xbe6))
    .replace(/\b(rs|inr)\.\s*/gi, '$1 ')
    .replace(/ரூ\.(?=\s*\d)/g, 'ரூபாய் ')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/(?<=\d),(?=\d)/g, '')
    .replace(/(?<=[a-z])-(?=[a-z])/g,' ')
    .replace(/\b(anju|rendu|moonu|naalu|aindhu)(?:gilo|kilo)\b/g,'$1 kilo')
    .replace(/\b(?:innaikku|inneykki|innaiki|innikki)\b/g,'today')
    .replace(/\b(?:roobaa?(?:ikku|iku|kku)?|roobai(?:kku)?|rubaai(?:kku)?|roova(?:ikku)?)\b/g,'rupees')
    .replace(/\b(?:vitten|vitthaen|vituttaen|vittren)\b/g,'sold')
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
  /(?:₹\s*|(?:rs(?=\s|\d)|inr(?=\s|\d)|rupees\b|ரூபாய்)\s*)(-?\d+(?:\.\d+)?)|(-?\d+(?:\.\d+)?)\s*(?:rupees?|bucks\b|rs\b|inr\b|ரூபாய்க்கு|ரூபாய்கள்|ரூபாய்|ரூபா|ரூ)/gi
const currencyFree =
  /(?:\bfor|\bamount to|\bamount is)\s+(-?\d+(?:\.\d+)?)\s*$/i
const quantity =
  /(\d+(?:\.\d+)?)\s*(kilograms?|kilos?|kgs?|grams?|litres?|liters?|pieces?|packets?|bags?|bottles?|dozen|கிலோ|லிட்டர்|கிராம்|பாக்கெட்)(?![a-z])/i
const sale =
  /\b(?:sold|selling|sale|sales|vitten|vithen)\b|விற்றேன்|விற்று|வித்தேன்|விற்பனை/i
const expense =
  /\b(?:bought|purchased|paid|spent|expense|vaanginen|vanginen)\b|வாங்கினேன்|வாங்க|செலவு/i
const wrappers = [
  /\b(?:could you|can you|please|this morning|this evening|just now|today|record|enter|add|log|i received|i got|from selling|from the sale of|(?:a |the |my )?customers? (?:bought|purchased|paid me)|from selling|to a customer|from me|i have|i|we)\b/gi,
  /\b(?:sold|selling|sales?|purchased|bought|spent|paid|expense|made|worth|some|vitten|vithen|vaanginen|vanginen|innaiku|ku)\b/gi,
  /இன்னைக்கு|இன்றைக்கு|இன்று|விற்பனை|விற்றேன்|விற்று|வித்தேன்|கிடைத்தது|கிடைச்சது|வாங்கினேன்|வாங்க|செலவு|செய்தேன்/g,
]
function itemText(s) {
  let item = s
    .replace(money, ' ')
    .replace(/(?:^|\s)(?:-?க்கு|\/-)(?=\s|$)/g, ' ')
    .replace(currencyFree, ' ')
    .replace(quantity, ' ')
  for (const pattern of wrappers) item = item.replace(pattern, ' ')
  return item
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:(?:for|of|on|the|a|an|from|some)\s+)+/, '')
    .replace(/(?:\s+(?:for|of|on|from|the|a|an))+$/, '')
    .replace(/^(for|of|on|the|a|an)$/, '')
    .replace(/லுக்கு$/, 'ல்')
    .trim()
}
export function queryOf(s) {
  if (
    !/what|how much|show|tell me|recent|summary|எவ்வளவு|சமீபத்திய|மொத்த|^total\b/.test(
      s
    )
  )
    return null
  if (/recent|last|சமீபத்திய/.test(s))
    return /sales?|விற்பனை/.test(s) ? 'recentSales' : 'recent'
  if (/summary|சுருக்கம்/.test(s)) return 'summary'
  if (/remaining|left|cash flow|balance|மீத[மி]|இருப்பு/.test(s)) return 'net'
  if (/sales?|sell|sold|விற்பனை/.test(s)) return 'sales'
  if (/expenses?|spend|spent|செலவு/.test(s)) return 'expenses'
  return null
}
export function groundedQuantity(text, count, unit) {
  if (!count || !unit) return null
  const normalized = normalize(text).replace(money, ' ')
  const words = normalized.split(/\s+/)
  return words.some(
    (word, i) => Number(word) === count && words[i + 1] === unit.toLowerCase()
  )
    ? { quantity: count, unit }
    : null
}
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
  if (/\\b\\d+\\s+(?:or|illai|illa)\\s+\\d+\\b|\\d+\\s+அல்லது\\s+\\d+/.test(s)) return null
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
  const command = s
    .replace(/^(?:please|okay|ok)\s+/, '')
    .replace(/\s+please$/, '')
  if (
    /^(?:cancel(?: (?:it|this|the entry))?|no(?: cancel)?|stop|வேண்டாம்|ரத்து(?: செய்(?:யுங்கள்)?)?|இல்லை)$/.test(
      command
    )
  )
    return { kind: 'cancel' }
  if (
    /^(?:yes(?: (?:confirm(?: it)?|save it|record it|thats right|thats correct))?|confirm(?: (?:it|this|the entry))?|save it|go ahead and save|ஆம்|ஆமாம்|சரி(?: பதிவு செய்)?|பதிவு செய்(?:யுங்கள்)?)$/.test(
      command
    )
  )
    return { kind: 'confirm' }
  const query = queryOf(s)
  if (query) return { kind: 'query', query }
  if (pending) {
    if (
      /^(?:(?:change|correct|update) (?:the )?(?:item|product)|பொருளை மாற்று)$/.test(
        s
      )
    )
      return { kind: 'draft', fields: { ...pending, description: '' } }
    if (/^(?:(?:change|correct|update) (?:the )?amount|தொகையை மாற்று)$/.test(s))
      return { kind: 'draft', fields: { ...pending, amountPaise: null } }
    const tamilItem = s.match(/^(?:பொருளை|பெயரை) (.+?)(?: என்று| என)? மாற்று$/)
    if (tamilItem)
      return {
        kind: 'draft',
        fields: { ...pending, description: tamilItem[1] },
      }
    const item = s.match(
      /^(?:please )?(?:(?:change|correct|update|set|rename) (?:the )?(?:product|item|description)(?: name)? (?:to|as)|(?:the )?(?:item|product) (?:is|was)|பொருள்)\s+(.+)$/
    )
    if (item)
      return {
        kind: 'draft',
        fields: {
          ...pending,
          description: item[1].replace(/\s+(?:என்று )?மாற்று$/, ''),
        },
      }
    const q = s
      .match(/^(?:(?:change|set|update) (?:the )?quantity to|அளவு) (.+)$/)?.[1]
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
    const amount =
      amountIn(input, true) ??
      amountIn(
        s
          .replace(
            /^(?:make (?:that|it)|actually(?: it was)?|(?:no )?i meant|தொகை)\s+/,
            ''
          )
          .replace(/\s*(?:ஆக|க்கு)?\s*மாற்று$/, ''),
        true
      )
    if (
      amount !== null &&
      ((!pending.amountPaise && !sale.test(s) && !expense.test(s)) ||
        /change|correct|amount|make (?:it|that)|actually|i meant|தொகை|மாற்று/.test(
          s
        ) ||
        (!sale.test(s) && !expense.test(s)))
    )
      return { kind: 'draft', fields: { ...pending, amountPaise: amount } }
    if (/change|correct|மாற்று|தொகை/.test(s))
      return {
        kind: 'clarify',
        message: /தொகை|மாற்று/.test(s)
          ? 'என்ன மாற்ற வேண்டும்? புதிய தொகை அல்லது பொருளைச் சொல்லுங்கள்.'
          : 'What should change? Say the new amount or “change the item to” followed by its name.',
      }
    if (
      !pending.description &&
      !sale.test(s) &&
      !expense.test(s) &&
      !/\d/.test(s)
    )
      return {
        kind: 'draft',
        fields: {
          ...pending,
          description: s.replace(/^(?:it was|it is|its|for) /, ''),
        },
      }
  }
  if (pending)
    return {
      kind: 'clarify',
      message: /[\u0b80-\u0bff]/.test(input)
        ? 'புதிய பதிவுக்கு முதலில் ரத்து செய்யுங்கள். அல்லது தற்போதைய தொகை அல்லது பொருளை மாற்றுங்கள்.'
        : 'To start another entry, cancel this preview first. To edit it, say the new amount or change the item.',
    }
  const customerPurchase =
    /\b(?:a |the |my )?customers? (?:bought|purchased|paid me)\b/.test(s)
  const isSale = customerPurchase || sale.test(s),
    isExpense = !customerPurchase && expense.test(s)
  if (isSale === isExpense) return { kind: 'unknown' }
  const q = s.match(quantity)
  let description = itemText(s)
  const count = !q && description.match(/^(\d+(?:\.\d+)?)\s+([^\d].*)$/)
  if (count) description = count[2]
  return {
    kind: 'draft',
    fields: {
      type: isSale ? 'SALE' : 'EXPENSE',
      description,
      quantity: q ? Number(q[1]) : count ? Number(count[1]) : null,
      unit: q?.[2] ?? null,
      amountPaise: amountIn(input),
    },
  }
}
