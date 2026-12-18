import { test, expect } from 'vitest'
import { preview, requests, assign, eventPlan } from './design'
import { blank, rate } from './memory'
import { concepts } from './concepts'
import type { Brief, Place, Idea, Show } from './engine'
const b: Brief = {
  area: 'hawthorne',
  day: '2026-12-18',
  start: 780,
  length: 120,
  budget: 40,
  walk: 15,
  cover: false,
  local: false,
  focus: 'records',
  partner: 'books',
}
const p: Place = {
  id: 'os1',
  name: 'Jackpot Records',
  area: b.area,
  category: 'records',
  source: 'OSM',
  spans: Array.from({ length: 7 }, () => [[660, 1080]]),
  asOf: b.day,
  lat: 45.51,
  lon: -122.63,
  url: 'https://www.openstreetmap.org',
  address: '',
  hours: '11-6',
  detail: '',
}
const q: Place = { ...p, id: 'os2', category: 'books', name: 'Bookstore', lat: 45.511 }
const x: Idea = { category: 'records', id: 'lc', minutes: 40, title: 'Listen', prompt: 'Join in' }
const y: Idea = { ...x, id: 'tr', category: 'books' },
  z: Idea = { ...x, id: 'another' }
const owner = {
  area: 'hawthorne',
  name: 'Jackpot Records',
  aliases: ['Jackpot'],
  url: 'https://jackpotrecords.com',
  reason: 'Evidence',
}
test('Pearl ideas stay in the chosen district and do not imply a First Thursday event', () => {
  for (const category of ['art', 'shop', 'records'] as const) {
    const place = { ...p, area: 'pearl', category, detail: category === 'art' ? 'gallery' : 'shop' }
    const ids = new Set<string>()
    for (let seed = 0; seed < 6; seed++) {
      const { idea } = assign([place], concepts, [], { ...b, area: 'pearl' }, blank(), seed)[0]
      expect(idea.title + ' ' + idea.prompt).not.toMatch(/Alberta|Hawthorne|First Thursday/i)
      ids.add(idea.id)
    }
    expect(ids.size).toBeGreaterThanOrEqual(3)
  }
})
test('municipal prompts use the actual asset, not just its broad category', () => {
  const cases = [
    ['games', 'Game Table: Chess', /chess|knight/i],
    ['games', 'Game Table: Ping Pong', /ping pong|paddle/i],
    ['park', 'Memorial: Historic Marker', /marker/i],
    ['art', 'Art Work: Sculpture', /sculpture/i],
    ['art', 'Art Work: Mural', /mural/i],
  ] as const
  for (const [category, detail, match] of cases)
    for (let seed = 0; seed < 6; seed++) {
      const place: Place = {
        ...p,
        source: 'City',
        area: 'parks',
        detail: detail + ' · assessment date unknown.',
        category,
      }
      const { idea } = assign([place], concepts, [], { ...b, area: 'parks' }, blank(), seed)[0]
      expect(idea.prompt).toMatch(match)
      expect(idea.title + ' ' + idea.prompt).not.toMatch(
        /Alberta|Food cart detective|Hawthorne|First Thursday/i,
      )
    }
})
test('category matches, name evidence is area-specific, dislikes move the next suggestion', () => {
  const pool = assign([p, q], [x, y, z], [owner], b, blank(), 0)
  expect(pool[0].place.owner).toBeDefined()
  expect(pool[1].place.owner).toBeUndefined()
  expect(assign([p, q], [x, y, z], [owner], { ...b, local: true }, blank(), 0)).toHaveLength(1)
  const m = rate(blank(), { ...pool[0].idea, key: p.id }, -1)
  expect(assign([p], [x, y, z], [], b, m, 0)[0].idea.id).not.toBe(pool[0].idea.id)
})
test('one place needs no graph, missing directed route cannot form a pair', () => {
  const pool = assign([p, q], [x, y], [owner], b, blank(), 0)
  expect(requests(pool, { ...b, walk: 0 })).toHaveLength(0)
  const req = requests(pool, b)
  expect(req).toHaveLength(2)
  expect(preview(b, pool, req, [null, null]).every((t) => !t.leg)).toBe(true)
  expect(preview(b, pool, req, [{ walk: 4, metres: 220 }, null]).filter((t) => t.leg)).toHaveLength(
    1,
  )
})
test('show scheduling requires full duration, no assumed zero price, includes arrival time', () => {
  const e: Show = {
    id: 'performance1',
    area: 'dt',
    day: b.day,
    name: 'A show',
    venue: 'Theater',
    lat: 45.5,
    lon: -122.68,
    price: '',
    kind: 'performance',
    start: 805,
    end: 870,
    status: 'scheduled',
    url: p.url,
  }
  const plan = eventPlan(e, b, [{ ...x, category: 'performance' }], blank())!
  expect(plan.unknownCost).toBe(true)
  expect(plan.stops[0].start).toBeLessThan(e.start)
  expect(plan.stops[0].end).toBe(870)
  expect(eventPlan({ ...e, end: null }, b, [], blank())).toBeNull()
  const listing = { ...e, price: '$28' }
  expect(eventPlan(listing, b, [{ ...x, category: 'performance' }], blank()) === null).toBe(true)
  expect(
    eventPlan(listing, { ...b, budget: 56 }, [{ ...x, category: 'performance' }], blank())
      ?.unknownCost,
  ).toBe(true)
})
