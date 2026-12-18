import type { Category } from './concepts'
import type { Variant } from './variants'
import { affinity, signature, type Memory, type Choice } from './memory'
export type Brief = {
  area: string
  day: string
  start: number
  length: number
  budget: number
  walk: number
  cover: boolean
  local: boolean
  focus: string
  partner: string
}
export type Idea = {
  id: string
  category: Category
  title: string
  prompt: string
  minutes: number
  variant?: Variant
}
export type Place = {
  id: string
  name: string
  area: string
  category: Category
  lat: number
  lon: number
  url: string
  hours: string
  spans: [number, number][][]
  address: string
  source: 'OSM' | 'City' | 'Calendar'
  asOf: string
  detail: string
  operator?: string | null
  owner?: { url: string; reason: string }
}
export type Show = {
  id: string
  name: string
  venue: string
  area: string
  day: string
  start: number
  end: number | null
  kind: 'film' | 'performance' | 'event' | 'closure'
  status: 'scheduled' | 'cancelled' | 'closed'
  price: string
  url: string
  lat: number
  lon: number
  quick?: string
}
export type Pair = { place: Place; idea: Idea }
export type Leg = { metres: number; walk: number }
export type Visit = Pair & { start: number; end: number; state: 'fits' | 'unknown' }
export type Trip = Choice & {
  brief: Brief
  stops: Visit[]
  leg: Leg | null
  unknownCost: boolean
  event?: Show
  cost?: number
  checked?: string
}
export const tripKey = (t: Trip) => signature(t.stops.map((s) => s.place.id))
export const outside = (p: Place) =>
  p.category === 'park' ||
  p.source === 'City' ||
  /\b(?:artwork|mural|sculpture|food cart|food truck|miniature golf)\b/i.test(p.detail) ||
  (['food', 'coffee', 'dessert'].includes(p.category) &&
    /\b(?:carts?|trucks?|window)\b/i.test(p.name))
export const browsing = (p: Place) =>
  ['records', 'books', 'shop', 'park'].includes(p.category) && p.source !== 'Calendar'
