import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JavaScript module of the local server
import { lookupFood } from '../server/mealParser.mjs'

const answering = (products: object[]) => async () => Response.json({ products })

describe('lookupFood', () => {
  it('skips products without energy, and reads energy given in kJ', async () => {
    const result = await lookupFood('oats', answering([{ product_name: 'Empty' }, { product_name: 'Oats', nutriments: { energy_100g: 1569, proteins_100g: 11 } }]))
    expect(result).toMatchObject({ found: true, product_name: 'Oats', per_100g: { calories_kcal: 375, protein_g: 11, fat_g: null } })
  })

  it('answers "not found" instead of failing the whole meal', async () => {
    const down = async () => { throw new TypeError('fetch failed') }
    const busy = async () => new Response('', { status: 503 })
    for (const fetchFn of [down, busy, answering([])]) {
      expect(await lookupFood('oats', fetchFn)).toMatchObject({ found: false, query: 'oats' })
    }
  })
})
