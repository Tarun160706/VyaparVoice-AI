import { z } from 'zod'
import { amountIn } from './engine.mjs'
const suggestion = z
  .object({
    type: z.enum(['SALE', 'EXPENSE']),
    description: z.string().trim().min(1).max(200),
  })
  .strict()
export async function enhance(text, base, { key, model, request = fetch }) {
  if (!key || base.kind !== 'unknown') return base
  try {
    const res = await request(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        signal: AbortSignal.timeout(3500),
        headers: {
          Authorization: 'Bearer ' + key,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'Classify one completed merchant transaction. Return JSON with type SALE or EXPENSE and description copied verbatim from the input (item only). Return {} for anything else, especially questions, commands or multiple transactions.',
            },
            { role: 'user', content: text },
          ],
        }),
      }
    )
    if (!res.ok) return base
    const data = await res.json()
    const fields = suggestion.parse(JSON.parse(data.choices[0].message.content))
    if (!text.toLowerCase().includes(fields.description.toLowerCase()))
      return base
    return {
      kind: 'draft',
      fields: {
        ...fields,
        quantity: null,
        unit: null,
        amountPaise: amountIn(text),
      },
    }
  } catch {
    return base
  }
}