export function windowAt(p: Place, day: string, start: number, end: number) {
  const w = new Date(day + 'T12:00:00Z').getUTCDay()
  if (p.operator === 'jackpot' && (start < 660 || end > (w === 0 ? 1020 : 1080))) return 'conflict'
  if (p.operator === 'arcade' && (start < 720 || ['2026-12-24', '2026-12-25'].includes(day)))
    return 'conflict'
  if (p.operator === 'prince' && end > 1140) return 'conflict'
  if (
    p.operator === 'blue' &&
    w === 3 &&
    (Number(day.slice(8)) <= 6 ||
      new Date(Date.parse(day + 'T12:00:00Z') + 86400000).getUTCDate() === 1)
  )
    return 'conflict'
  if (!p.spans?.length || !p.spans.some((x) => x.length)) return 'unknown'
  if (!p.spans[w]?.some(([from, to]) => from <= start && end <= to)) return 'conflict'
  if (
    p.operator === 'jackpot' ||
    ['12-24', '12-25', '12-31', '01-01'].includes(day.slice(5)) ||
    !Number.isFinite(Date.parse(p.asOf)) ||
    Math.abs(Date.parse(day) - Date.parse(p.asOf)) > 30 * 86400000
  )
    return 'unknown'
  return 'fits'
}
export function build(b: Brief, items: Pair[], leg: Leg | null): Trip | null {
  if (
    items.length < 1 ||
    items.length > 2 ||
    (items.length === 2 &&
      (!leg ||
        leg.walk <= 0 ||
        leg.walk > b.walk ||
        !Number.isInteger(leg.walk) ||
        leg.metres <= 0 ||
        items[0].place.id === items[1].place.id))
  )
    return null
  const stops: Visit[] = []
  let start = b.start,
    unknownCost = false
  for (const { idea, place } of items) {
    if (
      idea.category !== place.category ||
      place.area !== b.area ||
      (b.local && !place.owner) ||
      ['film', 'performance', 'other'].includes(place.category)
    )
      return null
    const end = start + idea.minutes
    if (
      start < 0 ||
      end > Math.min(1440, b.start + b.length) ||
      (outside(place) && (b.cover || start < 540 || end > 960))
    )
      return null
    const state = windowAt(place, b.day, start, end)
    if (state === 'conflict') return null
    if (!browsing(place)) unknownCost = true
    stops.push({ place, idea, start, end, state })
    start = end + (leg ? Math.ceil((leg.walk + 5) / 5) * 5 : 0)
  }
  if (!b.budget && unknownCost) return null
  const { category, id, variant } = items[0].idea
  return {
    brief: b,
    stops,
    leg,
    key: signature(items.map((s) => s.place.id)),
    id,
    category,
    variant,
    unknownCost,
  }
}
export function rank(t: Trip, m: Memory, wet = false) {
  const { brief: b, stops } = t
  const picks = [b.focus, b.partner].filter((c) => stops.some((s) => s.place.category === c)).length
  return (
    affinity(m, t) +
    picks * 25 +
    (stops.length === 2 ? 13 : 0) -
    (t.leg?.walk ?? 0) * (wet ? 1.3 : 0.46) +
    stops.reduce(
      (n, { place: p, state }) =>
        n + (p.owner ? 7 : 0) - (state === 'unknown' ? 5 : 0) - (wet && outside(p) ? 45 : 0),
      0,
    ) +
    (t.unknownCost ? 0 : 4)
  )
}
export function pick(pool: Trip[], m: Memory, seen: Trip[], count = 3, wet = false) {
  const chosen: Trip[] = [],
    history = new Set(m.history.map((x) => x.key))
  const possible = pool.filter(
    (t) => !history.has(t.key) && !m.votes.some((x) => x.value < 0 && x.id === t.id),
  )
  while (chosen.length < count) {
    let best = -Infinity,
      winner: Trip | undefined
    for (const t of possible) {
      if (
        [...seen, ...chosen].some(
          (x) => x.key === t.key || x.stops[0].place.id === t.stops[0].place.id,
        )
      )
        continue
      const repeated = [...seen, ...chosen].some((x) => x.id === t.id)
      const score =
        rank(t, m, wet) -
        (repeated ? 42 : 0) -
        (chosen.some((x) => x.category === t.category) ? 36 : 0) -
        (chosen.some((x) => x.stops.some((y) => t.stops.some((z) => z.place.id === y.place.id)))
          ? 16
          : 0)
      if (score > best) {
        winner = t
        best = score
      }
    }
    if (!winner) break
    chosen.push(winner)
  }
  return chosen
}
export function conflicts(events: Show[], id: string, start: number, end: number) {
  return events.some(
    (e) =>
      e.quick === id &&
      (e.kind === 'closure' || e.status === 'closed') &&
      e.status !== 'cancelled' &&
      e.start < end &&
      (e.end ?? 1440) > start,
  )
}
export function compare(a: Show, events: Show[]) {
  const current = events.find((e) => e.id === a.id)
  if (
    events.some(
      (e) =>
        e.venue === a.venue &&
        e.status === 'closed' &&
        e.start < (a.end ?? 1440) &&
        (e.end ?? 1440) > a.start,
    )
  )
    return 'closed'
  if (!current) return 'missing'
  if (current.status !== 'scheduled') return current.status
  if (
    current.start !== a.start ||
    current.end !== a.end ||
    current.day !== a.day ||
    current.venue !== a.venue ||
    current.name !== a.name ||
    current.price !== a.price
  )
    return 'changed'
  return 'listed'
}
export const eligibleShow = (e: Show, b: Brief) =>
  e.day === b.day &&
  e.kind !== 'closure' &&
  e.status === 'scheduled' &&
  e.start >= b.start + 10 &&
  e.end !== null &&
  e.end > e.start &&
  e.end <= b.start + b.length &&
  b.budget > 0
