import { describe, it, expect } from 'vitest'
import {
  blank,
  update,
  readMemory,
  remember,
  rate,
  affinity,
  storageKey,
  signature,
} from './memory'
const id = 'books:12',
  x = { id, category: 'books', key: 'a::b' }
class Store {
  value = ''
  getItem() {
    return this.value || null
  }
  setItem(k: string, v: string) {
    expect(k).toBe(storageKey)
    this.value = v
  }
  removeItem() {
    this.value = ''
  }
}
describe('guest feedback', () => {
  it('defaults off, skips storage, opt-in survives and clearing is real', () => {
    const s = new Store(),
      guest = readMemory(s)
    expect(guest.on).toBe(false)
    expect(update(s, remember(guest, x, '2026-12-18'))).toBe(true)
    expect(s.value).toBe('')
    const accepted = remember({ ...guest, on: true }, x, '2026-12-18')
    expect(update(s, accepted)).toBe(true)
    expect(readMemory(s).history[0].key).toBe('a::b')
    expect(update(s, blank())).toBe(true)
    expect(s.value).toBe('')
  })
  it('stores no private detail, limits recency and never counts reordering as new', () => {
    expect(signature(['b', 'a'])).toBe(signature(['a', 'b']))
    let m = blank()
    for (let n = 0; n < 60; n++) m = remember(m, { ...x, key: 'k' + n }, '2026-12-18')
    expect(m.history.length).toBeLessThanOrEqual(20)
    expect(m.history[0].key).toBe('k59')
    expect(affinity(m, { ...x, key: 'k59' })).toBeLessThan(0)
  })
  it('likes related ideas, dislikes demote the category, toggle removes a rating', () => {
    const liked = rate(blank(), x, 1)
    expect(affinity(liked, { ...x, id: 'another' })).toBeGreaterThan(0)
    const no = rate(liked, x, -1)
    expect(affinity(no, x)).toBeLessThan(-20)
    expect(affinity(rate(no, x, -1), x)).toBe(0)
  })
  it('keeps a known activity variant by short code only, without splitting the parent preference', () => {
    const s = new Store(),
      chess = { id: 'bridge-tokens', key: 'city-1', category: 'games', variant: 'chess' as const }
    const saved = remember(rate({ ...blank(), on: true }, chess, 1), chess, '2026-12-18')
    expect(update(s, saved)).toBe(true)
    const next = readMemory(s)
    expect(next.votes[0]).toMatchObject({ variant: 'chess', id: chess.id })
    expect(next.history[0]).toMatchObject({ variant: 'chess', id: chess.id })
    expect(affinity(next, { id: chess.id, category: 'games', key: 'another' })).toBeGreaterThan(15)
    s.value = s.value.replaceAll('"chess"', '"forged"')
    expect(JSON.stringify(readMemory(s))).not.toContain('forged')
  })
  it('corruption and storage errors stay private', () => {
    const bad = { getItem: () => '{"on":true,"history":[null]}' }
    expect(readMemory(bad).on).toBe(false)
    expect(
      update(
        {
          setItem() {
            throw Error()
          },
          removeItem() {
            throw Error()
          },
        },
        { ...blank(), on: true },
      ),
    ).toBe(false)
  })
})
