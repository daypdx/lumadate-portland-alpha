import { affinity, type Memory } from './memory'
import { variants, type Variant } from './variants'
import {
  build,
  eligibleShow,
  type Pair,
  type Place,
  type Brief,
  type Idea,
  type Show,
  type Leg,
  type Trip,
} from './engine'
type Owner = { area: string; name: string; aliases: string[]; url: string; reason: string }
const simple = (s: string) =>
  s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
const distance = (a: Place, b: Place) =>
  Math.hypot((a.lat - b.lat) * 111000, (a.lon - b.lon) * 78000)
const relevance = (p: Place, b: Brief) =>
  +(p.category === b.focus) * 4 +
  +(p.category === b.partner) * 3 +
  Number(!!p.owner) * 2 +
  Number(!!p.hours)
function chooseIdea(ideas: Idea[], m: Memory, n: number) {
  const ordered = ideas.map((i, k) => ({
    i,
    rank: affinity(m, { ...i, key: '' }) * 10 - ((k + n) % ideas.length),
  }))
  return ordered.sort((a, b) => b.rank - a.rank)[0]?.i
}
// Variations keep the original concept ID so a change of scenery is not counted as a new idea.
function atPlace(p: Place, ideas: Idea[]) {
  const options = ideas.filter((i) => i.category === p.category)
  const label = (i: Idea, variant: Variant, prompt = i.prompt): Idea => ({
    ...i,
    variant,
    title: variants[variant].title,
    prompt,
  })
  const variant = (key: Variant, prompt: string) =>
    options.filter((i) => i.id === variants[key].id).map((i) => label(i, key, prompt))
  if (p.source === 'City') {
    if (/^Game Table: Chess\b/i.test(p.detail))
      return variant(
        'chess',
        'If the chess table is free, trace an eleven-square route across the board. Move a fingertip one, two or three squares per turn. Whoever lands on the last square wins. Switch starters. No table? Count the steps aloud.',
      )
    if (/^Game Table: Ping Pong\b/i.test(p.detail))
      return variant(
        'rally',
        'Play verbal ping pong, no paddles needed. Serve a Portland place name. Your date returns one starting with its last letter. How long can you keep the rally going before you both get stuck?',
      )
    if (/^Memorial: Historic Marker\b/i.test(p.detail))
      return options.filter((i) => i.id === 'future-marker')
    if (/^Art Work: Mural\b/i.test(p.detail))
      return variant(
        'mural',
        'If you can see the mural, pick one tiny detail without pointing. Give each other clues until you find it. If it’s gone, design a replacement together and hide a clue about today in it.',
      )
    if (/^Art Work: Sculpture\b/i.test(p.detail))
      return options.map((i) => ({
        ...i,
        prompt: `Start with the sculpture if it’s on view, or a shape in the park. ${i.prompt}`,
      }))
  }
  return options.map((i) => {
    if (i.id === variants.warehouse.id && p.area === 'pearl')
      return label(
        i,
        'warehouse',
        'Borrow a color from a piece you both like. Imagine a Pearl warehouse wall in that color. One of you designs the view from a streetcar, the other a detail only a pedestrian would see.',
      )
    if (i.id === 'mural-secret' && p.area === 'alberta')
      return { ...i, prompt: 'Choose two colors from Alberta Street. ' + i.prompt }
    if (i.id === variants.vintage.id && p.area === 'hawthorne') return label(i, 'vintage')
    return i
  })
}
export function assign(
  places: Place[],
  ideas: Idea[],
  owners: Owner[],
  b: Brief,
  m: Memory,
  seed: number,
) {
  const result: Pair[] = [],
    seen = new Set<string>()
  for (const p of places) {
    if (p.area !== b.area || !p.name || seen.has(simple(p.name))) continue
    const owner = owners.find(
      (o) => o.area === p.area && [o.name, ...o.aliases].some((n) => simple(n) === simple(p.name)),
    )
    if (b.local && !owner) continue
    const place = { ...p, owner },
      idea = chooseIdea(atPlace(place, ideas), m, seed + result.length)
    if (!idea || !build(b, [{ place, idea }], null)) continue
    seen.add(simple(p.name))
    result.push({ place, idea })
  }
  return result.sort((a, c) => relevance(c.place, b) - relevance(a.place, b))
}
// Distance prunes obviously impossible pairs; only a graph path may qualify a pair.
export function requests(pool: Pair[], b: Brief) {
  if (b.walk === 0 || b.area === 'parks') return []
  const groups = pool.map((a) =>
    pool
      .filter(
        (c) =>
          a.place.category !== c.place.category &&
          a.idea.minutes + c.idea.minutes + 10 <= b.length &&
          distance(a.place, c.place) <= b.walk * 95,
      )
      .sort(
        (x, y) =>
          distance(a.place, x.place) -
          distance(a.place, y.place) -
          130 * (relevance(x.place, b) - relevance(y.place, b)),
      )
      .slice(0, 3)
      .map((c) => [a.place.id, c.place.id] as [string, string]),
  )
  return [0, 1, 2].flatMap((k) => groups.flatMap((g) => (g[k] ? [g[k]] : []))).slice(0, 18)
}
export function preview(b: Brief, pool: Pair[], pairs: [string, string][], legs: (Leg | null)[]) {
  const byId = new Map(pool.map((s) => [s.place.id, s]))
  const choices = pool.map((s) => build(b, [s], null))
  for (const [i, [a, c]] of pairs.entries())
    if (legs[i] && byId.has(a) && byId.has(c))
      choices.push(build(b, [byId.get(a)!, byId.get(c)!], legs[i]))
  return choices.filter((t): t is Trip => !!t)
}
// Treat one plain listed price as a per-person estimate, never an all-in quote.
export function ticketsForTwo(price: string) {
  const parts = /^\$(\d{1,5})(?:\.(\d{2}))?$/.exec(price)
  return parts ? (2 * (100 * Number(parts[1]) + Number(parts[2] ?? 0))) / 100 : undefined
}
export function eventPlan(e: Show, b: Brief, ideas: Idea[], m: Memory): Trip | null {
  if (
    !eligibleShow(e, b) ||
    b.local ||
    (b.cover && e.kind === 'event') ||
    (ticketsForTwo(e.price) ?? 0) > b.budget
  )
    return null
  const category = e.kind === 'film' ? 'film' : 'performance'
  const idea = chooseIdea(
    ideas.filter((i) => i.category === category),
    m,
    e.start + e.name.length,
  )
  if (!idea) return null
  const place: Place = {
    id: `show:${e.id}`,
    name: e.venue,
    category,
    area: e.area,
    hours: '',
    spans: [],
    address: '',
    source: 'Calendar',
    lat: e.lat,
    lon: e.lon,
    url: e.url,
    asOf: e.day,
    detail: e.name,
  }
  return {
    id: idea.id,
    key: place.id,
    stops: [{ place, idea, start: e.start - 10, end: e.end!, state: 'fits' }],
    leg: null,
    brief: b,
    category,
    unknownCost: true,
    event: e,
  }
}
