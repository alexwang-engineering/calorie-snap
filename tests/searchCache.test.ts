import { describe, expect, it, vi } from 'vitest'
import { makeCachedSearch, type SearchResult } from '../src/services/foodData'

const ok = (name: string): SearchResult => ({ failed: [], items: [{ name, source: 'usda', per100g: { kcal: 1, protein: 0, carbs: 0, fat: 0 }, portionGrams: 100 } as never] })

describe('cached food search', () => {
  it('asks once for the same words, ignoring case and spaces', async () => {
    const search = vi.fn(async (q: string) => ok(q))
    const cached = makeCachedSearch(search)
    await cached('Banana'); await cached(' banana '); await cached('BANANA')
    expect(search).toHaveBeenCalledTimes(1)
  })

  it('does not keep an answer where a database failed', async () => {
    const search = vi.fn(async (): Promise<SearchResult> => ({ items: [], failed: ['usda'] }))
    const cached = makeCachedSearch(search)
    await cached('oats'); await cached('oats')
    expect(search).toHaveBeenCalledTimes(2)
  })

  it('forgets the oldest answer past the limit', async () => {
    const search = vi.fn(async (q: string) => ok(q))
    const cached = makeCachedSearch(search, 2)
    await cached('a'); await cached('b'); await cached('c'); await cached('a')
    expect(search).toHaveBeenCalledTimes(4)
    await cached('c')
    expect(search).toHaveBeenCalledTimes(4)
  })
})
