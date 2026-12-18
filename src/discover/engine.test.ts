import { test, expect } from 'vitest'
import {
  windowAt,
  rank,
  build,
  compare,
  tripKey,
  pick,
  conflicts,
  eligibleShow,
  type Place,
  type Brief,
  type Idea,
  type Show,
} from './engine'
import { blank, remember, rate } from './memory'
const b: Brief = {
  area: 'hawthorne',
  day: '2026-12-18',
  start: 900,
  length: 120,
  budget: 70,
  walk: 10,
  cover: false,
  local: false,
  focus: 'any',
  partner: 'any',
}
const p: Place = {
  id: 'books',
  name: 'Book shop',
  area: b.area,
  source: 'OSM',
  category: 'books',
  lat: 45.5,
  lon: -122.6,
  url: 'https://www.openstreetmap.org',
  asOf: b.day,
  address: '',
  detail: '',
  hours: '10-6',
  spans: Array.from({ length: 7 }, () => [[600, 1080]]),
}
const i: Idea = {
  id: 'read',
  title: 'Read together',
  prompt: 'Choose a book',
  category: 'books',
  minutes: 40,
}
const q: Place = { ...p, id: 'plates', name: 'Another shop', category: 'records' }
const j: Idea = { ...i, id: 'listen', category: 'records' }
const pair = [
  { place: p, idea: i },
  { place: q, idea: j },
]
const run = (walk: number | null) => build(b, pair, walk === null ? null : { walk, metres: 345 })
test('rejects missing/long legs and checks full spans including buffer', () => {
  expect(run(11)).toBeNull()
  expect(run(null)).toBeNull()
  const trip = run(8)!
  expect(trip.stops[1].start).toBe(955)
  expect(trip.stops[1].end).toBe(995)
  expect(build({ ...b, length: 90 }, pair, { walk: 8, metres: 345 })).toBeNull()
  expect(windowAt(p, b.day, 1050, 1081)).toBe('conflict')
  expect(windowAt({ ...p, spans: [] }, b.day, 910, 945)).toBe('unknown')
  expect(build({ ...b, start: 1040 }, pair, { walk: 5, metres: 345 })).toBeNull()
  expect(tripKey(trip)).toBe('books::plates')
})
test('parks respect indoor choice, unknown charges never count as zero', () => {
  const park = { ...p, category: 'park' as const },
    cafe = { ...p, category: 'coffee' as const }
  expect(
    build({ ...b, cover: true }, [{ place: park, idea: { ...i, category: 'park' } }], null),
  ).toBeNull()
  expect(
    build({ ...b, budget: 0 }, [{ place: cafe, idea: { ...i, category: 'coffee' } }], null),
  ).toBeNull()
  expect(build(b, [{ place: cafe, idea: { ...i, category: 'coffee' } }], null)?.unknownCost).toBe(
    true,
  )
})
test('a street mural is not a rain-safe gallery', () => {
  const art = { ...p, category: 'art' as const, detail: 'mural · artwork' },
    idea = { ...i, category: 'art' as const }
  expect(build({ ...b, cover: true }, [{ place: art, idea }], null)).toBeNull()
  expect(
    build({ ...b, cover: true }, [{ place: { ...art, detail: 'gallery' }, idea }], null),
  ).not.toBeNull()
})
test('a cart name overrides generic food or café tags for indoor stops', () => {
  const idea = { ...i, category: 'food' as const, minutes: 25 }
  for (const name of [
    'Sip Juice Cart',
    'Bing Mi Jianbing Food Cart',
    'Cart Blocks',
    'Waffle Window',
  ]) {
    const place = { ...p, name, category: idea.category, detail: 'fast food · smoothie' }
    expect(build({ ...b, cover: true }, [{ place, idea }], null), name).toBeNull()
    expect(build(b, [{ place, idea }], null), name).not.toBeNull()
  }
  expect(
    build({ ...b, cover: true }, [{ place: { ...p, name: 'Window Books' }, idea: i }], null),
  ).not.toBeNull()
})
test('new anchors should tell a new story before repeating the same prompt', () => {
  const a = build(b, [pair[0]], null)!,
    repeat = build(
      b,
      [{ ...pair[0], place: { ...p, id: 'books2', name: 'Another bookstore' } }],
      null,
    )!
  const other = build(
    b,
    [
      {
        ...pair[0],
        place: { ...p, id: 'books3', name: 'Third bookstore' },
        idea: { ...i, id: 'poem' },
      },
    ],
    null,
  )!
  expect(pick([repeat, other], blank(), [a], 1)[0].id).toBe('poem')
  expect(pick([repeat], blank(), [a], 1)[0]).toEqual(repeat)
})
test('recommendations change with feedback, avoid order swaps, prefer unseen anchors', () => {
  const trip = run(8)!,
    alt = build(b, [pair[1]], null)!,
    m = rate(blank(), alt, 1)
  expect(rank(alt, m)).toBeGreaterThan(rank(alt, blank()))
  expect(rank(alt, rate(m, alt, -1))).toBeLessThan(rank(alt, blank()))
  expect(pick([trip, trip, alt], blank(), [], 3)).toHaveLength(2)
  expect(pick([trip, alt], remember(blank(), trip, b.day), [], 3)).toEqual([alt])
  expect(pick([trip], blank(), [trip], 3)).toHaveLength(0)
})
const show: Show = {
  day: b.day,
  id: 'e',
  venue: 'Stage',
  area: 'pearl',
  kind: 'film',
  start: 930,
  end: 1000,
  status: 'scheduled',
  name: 'Film',
  price: '',
  url: p.url,
  lat: p.lat,
  lon: p.lon,
}
test('known arcade closures and morning cutoff take precedence over incomplete map hours', () => {
  const arcade = { ...p, operator: 'arcade', spans: [] }
  expect(windowAt(arcade, '2026-12-25', 840, 880)).toBe('conflict')
  expect(windowAt(arcade, b.day, 680, 720)).toBe('conflict')
  expect(windowAt(arcade, b.day, 720, 770)).toBe('unknown')
})
test('cancellations, reschedules, disappearance and venue closures are distinct', () => {
  expect(eligibleShow(show, b)).toBe(true)
  expect(eligibleShow({ ...show, end: null }, b)).toBe(false)
  expect(eligibleShow({ ...show, status: 'cancelled' }, b)).toBe(false)
  expect(compare(show, [show])).toBe('listed')
  expect(compare(show, [])).toBe('missing')
  expect(compare(show, [{ ...show, status: 'cancelled' }])).toBe('cancelled')
  expect(compare(show, [{ ...show, start: 945 }])).toBe('changed')
  expect(
    conflicts(
      [{ ...show, kind: 'closure', status: 'closed', quick: 'arcade' }],
      'arcade',
      920,
      937,
    ),
  ).toBe(true)
  expect(
    conflicts(
      [{ ...show, kind: 'closure', status: 'closed', quick: 'arcade' }],
      'arcade',
      900,
      930,
    ),
  ).toBe(false)
})
